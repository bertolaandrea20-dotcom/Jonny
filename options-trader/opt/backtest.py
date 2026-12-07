"""Backtest giornaliero sullo stesso Engine del bot.

Decisioni alla chiusura di t con dati fino a t; esecuzione all'APERTURA del giorno dopo, con il
prezzo di apertura del sottostante e la volatilità nota alla chiusura di t. Le opzioni sono prezzate
dalla catena sintetica (opt/volmodel.py): vedi i limiti in docs/.

  python -m opt.backtest --config config.example.yaml --start 2007-01-01 --end 2026-12-01
  python -m opt.backtest --baseline ...   # confronto: call ATM comprata ogni volta che si può
"""
from __future__ import annotations

import argparse
import json
import math
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np
import pandas as pd

from .agents.volatility import VolatilityAgent
from .broker.paper import PaperBroker
from .config import load_config
from .data.market import load_market
from .engine import Engine
from .reports import AgentReport
from .volmodel import SyntheticChain


class AlwaysBullish:
    """Agente finto per il confronto: sempre rialzista (equivale a comprare call a ripetizione)."""
    name = "technical"

    def report(self, sym, t, ctx):
        return AgentReport("technical", sym, str(pd.Timestamp(t).date()), 1.0, 1.0, 30, {}, "sempre rialzista")


@dataclass
class Result:
    equity: pd.Series
    trades: pd.DataFrame
    events: list[str]
    metrics: dict


def metrics(equity: pd.Series, trades: pd.DataFrame, capital: float) -> dict:
    eq = equity.dropna()
    if len(eq) < 2:
        return {}
    years = (eq.index[-1] - eq.index[0]).days / 365.25
    ret = eq.iloc[-1] / capital - 1
    daily = eq.pct_change().dropna()
    dd = (eq / eq.cummax() - 1).min()
    m = {"start": str(eq.index[0].date()), "end": str(eq.index[-1].date()), "final_equity": round(float(eq.iloc[-1]), 2),
         "total_return_pct": round(ret * 100, 2),
         "cagr_pct": round(((eq.iloc[-1] / capital) ** (1 / years) - 1) * 100, 2) if years > 0 and eq.iloc[-1] > 0 else None,
         "max_drawdown_pct": round(float(dd) * 100, 2),
         "sharpe": round(float(daily.mean() / daily.std() * math.sqrt(252)), 2) if daily.std() > 0 else 0.0,
         "trades": int(len(trades))}
    if len(trades):
        wins = trades[trades.pnl > 0]
        losses = trades[trades.pnl <= 0]
        m.update({"win_rate_pct": round(len(wins) / len(trades) * 100, 1),
                  "avg_trade_pct": round(float(trades.pnl_pct.mean()), 1),
                  "profit_factor": round(float(wins.pnl.sum() / -losses.pnl.sum()), 2) if losses.pnl.sum() < 0 else None,
                  "commission_usd": round(float(trades.commission.sum()), 2),
                  "spread_cost_usd": round(float(trades.spread_cost.sum()), 2),
                  "calls": int((trades.structure.isin(["long_call", "bull_call_spread"])).sum()),
                  "puts": int((trades.structure.isin(["long_put", "bear_put_spread"])).sum()),
                  "spreads": int(trades.structure.str.contains("spread").sum())})
    return m


def buy_and_hold(market, sym: str, start, end, capital: float) -> pd.Series:
    c = market.prices[sym]["close"].loc[pd.Timestamp(start): pd.Timestamp(end)]
    return capital * c / c.iloc[0]


def run_backtest(cfg, market, start, end, agents=None, chain=None, quiet: bool = True) -> Result:
    chain = chain or SyntheticChain(market, cfg)
    eng = Engine(cfg, market, chain, PaperBroker(cfg), agents=agents, kill_switch="__no_stop_in_backtest__")
    cal = market.calendar()
    cal = cal[(cal >= pd.Timestamp(start)) & (cal <= pd.Timestamp(end))]
    equity = {}
    pending, plan_day = None, None
    for i, t in enumerate(cal):
        if pending is not None:
            spot = {s: float(market.prices[s].loc[t, "open"]) for s in market.prices if t in market.prices[s].index}
            eng.execute(pending[0], pending[1], t, spot=spot, iv_date=plan_day)
            pending = None
        eng.settle_expired(t)
        eng.mark(t)
        equity[t] = eng.state["equity"]
        if i < len(cal) - 1:
            eng.state["day_start_equity"] = eng.state["equity"]
            pending, plan_day = eng.plan(t), t
        if i % 60 == 0:
            eng.store.prune(t - pd.Timedelta(days=5))
            if not quiet:
                print(f"{t.date()} equity {eng.state['equity']:.0f}", flush=True)
    trades = pd.DataFrame(eng.trades)
    eq = pd.Series(equity)
    return Result(eq, trades, eng.events, metrics(eq, trades, cfg.risk.capital))


def baseline_config(cfg):
    d = replace(cfg.decision, min_agree=1, min_score=0.1, spread_if_vol_below=-2.0)
    r = replace(cfg.risk, exit_on_flip=False)
    a = replace(cfg.agents, weights={"technical": 1.0})
    return replace(cfg, decision=d, risk=r, agents=a)


def save(res: Result, out: Path, extra: dict | None = None) -> None:
    out.mkdir(parents=True, exist_ok=True)
    res.equity.rename("equity").to_csv(out / "equity.csv", index_label="date")
    res.trades.to_csv(out / "trades.csv", index=False)
    (out / "events.txt").write_text("\n".join(res.events))
    (out / "summary.json").write_text(json.dumps({**res.metrics, **(extra or {})}, indent=1))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="config.yaml")
    ap.add_argument("--start", default="2007-01-01")
    ap.add_argument("--end", default="2026-12-31")
    ap.add_argument("--out", default="results/backtest")
    ap.add_argument("--baseline", action="store_true")
    args = ap.parse_args()
    cfg = load_config(args.config)
    market = load_market(cfg)
    agents = None
    if args.baseline:
        cfg = baseline_config(cfg)
        agents = [AlwaysBullish(), VolatilityAgent()]
    res = run_backtest(cfg, market, args.start, args.end, agents=agents, quiet=False)
    bh = buy_and_hold(market, cfg.universe.symbols[0], args.start, args.end, cfg.risk.capital)
    extra = {"buy_hold_" + cfg.universe.symbols[0] + "_pct": round((bh.iloc[-1] / bh.iloc[0] - 1) * 100, 2)}
    save(res, Path(args.out), extra)
    print(json.dumps({**res.metrics, **extra}, indent=1))


if __name__ == "__main__":
    main()
