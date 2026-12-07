"""Motore unico: la stessa logica gira nel backtest, nel bot simulato e con IBKR.

Ciclo di un giorno di borsa:
  1. alla chiusura di t: valuta le posizioni, il rischio decide le uscite;
  2. gli agenti di analisi scrivono i report (archivio con as_of = t);
  3. il decisore propone intenzioni, il rischio dimensiona o blocca;
  4. gli ordini si eseguono all'apertura successiva (backtest) o subito come ordini limite (bot).
"""
from __future__ import annotations

import csv
import json
import logging
from dataclasses import asdict
from pathlib import Path

import pandas as pd

from .agents.decision import DecisionAgent, combine
from .agents.fundamentals import FundamentalsAgent
from .agents.risk import RiskAgent
from .agents.sentiment import SentimentAgent
from .agents.technical import TechnicalAgent
from .agents.volatility import VolatilityAgent
from .reports import ReportStore

log = logging.getLogger(__name__)
TRADE_FIELDS = ["symbol", "structure", "contracts", "legs", "entry_date", "exit_date", "entry_unit",
                "exit_unit", "pnl", "pnl_pct", "commission", "spread_cost", "exit_reason", "entry_reason"]


class Context:
    def __init__(self, cfg, market, chain):
        self.cfg, self.market, self.chain = cfg, market, chain
        self.cache: dict = {}            # tabelle di feature precalcolate (solo finestre all'indietro)

    def table(self, key, build):
        if key not in self.cache:
            self.cache[key] = build()
        return self.cache[key]


def new_state(capital: float) -> dict:
    return {"cash": capital, "equity": capital, "peak_equity": capital, "day_start_equity": capital,
            "positions": [], "halted": False, "halt_reason": "", "paused": False, "last_date": None,
            "next_id": 1}


class Engine:
    def __init__(self, cfg, market, chain, broker, store: ReportStore | None = None, state: dict | None = None,
                 live: bool = False, agents: list | None = None, kill_switch: str = "STOP"):
        self.cfg, self.market, self.chain, self.broker = cfg, market, chain, broker
        self.ctx = Context(cfg, market, chain)
        self.store = store or ReportStore()
        self.state = state or new_state(cfg.risk.capital)
        self.agents = agents if agents is not None else [
            TechnicalAgent(), VolatilityAgent(), SentimentAgent(cfg, live=live), FundamentalsAgent(cfg, live=live)]
        self.decision = DecisionAgent(cfg)
        self.risk = RiskAgent(cfg, kill_switch)
        self.trades: list[dict] = []
        self.events: list[str] = []

    # ------------------------------------------------------------ valutazione
    def leg_quotes(self, sym, legs, t, spot=None, iv_date=None):
        return [self.chain.quote(sym, t, l["expiry"], l["strike"], l["cp"], spot=spot, iv_date=iv_date) for l in legs]

    @staticmethod
    def mid_value(legs, quotes) -> float:
        return sum(l["qty"] * q.mid for l, q in zip(legs, quotes)) * 100

    @staticmethod
    def liq_value(legs, quotes) -> float:
        """Valore incassabile chiudendo 1 struttura: si vende al denaro, si ricompra alla lettera."""
        return sum(l["qty"] * (q.bid if l["qty"] > 0 else q.ask) for l, q in zip(legs, quotes)) * 100

    def mark(self, t) -> None:
        eq = self.state["cash"]
        for p in self.state["positions"]:
            qs = self.leg_quotes(p["symbol"], p["legs"], t)
            if any(q is None for q in qs):
                eq += p["last_value"] * p["contracts"]
                continue
            p["last_value"] = self.mid_value(p["legs"], qs)
            p["delta_usd"] = sum(l["qty"] * q.greeks.delta for l, q in zip(p["legs"], qs)) * 100 * \
                p["contracts"] * self.market.close_at(p["symbol"], t)
            eq += p["last_value"] * p["contracts"]
        self.state["equity"] = eq
        self.risk.update_after_mark(self.state)

    # ------------------------------------------------------------ decisione (chiusura di t)
    def analyse(self, t) -> dict[str, dict]:
        out = {}
        for sym in self.cfg.universe.symbols:
            if sym not in self.market.prices or pd.Timestamp(t) not in self.market.prices[sym].index:
                continue                                   # niente candela oggi per questo sottostante
            reps = {}
            for a in self.agents:
                try:
                    r = a.report(sym, t, self.ctx)
                except Exception as e:  # noqa: BLE001 — un agente rotto non ferma gli altri
                    log.warning("Agente %s fallito su %s: %s", a.name, sym, e)
                    r = None
                if r is not None:
                    self.store.add(r)
                    reps[a.name] = r
            out[sym] = reps
        return out

    def plan(self, t) -> tuple[list[dict], list[dict]]:
        """Ritorna (chiusure, aperture) decise alla chiusura di t."""
        t = pd.Timestamp(t)
        reports = self.analyse(t)
        closes, opens = [], []
        for p in self.state["positions"]:
            reps = reports.get(p["symbol"], {})
            combined = combine(reps, self.cfg.agents.weights, self.cfg.decision.min_conf)[0] if reps else None
            qs = self.leg_quotes(p["symbol"], p["legs"], t)
            if any(q is None for q in qs):
                continue
            why = self.risk.exit_reason(p, self.liq_value(p["legs"], qs), t, combined)
            if why:
                closes.append({"id": p["id"], "reason": why})
        closing = {c["id"] for c in closes}
        remaining = [p for p in self.state["positions"] if p["id"] not in closing]
        for sym, reps in reports.items():
            intent, why, _ = self.decision.decide(sym, t, reps, self.chain)
            if intent is None:
                continue
            legs = [asdict(l) for l in intent.legs]
            qs = self.leg_quotes(sym, legs, t)
            if any(q is None for q in qs):
                continue
            unit = sum(l["qty"] * (q.ask if l["qty"] > 0 else q.bid) for l, q in zip(legs, qs)) * 100
            S = self.market.close_at(sym, t)
            unit_delta = sum(l["qty"] * q.greeks.delta for l, q in zip(legs, qs)) * 100 * S
            n, rwhy = self.risk.size(self.state, remaining + [o["_pos"] for o in opens if "_pos" in o], intent, unit, unit_delta)
            if n < 1:
                self.events.append(f"{t.date()} {sym}: {intent.structure} bloccato dal rischio ({rwhy})")
                continue
            opens.append({"symbol": sym, "legs": legs, "contracts": n,
                          "intent": {"structure": intent.structure, "direction": intent.direction,
                                     "reason": intent.reason, "score": round(intent.score, 3)},
                          "_pos": {"symbol": sym, "max_loss": unit * n, "delta_usd": unit_delta * n}})
        for o in opens:
            o.pop("_pos", None)
        return closes, opens

    # ------------------------------------------------------------ esecuzione
    def execute(self, closes, opens, t_exec, spot: dict | None = None, iv_date=None) -> None:
        """Esegue al tempo t_exec. spot: prezzi del sottostante all'esecuzione (es. apertura)."""
        spot = spot or {}
        by_id = {p["id"]: p for p in self.state["positions"]}
        for c in closes:
            p = by_id.get(c["id"])
            if p is None:
                continue
            qs = self.leg_quotes(p["symbol"], p["legs"], t_exec, spot.get(p["symbol"]), iv_date)
            f = self.broker.execute(p["legs"], qs, p["contracts"], opening=False, symbol=p["symbol"])
            if not f.ok:
                self.events.append(f"{pd.Timestamp(t_exec).date()} {p['symbol']}: chiusura non eseguita ({f.note})")
                continue
            self._close(p, f, t_exec, c["reason"])
        for o in opens:
            legs = o["legs"]
            qs = self.leg_quotes(o["symbol"], legs, t_exec, spot.get(o["symbol"]), iv_date)
            f = self.broker.execute(legs, qs, o["contracts"], opening=True, symbol=o["symbol"])
            if not f.ok or f.unit_price <= 0:
                self.events.append(f"{pd.Timestamp(t_exec).date()} {o['symbol']}: apertura non eseguita ({f.note})")
                continue
            n = o["contracts"]
            cost = f.unit_price * n + f.commission
            if cost > self.state["cash"]:
                n = int((self.state["cash"] - f.commission) // f.unit_price)
                if n < 1:
                    continue
                cost = f.unit_price * n + f.commission
            self.state["cash"] -= cost
            pos = {"id": self.state["next_id"], "symbol": o["symbol"], "structure": o["intent"]["structure"],
                   "direction": o["intent"]["direction"], "legs": legs, "contracts": n,
                   "unit_debit": f.unit_price, "max_loss": f.unit_price * n, "entry_date": str(pd.Timestamp(t_exec).date()),
                   "entry_commission": f.commission, "entry_spread_cost": f.spread_cost,
                   "last_value": f.unit_price, "delta_usd": 0.0, "entry_reason": o["intent"]["reason"]}
            self.state["next_id"] += 1
            self.state["positions"].append(pos)
            self.events.append(f"{pd.Timestamp(t_exec).date()} APRE {n} x {pos['structure']} {o['symbol']} "
                               f"{self._legs_text(legs)} a {f.unit_price:.2f} $ ({o['intent']['reason']})")

    def _close(self, p, f, t, reason) -> None:
        proceeds = f.unit_price * p["contracts"] - f.commission
        self.state["cash"] += proceeds
        self.state["positions"] = [x for x in self.state["positions"] if x["id"] != p["id"]]
        cost = p["unit_debit"] * p["contracts"] + p["entry_commission"]
        pnl = proceeds - cost
        self.trades.append({
            "symbol": p["symbol"], "structure": p["structure"], "contracts": p["contracts"],
            "legs": self._legs_text(p["legs"]), "entry_date": p["entry_date"], "exit_date": str(pd.Timestamp(t).date()),
            "entry_unit": round(p["unit_debit"], 2), "exit_unit": round(f.unit_price, 2), "pnl": round(pnl, 2),
            "pnl_pct": round(pnl / cost * 100, 1) if cost else 0.0,
            "commission": round(p["entry_commission"] + f.commission, 2),
            "spread_cost": round(p["entry_spread_cost"] + f.spread_cost, 2),
            "exit_reason": reason, "entry_reason": p["entry_reason"]})
        self.events.append(f"{pd.Timestamp(t).date()} CHIUDE {p['structure']} {p['symbol']} a {f.unit_price:.2f} $ "
                           f"({reason}), PnL {pnl:+.2f} $")

    def settle_expired(self, t) -> None:
        """Posizioni arrivate a scadenza (non dovrebbe succedere con exit_dte): valore intrinseco."""
        for p in list(self.state["positions"]):
            if pd.Timestamp(p["legs"][0]["expiry"]) <= pd.Timestamp(t):
                qs = self.leg_quotes(p["symbol"], p["legs"], t)
                from .broker.paper import Fill
                val = sum(l["qty"] * q.mid for l, q in zip(p["legs"], qs)) * 100
                self._close(p, Fill(True, val, 0.0, 0.0), t, "scadenza")

    @staticmethod
    def _legs_text(legs) -> str:
        return " / ".join(f"{'+' if l['qty'] > 0 else '-'}{l['cp']}{l['strike']:g} {l['expiry']}" for l in legs)

    # ------------------------------------------------------------ persistenza (bot)
    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.state, indent=1, default=str))
        tmp.replace(path)

    def append_trades(self, path: Path) -> None:
        if not self.trades:
            return
        new = not path.exists()
        with open(path, "a", newline="") as f:
            w = csv.DictWriter(f, fieldnames=TRADE_FIELDS)
            if new:
                w.writeheader()
            w.writerows(self.trades)
        self.trades = []
