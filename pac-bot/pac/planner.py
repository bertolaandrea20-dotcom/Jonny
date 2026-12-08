"""Divide il versamento del mese tra gli ETF per avvicinare i pesi ai target, SOLO comprando.

Algoritmo "riempi chi è sotto": dopo il versamento il portafoglio ideale vale V + C; ogni ETF
dovrebbe valere w * (V + C). Il versamento va a chi è sotto il suo valore ideale, in proporzione
al buco. Se tutti sono sopra (non può succedere con C > 0) o il buco è minore di C, il resto va
secondo i pesi target. Le vendite non servono quasi mai: con versamenti regolari i pesi tornano a
posto da soli, e ogni vendita in guadagno paga il 26%.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Buy:
    key: str
    amount: float       # euro da investire (commissioni escluse)


def split_contribution(values: dict[str, float], targets: dict[str, float], amount: float,
                       min_buy: float = 1.0) -> list[Buy]:
    if amount <= 0:
        return []
    total_after = sum(values.get(k, 0.0) for k in targets) + amount
    gaps = {k: max(0.0, w * total_after - values.get(k, 0.0)) for k, w in targets.items()}
    gap_sum = sum(gaps.values())
    if gap_sum <= 1e-9:
        alloc = {k: amount * w for k, w in targets.items()}
    elif gap_sum >= amount:
        alloc = {k: amount * g / gap_sum for k, g in gaps.items()}
    else:  # colma tutti i buchi, il resto secondo i target
        rest = amount - gap_sum
        alloc = {k: gaps[k] + rest * w for k, w in targets.items()}
    # importi sotto il minimo: si spostano sul più grande, per non pagare ordini inutili
    small = [k for k, a in alloc.items() if 0 < a < min_buy]
    if small and len(small) < len(alloc):
        big = max(alloc, key=alloc.get)
        for k in small:
            alloc[big] += alloc.pop(k)
    # arrotonda ai centesimi senza perdere l'ultimo centesimo
    buys = [Buy(k, round(a, 2)) for k, a in alloc.items() if a > 0]
    diff = round(amount - sum(b.amount for b in buys), 2)
    if buys and diff:
        top = max(buys, key=lambda b: b.amount)
        top.amount = round(top.amount + diff, 2)
    return sorted(buys, key=lambda b: -b.amount)


def drift(weights: dict[str, float], targets: dict[str, float]) -> dict[str, float]:
    keys = set(weights) | set(targets)
    return {k: weights.get(k, 0.0) - targets.get(k, 0.0) for k in keys}


def pac_amounts(targets: dict[str, float], monthly: float, min_buy: float = 1.0) -> dict[str, float]:
    """Importi fissi da impostare nei PAC del broker (Trade Republic / Scalable)."""
    out = {k: round(monthly * w, 2) for k, w in targets.items() if monthly * w >= min_buy}
    diff = round(monthly - sum(out.values()), 2)
    if out and diff:
        k = max(out, key=out.get)
        out[k] = round(out[k] + diff, 2)
    return out
