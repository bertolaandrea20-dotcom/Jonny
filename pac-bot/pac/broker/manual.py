"""Broker manuale: Trade Republic e Scalable non hanno API pubbliche per i privati.

Il bot non compra: calcola gli importi e li manda come istruzioni. Quando il PAC del broker è stato
eseguito, lo registri con `python -m pac.run record ...` e il bot aggiorna il portafoglio.
"""
from __future__ import annotations


class ManualBroker:
    executes = False

    def __init__(self, cfg):
        self.cfg = cfg

    def buy(self, key: str, amount: float, price: float):
        return None
