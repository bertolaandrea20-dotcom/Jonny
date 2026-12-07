"""Esecuzione simulata: si compra a prezzo medio + fill_fraction x mezzo spread, si vende a
prezzo medio - fill_fraction x mezzo spread. Commissione per contratto e per gamba."""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Fill:
    ok: bool
    unit_price: float        # $ per 1 struttura, x100 (debito pagato in apertura, incasso in chiusura)
    commission: float        # $ totali
    spread_cost: float       # $ totali pagati rispetto al prezzo medio
    note: str = ""


def leg_price(q, qty: int, opening: bool, fill_fraction: float) -> tuple[float, float]:
    """Prezzo eseguito di una gamba e costo di spread rispetto al medio (per 1 opzione)."""
    buy = (qty > 0) == opening
    half = (q.ask - q.bid) / 2
    px = q.mid + fill_fraction * half if buy else max(0.0, q.mid - fill_fraction * half)
    return px, abs(px - q.mid)


class PaperBroker:
    name = "paper"

    def __init__(self, cfg):
        self.c = cfg.costs

    def execute(self, legs: list[dict], quotes: list, n: int, opening: bool, symbol: str | None = None) -> Fill:
        if any(q is None for q in quotes):
            return Fill(False, 0.0, 0.0, 0.0, "quotazione mancante")
        unit = cost = 0.0
        for leg, q in zip(legs, quotes):
            px, sc = leg_price(q, leg["qty"], opening, self.c.fill_fraction)
            sign = leg["qty"] if opening else -leg["qty"]          # + = si paga
            unit += sign * px
            cost += sc
        unit_usd = (unit if opening else -unit) * 100
        comm = self.c.commission_per_contract * n * len(legs)
        return Fill(True, unit_usd, comm, cost * 100 * n)
