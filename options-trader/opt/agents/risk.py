"""Agente di rischio: ha l'ultima parola sulle aperture e forza le uscite.

Le uscite non vengono MAI bloccate. Le aperture si bloccano con: file STOP, pausa, stop per
drawdown, perdita giornaliera, troppe posizioni, premio aperto oltre il tetto, delta netto oltre
il tetto. La taglia è il numero di contratti che sta nel premio massimo per posizione.
"""
from __future__ import annotations

import math
from pathlib import Path

import pandas as pd

KILL_SWITCH_FILE = "STOP"


class RiskAgent:
    name = "risk"

    def __init__(self, cfg, kill_switch: str = KILL_SWITCH_FILE):
        self.cfg, self.r = cfg, cfg.risk
        self.kill_switch = kill_switch

    # ------------------------------------------------------------ aperture
    def blocked(self, state) -> str | None:
        if Path(self.kill_switch).exists():
            return "file STOP presente"
        if state.get("paused"):
            return "in pausa"
        if state.get("halted"):
            return f"aperture fermate: {state.get('halt_reason', '')}"
        start = state.get("day_start_equity") or 0.0
        if start > 0 and state["equity"] / start - 1 <= -self.r.daily_loss_limit:
            return "perdita giornaliera oltre il limite"
        return None

    def size(self, state, positions: list, intent, unit_debit: float, unit_delta_usd: float) -> tuple[int, str]:
        """Contratti da aprire (0 = no) e motivo. unit_debit: $ per 1 struttura (x100 incluso)."""
        why = self.blocked(state)
        if why:
            return 0, why
        eq = state["equity"]
        if len(positions) >= self.r.max_positions:
            return 0, "numero massimo di posizioni"
        if sum(1 for p in positions if p["symbol"] == intent.symbol) >= self.r.max_per_symbol:
            return 0, "già una posizione su questo sottostante"
        if unit_debit <= 0:
            return 0, "debito non valido"
        comm = self.cfg.costs.commission_per_contract * len(intent.legs)
        n = math.floor(self.r.risk_per_trade * eq / (unit_debit + comm))
        if n < 1:
            return 0, f"un contratto costa {unit_debit:.0f} $, oltre il {self.r.risk_per_trade:.0%} del capitale"
        open_risk = sum(p["max_loss"] for p in positions)
        room = self.r.max_open_risk * eq - open_risk
        n = min(n, math.floor(room / (unit_debit + comm)))
        if n < 1:
            return 0, "premio totale aperto al tetto"
        net = sum(p.get("delta_usd", 0.0) for p in positions)
        cap = self.r.max_net_delta * eq
        while n >= 1 and abs(net + n * unit_delta_usd) > cap and abs(net + n * unit_delta_usd) > abs(net):
            n -= 1
        if n < 1:
            return 0, "delta netto del portafoglio al tetto"
        return n, "ok"

    # ------------------------------------------------------------ uscite
    def exit_reason(self, pos: dict, value: float, t, combined: float | None) -> str | None:
        """value: valore di liquidazione di 1 struttura (x100), lato denaro/lettera."""
        debit = pos["unit_debit"]
        pnl = value / debit - 1 if debit > 0 else 0.0
        spread = len(pos["legs"]) > 1
        tp = self.r.take_profit_spread if spread else self.r.take_profit
        dte = (pd.Timestamp(pos["legs"][0]["expiry"]) - pd.Timestamp(t)).days
        if pnl >= tp:
            return f"take profit {pnl:+.0%}"
        if pnl <= -self.r.stop_loss:
            return f"stop loss {pnl:+.0%}"
        if dte <= self.r.exit_dte:
            return f"{dte} giorni alla scadenza"
        if self.r.exit_on_flip and combined is not None and combined * pos["direction"] <= -self.cfg.decision.min_score:
            return f"segnale girato ({combined:+.2f})"
        return None

    def update_after_mark(self, state) -> None:
        state["peak_equity"] = max(state.get("peak_equity", state["equity"]), state["equity"])
        dd = 1 - state["equity"] / state["peak_equity"]
        if dd >= self.r.max_drawdown and not state.get("halted"):
            state["halted"] = True
            state["halt_reason"] = f"drawdown {dd:.0%} oltre il massimo {self.r.max_drawdown:.0%}"
