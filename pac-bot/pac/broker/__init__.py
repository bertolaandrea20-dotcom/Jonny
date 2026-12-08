"""Broker: `paper` (simulato), `manual` (istruzioni per Trade Republic / Scalable), `ibkr` (Interactive Brokers)."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Fill:
    key: str
    qty: float
    price: float
    fee: float


def make_broker(cfg, ib=None):
    if cfg.broker == "paper":
        from .paper import PaperBroker
        return PaperBroker(cfg)
    if cfg.broker == "manual":
        from .manual import ManualBroker
        return ManualBroker(cfg)
    if cfg.broker == "ibkr":
        from .ibkr import IBKRBroker
        return IBKRBroker(cfg, ib=ib)
    raise ValueError(cfg.broker)
