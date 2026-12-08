import json
from dataclasses import replace

import pandas as pd
import pytest

from opt.agents.risk import RiskAgent
from opt.backtest import run_backtest
from opt.broker.paper import PaperBroker
from opt.engine import Engine, new_state
from opt.reports import Intent, Leg
from opt.run import cycle
from opt.volmodel import SyntheticChain
from tests.conftest import make_market


def intent(sym="SPY"):
    return Intent(sym, 1, "long_call", [Leg("2030-01-18", 100, "C", 1)], 0.6, "test")


def test_sizing_and_limits(cfg, tmp_path):
    r = RiskAgent(cfg, kill_switch=str(tmp_path / "STOP"))
    st = new_state(100000)
    n, _ = r.size(st, [], intent(), 500.0, 25000.0)
    assert n == 3                                     # 2% di 100k = 2000 $ / (500 + commissione)
    assert r.size(st, [], intent(), 5000.0, 1.0)[0] == 0
    assert r.size(st, [{"symbol": "SPY", "max_loss": 1}], intent(), 500.0, 1.0)[0] == 0   # già una su SPY
    (tmp_path / "STOP").write_text("")
    assert r.size(st, [], intent(), 500.0, 1.0) == (0, "file STOP presente")


def test_exits(cfg):
    r = RiskAgent(cfg)
    pos = {"unit_debit": 100.0, "legs": [{"expiry": "2022-03-18"}], "direction": 1}
    assert "take profit" in r.exit_reason(pos, 185.0, "2022-02-01", None)
    assert "stop loss" in r.exit_reason(pos, 45.0, "2022-02-01", None)
    assert "scadenza" in r.exit_reason(pos, 100.0, "2022-03-10", None)
    assert "girato" in r.exit_reason(pos, 100.0, "2022-02-01", -0.6)
    assert r.exit_reason(pos, 110.0, "2022-02-01", 0.2) is None


def test_drawdown_halts_openings(cfg):
    r = RiskAgent(cfg)
    st = new_state(100000)
    st["equity"] = 55000
    r.update_after_mark(st)
    assert st["halted"] and r.blocked(st)


def test_paper_fill_pays_spread(cfg, market):
    ch = SyntheticChain(market, cfg)
    t = market.prices["SPY"].index[-40]
    e = ch.pick_expiry(t, 45, 30)
    K = ch.strike_for("SPY", t, e, "C", 0.5)
    q = ch.quote("SPY", t, e, K, "C")
    b = PaperBroker(cfg)
    f_open = b.execute([{"qty": 1}], [q], 2, opening=True)
    f_close = b.execute([{"qty": 1}], [q], 2, opening=False)
    assert f_open.unit_price == pytest.approx(q.ask * 100) and f_close.unit_price == pytest.approx(q.bid * 100)
    assert f_open.commission == pytest.approx(2 * cfg.costs.commission_per_contract)


def test_backtest_runs_and_conserves_cash(cfg, market):
    res = run_backtest(cfg, market, market.prices["SPY"].index[260], market.prices["SPY"].index[-1])
    assert res.metrics["trades"] > 0
    t = res.trades
    assert ((t.exit_date >= t.entry_date)).all()
    # Valore finale = capitale + PnL chiusi + valore delle posizioni aperte (nessun soldo creato dal nulla).
    assert res.equity.iloc[-1] <= cfg.risk.capital + t.pnl.sum() + 0.15 * cfg.risk.capital * 5


def test_backtest_decisions_ignore_future(cfg):
    m1, m2 = make_market(seed=3), make_market(seed=3)
    cut = m1.prices["SPY"].index[520]
    for df in m2.prices.values():
        df.loc[df.index > cut, ["open", "high", "low", "close"]] *= 0.5
    a = run_backtest(cfg, m1, m1.prices["SPY"].index[260], cut)
    b = run_backtest(cfg, m2, m2.prices["SPY"].index[260], cut)
    assert a.equity.equals(b.equity)


def test_bot_cycle_pending_then_filled(cfg, tmp_path):
    m = make_market(seed=5, drift=0.0015)
    full = {s: df.copy() for s, df in m.prices.items()}
    cfg = replace(cfg, decision=replace(cfg.decision, min_score=0.2, min_agree=1))
    opened = False
    for k in range(400, 460):
        for s in m.prices:
            m.prices[s] = full[s].iloc[:k]
        cycle(cfg, market=m, kill_switch=str(tmp_path / "STOP"))
        st = json.loads((tmp_path / "state" / "paper_paper.json").read_text())
        if st["positions"]:
            opened = True
            p = st["positions"][0]
            assert p["entry_date"] > st["pending"]["date"] or p["entry_date"] == st["last_date"]
            break
    assert opened
    assert (tmp_path / "state" / "status.md").exists()
    assert cycle(cfg, market=m, kill_switch=str(tmp_path / "STOP")) == []      # stessa candela: niente


def test_replay_runs_bot_day_by_day(cfg, tmp_path):
    from opt.replay import replay
    m = make_market(seed=5, drift=0.0015)
    cfg = replace(cfg, decision=replace(cfg.decision, min_score=0.2, min_agree=1))
    out = tmp_path / "rp"
    replay(cfg, m, m.prices["SPY"].index[400], m.prices["SPY"].index[520], str(out), echo=lambda e: None)
    eq = pd.read_csv(out / "equity.csv")
    assert len(eq) == 121 and (out / "status.md").exists()
    assert (out / "trades.csv").exists() or eq.positions.max() > 0
