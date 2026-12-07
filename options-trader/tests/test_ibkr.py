"""IBKRBroker con un finto ib_async: ordini limite a passi, mai a mercato, cancellazione se non eseguito."""
import sys
import types
from types import SimpleNamespace

import pytest

from opt.broker.ibkr import IBKRBroker
from opt.pricing import Greeks
from opt.volmodel import Quote


@pytest.fixture(autouse=True)
def fake_ib_async(monkeypatch):
    mod = types.ModuleType("ib_async")

    class LimitOrder(SimpleNamespace):
        def __init__(self, action, qty, px, tif="DAY"):
            super().__init__(action=action, totalQuantity=qty, lmtPrice=px, tif=tif, orderType="LMT")

    class Bag(SimpleNamespace):
        pass

    class ComboLeg(SimpleNamespace):
        pass

    mod.LimitOrder, mod.Bag, mod.ComboLeg = LimitOrder, Bag, ComboLeg
    monkeypatch.setitem(sys.modules, "ib_async", mod)


class FakeIB:
    def __init__(self, fill_at=None):
        self.fill_at, self.placed, self.cancelled = fill_at, [], []

    def placeOrder(self, contract, order):
        """Come ib_async: lo stesso ordine ripiazzato aggiorna lo stesso Trade."""
        self.placed.append((contract, order.lmtPrice, order.orderType))
        filled = self.fill_at is not None and order.lmtPrice >= self.fill_at
        if not hasattr(order, "_trade"):
            order._trade = SimpleNamespace(order=order, fills=[], orderStatus=SimpleNamespace())
        order._trade.orderStatus.status = "Filled" if filled else "Submitted"
        order._trade.orderStatus.avgFillPrice = order.lmtPrice
        return order._trade

    def cancelOrder(self, order):
        self.cancelled.append(order)


class FakeSession:
    def __init__(self, ib):
        self.ib = ib

    def connect(self):
        return self.ib

    def option(self, sym, expiry, strike, cp):
        return SimpleNamespace(conId=hash((expiry, strike, cp)) % 10**6, symbol=sym)


def q(bid, ask):
    return Quote(bid, ask, (bid + ask) / 2, 0.2, Greeks((bid + ask) / 2, 0.5, 0, 0, 0))


def broker(cfg, ib):
    b = IBKRBroker(cfg, FakeSession(ib), sleep=lambda s: None)
    return b


def test_limit_steps_from_mid_and_fills(cfg):
    ib = FakeIB(fill_at=2.04)
    f = broker(cfg, ib).execute([{"qty": 1, "expiry": "2030-01-18", "strike": 100, "cp": "C"}], [q(1.9, 2.1)], 3,
                                opening=True, symbol="SPY")
    prices = [p for _, p, _ in ib.placed]
    assert prices[0] == 2.0 and all(t == "LMT" for _, _, t in ib.placed)
    assert f.ok and f.unit_price == pytest.approx(204)


def test_not_filled_is_cancelled(cfg):
    ib = FakeIB(fill_at=None)
    f = broker(cfg, ib).execute([{"qty": 1, "expiry": "2030-01-18", "strike": 100, "cp": "C"}], [q(1.9, 2.1)], 1,
                                opening=True, symbol="SPY")
    assert not f.ok and ib.cancelled
    assert max(p for _, p, _ in ib.placed) <= 2.1          # mai oltre il lato opposto


def test_spread_uses_combo(cfg):
    ib = FakeIB(fill_at=0.0)
    legs = [{"qty": 1, "expiry": "2030-01-18", "strike": 100, "cp": "C"},
            {"qty": -1, "expiry": "2030-01-18", "strike": 105, "cp": "C"}]
    f = broker(cfg, ib).execute(legs, [q(3.0, 3.2), q(1.0, 1.1)], 1, opening=True, symbol="SPY")
    contract = ib.placed[0][0]
    assert [l.action for l in contract.comboLegs] == ["BUY", "SELL"] and f.ok
