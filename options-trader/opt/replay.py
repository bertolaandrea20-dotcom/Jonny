"""Rigioca il bot giornaliero in simulazione su un periodo passato, un giorno di borsa alla volta.

  python -m opt.replay --config config.cloud.yaml --start 2026-06-01 --out replay_run

A ogni giorno il bot vede solo i dati fino a quella chiusura (prezzi e VIX tagliati), esegue
``run.cycle`` come farebbe la routine quotidiana e salva stato, operazioni e report in ``--out``.
Serve a vedere il bot all'opera senza aspettare mesi: è lo stesso codice del bot, non il backtest.
"""
from __future__ import annotations

import argparse
import json
import logging
from dataclasses import replace
from pathlib import Path

import pandas as pd

from .config import load_config
from .data.market import Market, load_market
from .run import cycle


def replay(cfg, market: Market, start, end=None, out: str = "replay_run", echo=print) -> list[str]:
    cfg = replace(cfg, state_dir=out)
    Path(out).mkdir(parents=True, exist_ok=True)
    cal = market.calendar()
    end = pd.Timestamp(end) if end is not None else cal[-1]
    days = cal[(cal >= pd.Timestamp(start)) & (cal <= end)]
    log_lines, equity = [], []
    for t in days:
        view = Market({s: df.loc[:t] for s, df in market.prices.items()},
                      {k: v.loc[:t] for k, v in market.vol_index.items()})
        events = cycle(cfg, market=view, kill_switch=str(Path(out) / "STOP"))
        st = json.loads((Path(out) / f"{cfg.broker}_paper.json").read_text())
        equity.append({"date": t.date(), "equity": round(st["equity"], 2), "cash": round(st["cash"], 2),
                       "positions": len(st["positions"])})
        for e in events[:-1]:                                   # l'ultima riga è lo stato
            log_lines.append(e)
            echo(e)
    pd.DataFrame(equity).to_csv(Path(out) / "equity.csv", index=False)
    (Path(out) / "log.txt").write_text("\n".join(log_lines) + "\n")
    return log_lines


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.cloud.yaml")
    ap.add_argument("--start", required=True)
    ap.add_argument("--end", default=None)
    ap.add_argument("--out", default="replay_run")
    args = ap.parse_args()
    logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(message)s")
    cfg = load_config(args.config)
    cfg = replace(cfg, agents=replace(cfg.agents, stocktwits=False))   # StockTwits non ha storico
    market = load_market(cfg)
    replay(cfg, market, args.start, args.end, args.out)
    st = json.loads((Path(args.out) / f"{cfg.broker}_paper.json").read_text())
    print((Path(args.out) / "status.md").read_text())
    print(f"Operazioni chiuse: {Path(args.out) / 'trades.csv'}  |  curva: {Path(args.out) / 'equity.csv'}")


if __name__ == "__main__":
    main()
