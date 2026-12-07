"""Bot giornaliero: una esecuzione per giorno di borsa (anche da una routine cloud).

  python -m opt.run --config config.yaml           # un controllo, poi esce

Stessa semantica del backtest:
- alla chiusura dell'ultimo giorno disponibile (t) gli agenti scrivono i report e si decide;
- con broker: paper gli ordini restano IN ATTESA e si eseguono alla prossima esecuzione,
  al prezzo di APERTURA del giorno dopo (come nel backtest);
- con broker: ibkr gli ordini partono subito come ordini limite sul conto (demo con mode: paper).
  Conviene lanciarlo a mercato aperto (es. 15:45 ora italiana) così gli ordini vengono eseguiti.
Un file STOP nella cartella blocca le aperture; le chiusure restano sempre possibili.
"""
from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path

import pandas as pd

from .broker.paper import PaperBroker
from .config import load_config
from .data.market import load_market
from .engine import Engine, new_state
from .reports import ReportStore
from .telegram_ui import Telegram
from .volmodel import SyntheticChain

log = logging.getLogger(__name__)


def make_chain_broker(cfg, market):
    if cfg.broker == "ibkr":
        from .broker.ibkr import IBKRBroker, IBKRChain, IBKRSession
        session = IBKRSession(cfg)
        return IBKRChain(market, cfg, session), IBKRBroker(cfg, session)
    return SyntheticChain(market, cfg), PaperBroker(cfg)


def status_text(state: dict, capital: float) -> str:
    lines = [f"Valore {state['equity']:.2f} $ (capitale iniziale {capital:.2f} $, "
             f"{(state['equity'] / capital - 1):+.1%}); liquidità {state['cash']:.2f} $"]
    for p in state["positions"]:
        pnl = p["last_value"] / p["unit_debit"] - 1 if p["unit_debit"] else 0.0
        lines.append(f"- {p['contracts']} x {p['structure']} {p['symbol']} "
                     f"{' / '.join(str(l['strike']) + l['cp'] + ' ' + l['expiry'] for l in p['legs'])}: {pnl:+.0%}")
    if state.get("halted"):
        lines.append(f"APERTURE FERMATE: {state.get('halt_reason')}")
    return "\n".join(lines)


def cycle(cfg, market=None, chain=None, broker=None, kill_switch: str = "STOP") -> list[str]:
    market = market or load_market(cfg)
    if chain is None or broker is None:
        chain, broker = make_chain_broker(cfg, market)
    sdir = Path(cfg.state_dir)
    state_path = sdir / ("live.json" if cfg.mode == "live" else f"{cfg.broker}_paper.json")
    state = json.loads(state_path.read_text()) if state_path.exists() else new_state(cfg.risk.capital)
    eng = Engine(cfg, market, chain, broker, ReportStore(str(sdir / "reports")), state, live=True,
                 kill_switch=kill_switch)
    t = max(df.index[-1] for df in market.prices.values())
    if state.get("last_date") == str(t.date()):
        return []                                           # nessuna candela nuova
    events = []
    pend = state.pop("pending", None)
    if pend and cfg.broker == "paper":
        spot = {s: float(market.prices[s].loc[t, "open"]) for s in market.prices if t in market.prices[s].index}
        eng.execute(pend["closes"], pend["opens"], t, spot=spot, iv_date=pend["date"])
    eng.settle_expired(t)
    eng.mark(t)
    state["day_start_equity"] = state["equity"]
    closes, opens = eng.plan(t)
    if cfg.broker == "paper":
        state["pending"] = {"date": str(t.date()), "closes": closes, "opens": opens}
        for c in closes:
            events.append(f"{t.date()} chiusura in attesa per la posizione {c['id']}: {c['reason']}")
        for o in opens:
            events.append(f"{t.date()} apertura in attesa: {o['contracts']} x {o['intent']['structure']} "
                          f"{o['symbol']} ({o['intent']['reason']})")
    else:
        eng.execute(closes, opens, t)
        eng.mark(t)
    state["last_date"] = str(t.date())
    eng.save(state_path)
    eng.append_trades(sdir / "trades.csv")
    events = eng.events + events + [status_text(state, cfg.risk.capital)]
    (sdir / "status.md").write_text(f"# Stato al {t.date()}\n\n" + status_text(state, cfg.risk.capital) + "\n")
    return events


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    cfg = load_config(args.config)
    if cfg.data.source == "sp500data":
        print("Nota: sp500data si aggiorna una volta al giorno; per il bot conviene data.source: yahoo")
    print(f"=== {pd.Timestamp.now(tz='UTC').isoformat(timespec='seconds')} "
          f"{'SOLDI VERI' if cfg.mode == 'live' else 'simulazione'} broker={cfg.broker}", flush=True)
    events = cycle(cfg)
    tg = Telegram(cfg.secrets.telegram_token, cfg.secrets.telegram_chat_id, cfg.telegram.enabled)
    for e in events:
        print(e, flush=True)
    if events:
        tg.send("\n".join(events[-15:]))


if __name__ == "__main__":
    main()
