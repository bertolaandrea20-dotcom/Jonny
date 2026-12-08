import pytest

from pac.portfolio import Portfolio


def test_average_cost_and_tax():
    pf = Portfolio()
    pf.deposit(300, "2026-01-02")
    pf.buy("WORLD", 1, 100, 0, "2026-01-02")
    pf.buy("WORLD", 1, 200, 0, "2026-02-02")
    assert pf.positions["WORLD"].avg_cost == 150
    tax = pf.sell("WORLD", 1, 250, 1, 0.26, "2026-03-02")
    assert tax == pytest.approx(0.26 * (249 - 150))
    assert pf.cash == pytest.approx(249 - tax)


def test_losses_pay_no_tax_and_net_liquidation():
    pf = Portfolio()
    pf.deposit(100, "d")
    pf.buy("NDX", 2, 50, 0, "d")
    assert pf.net_liquidation({"NDX": 40}, 0.26) == 80
    assert pf.net_liquidation({"NDX": 100}, 0.26) == pytest.approx(200 - 0.26 * 100)


def test_cannot_overspend_or_oversell():
    pf = Portfolio()
    pf.deposit(10, "d")
    with pytest.raises(ValueError):
        pf.buy("WORLD", 1, 11, 0, "d")
    with pytest.raises(ValueError):
        pf.sell("WORLD", 1, 10, 0, 0.26, "d")


def test_roundtrip(tmp_path):
    pf = Portfolio()
    pf.deposit(100, "d")
    pf.buy("WORLD", 0.5, 100, 0, "d")
    p = tmp_path / "s" / "p.json"
    pf.save(str(p))
    q = Portfolio.load(str(p))
    assert q.positions["WORLD"].qty == 0.5 and q.contributed == 100 and q.history == pf.history
    assert Portfolio.load(str(tmp_path / "missing.json")).contributed == 0
