from pac.broker import make_broker
from pac.config import from_dict
from pac.engine import format_report, monthly_cycle, record_execution
from pac.guard import check
from pac.portfolio import Portfolio

P0 = {"WORLD": 100.0, "NDX": 1000.0, "NDX2X": 1000.0}


def cfg(**kw):
    return from_dict({"profile": "rischio_alto", "broker": "paper", **kw})


def test_paper_cycle_buys_and_reports():
    c, pf = cfg(), Portfolio()
    rep = monthly_cycle(c, pf, P0, "2026-12-02", make_broker(c))
    assert pf.contributed == 150 and pf.cash < 0.01
    w = pf.weights(P0)
    assert abs(w["WORLD"] - 0.7) < 0.01 and abs(w["NDX2X"] - 0.1) < 0.01
    text = format_report(c, pf, rep, P0)
    assert "Versati 150.00" in text


def test_manual_cycle_only_plans():
    c, pf = from_dict({"profile": "piu_rischio"}), Portfolio()
    rep = monthly_cycle(c, pf, P0, "2026-12-02", make_broker(c))
    assert pf.contributed == 0 and not pf.positions
    text = format_report(c, pf, rep, P0)
    assert "IE00B53SZB19" in text and "120.00 €" in text


def test_record_execution():
    pf = Portfolio()
    q = record_execution(pf, "WORLD", 40, 100, 0, "2026-12-02")
    assert q == 0.4 and pf.contributed == 40 and pf.cash == 0


def test_annual_sell_rebalance_only_when_enabled_and_in_month():
    c = cfg(rebalance={"sell": True, "band": 0.10, "month": 12})
    pf = Portfolio()
    pf.deposit(1000, "d")
    for k, v in {"WORLD": 500, "NDX": 200, "NDX2X": 300}.items():
        pf.buy(k, v / 100, 100, 0, "d")
    prices = {k: 100.0 for k in P0}
    monthly_cycle(c, pf, prices, "2027-06-02", make_broker(c), deposit=0)
    assert pf.weights(prices)["NDX2X"] > 0.29          # giugno: niente vendite
    rep = monthly_cycle(c, pf, prices, "2027-12-02", make_broker(c), deposit=0)
    assert rep.sales and abs(pf.weights(prices)["NDX2X"] - 0.1) < 0.02


def test_manual_rebalance_never_sells():
    c = from_dict({"profile": "rischio_alto", "rebalance": {"sell": True}})
    pf = Portfolio()
    pf.deposit(100, "d")
    pf.buy("NDX2X", 1, 100, 0, "d")
    rep = monthly_cycle(c, pf, {k: 100.0 for k in P0}, "2027-12-02", make_broker(c), deposit=0)
    assert "Da vendere a mano" in rep.sales[0] and pf.positions["NDX2X"].qty == 1


def test_guard_alerts_once_and_rearms():
    c = cfg()
    pf = Portfolio()
    monthly_cycle(c, pf, P0, "2026-12-02", make_broker(c))
    crash = {**P0, "NDX2X": 400.0}
    first = check(pf, crash, c.targets, c.guard)
    assert any("NDX2X è sotto del 60%" in m for m in first)
    assert not [m for m in check(pf, crash, c.targets, c.guard) if "NDX2X è sotto" in m]
    pf.update_peaks(P0)
    check(pf, P0, c.targets, c.guard)                   # recupero: soglie riarmate
    assert any("NDX2X è sotto" in m for m in check(pf, crash, c.targets, c.guard))
