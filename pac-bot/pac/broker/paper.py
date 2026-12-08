"""Broker simulato: compra quote frazionate come un PAC, pagando spread e commissione del PAC."""
from __future__ import annotations

from . import Fill


class PaperBroker:
    executes = True

    def __init__(self, cfg):
        self.c = cfg.costs

    def buy(self, key: str, amount: float, price: float) -> Fill | None:
        fee = self.c.pac_fee
        if amount <= fee:
            return None
        px = price * (1 + self.c.spread)
        return Fill(key, (amount - fee) / px, px, fee)

    def sell(self, key: str, qty: float, price: float) -> Fill:
        return Fill(key, qty, price * (1 - self.c.spread), self.c.order_fee)
