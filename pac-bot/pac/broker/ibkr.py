"""Interactive Brokers: compra ETF UCITS con ordini LIMITE, solo quote intere.

Demo (porta 4002) di default. Reale solo con `mode: live` + CONFIRM_LIVE=yes + porta reale.
Attenzione fiscale: IBKR in Italia è in regime dichiarativo (le plusvalenze le dichiari tu nel
quadro RT); Trade Republic e Scalable sono in regime amministrato.
Il bot non vende mai: nessun metodo di vendita è esposto.
"""
from __future__ import annotations

import logging
import math
import time

from . import Fill

log = logging.getLogger(__name__)


class IBKRBroker:
    executes = True

    def __init__(self, cfg, ib=None):
        self.cfg, self.i = cfg, cfg.ibkr
        self.ib = ib
        self._contracts: dict = {}

    def connect(self):
        if self.ib is None:
            from ib_async import IB  # serve solo con broker: ibkr
            self.ib = IB()
        if not self.ib.isConnected():
            self.ib.connect(self.i.host, self.i.port, clientId=self.i.client_id, account=self.i.account)
        return self.ib

    def contract(self, key: str):
        if key not in self._contracts:
            from ib_async import Stock
            a = self.cfg.assets[key]
            q = self.connect().qualifyContracts(Stock(a.ibkr_symbol, a.ibkr_exchange, self.i.currency))
            if not q:
                raise KeyError(f"IBKR non riconosce {a.ibkr_symbol} su {a.ibkr_exchange}")
            self._contracts[key] = q[0]
        return self._contracts[key]

    def buy(self, key: str, amount: float, price: float, wait_s: float = 30.0) -> Fill | None:
        limit = round(price * (1 + self.i.limit_slippage), 2)
        qty = math.floor(amount / limit)
        if qty < 1:
            log.info("%s: %.2f € non bastano per una quota a %.2f €, resta in liquidità", key, amount, limit)
            return None
        from ib_async import LimitOrder
        ib = self.connect()
        order = LimitOrder("BUY", qty, limit, tif="DAY", account=self.i.account or "")
        trade = ib.placeOrder(self.contract(key), order)
        t0 = time.monotonic()
        while not trade.isDone() and time.monotonic() - t0 < wait_s:
            ib.sleep(1)
        if not trade.isDone():
            ib.cancelOrder(order)
            ib.sleep(1)
        filled = trade.orderStatus.filled
        if not filled:
            log.info("%s: ordine limite %.2f non eseguito, annullato", key, limit)
            return None
        fee = sum(abs(f.commissionReport.commission or 0) for f in trade.fills if f.commissionReport)
        return Fill(key, float(filled), float(trade.orderStatus.avgFillPrice), float(fee))
