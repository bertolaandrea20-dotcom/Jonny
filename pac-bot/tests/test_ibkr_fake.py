"""IBKR senza rete: un finto IB che si comporta come ib_async (stesso oggetto Trade aggiornato)."""
import sys
import types

from pac.broker.ibkr import IBKRBroker
from pac.config import from_dict


class _Status:
    def __init__(self):
        self.filled, self.avgFillPrice = 0, 0.0


class _Trade:
    def __init__(self, order, fill_price):
        self.order, self.orderStatus, self.fills = order, _Status(), []
        self.fill_price = fill_price

    def isDone(self):
        return self.orderStatus.filled == self.order.totalQuantity


class FakeIB:
    def __init__(self, fill=True):
        self.fill, self.orders, self.cancelled = fill, [], []

    def isConnected(self):
        return True

    def qualifyContracts(self, c):
        return [c]

    def placeOrder(self, contract, order):
        self.orders.append(order)
        self.trade = _Trade(order, order.lmtPrice)
        return self.trade

    def sleep(self, s):
        if self.fill:
            self.trade.orderStatus.filled = self.trade.order.totalQuantity
            self.trade.orderStatus.avgFillPrice = self.trade.fill_price

    def cancelOrder(self, order):
        self.cancelled.append(order)


def _install_fake_ib_async(monkeypatch):
    m = types.ModuleType("ib_async")

    class Stock:
        def __init__(self, symbol, exchange, currency):
            self.symbol, self.exchange, self.currency = symbol, exchange, currency

    class LimitOrder:
        def __init__(self, action, qty, price, **kw):
            self.action, self.totalQuantity, self.lmtPrice = action, qty, price
            self.orderType = "LMT"

    m.Stock, m.LimitOrder = Stock, LimitOrder
    monkeypatch.setitem(sys.modules, "ib_async", m)


def test_ibkr_buys_whole_shares_with_limit(monkeypatch):
    _install_fake_ib_async(monkeypatch)
    ib = FakeIB()
    b = IBKRBroker(from_dict({"broker": "ibkr"}), ib=ib)
    f = b.buy("WORLD", 250, 100.0, wait_s=2)
    o = ib.orders[0]
    assert o.orderType == "LMT" and o.action == "BUY" and o.totalQuantity == 2 and o.lmtPrice == 100.3
    assert f.qty == 2 and f.price == 100.3


def test_ibkr_skips_when_amount_too_small_and_cancels_unfilled(monkeypatch):
    _install_fake_ib_async(monkeypatch)
    ib = FakeIB(fill=False)
    b = IBKRBroker(from_dict({"broker": "ibkr"}), ib=ib)
    assert b.buy("WORLD", 50, 100.0) is None and not ib.orders
    assert b.buy("WORLD", 250, 100.0, wait_s=0.01) is None and ib.cancelled


def test_ibkr_has_no_sell():
    assert not hasattr(IBKRBroker, "sell")
