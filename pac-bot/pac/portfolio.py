"""Portafoglio con costo medio ponderato (come il regime amministrato italiano) e stima delle tasse.

Lo stato vive in un JSON: quote, costo medio, liquidità, versamenti, storico operazioni e
massimo raggiunto (per gli avvisi di calo). Nessun dato sensibile.
"""
from __future__ import annotations

import json
import os
from dataclasses import asdict, dataclass, field


@dataclass
class Position:
    qty: float = 0.0
    avg_cost: float = 0.0       # euro per quota, commissioni di acquisto incluse

    @property
    def cost_basis(self) -> float:
        return self.qty * self.avg_cost


@dataclass
class Portfolio:
    positions: dict[str, Position] = field(default_factory=dict)
    cash: float = 0.0
    contributed: float = 0.0
    fees: float = 0.0
    taxes: float = 0.0
    peak_value: float = 0.0
    peak_by_asset: dict[str, float] = field(default_factory=dict)   # massimo valore per quota visto
    alerts_sent: list[str] = field(default_factory=list)
    last_cycle: str = ""        # "AAAA-MM" dell'ultimo ciclo mensile eseguito
    history: list[dict] = field(default_factory=list)

    # --- movimenti -------------------------------------------------------------------------
    def deposit(self, amount: float, date: str) -> None:
        if amount <= 0:
            return
        self.cash += amount
        self.contributed += amount
        self.history.append({"date": date, "type": "deposit", "amount": round(amount, 2)})

    def buy(self, key: str, qty: float, price: float, fee: float, date: str) -> None:
        if qty <= 0:
            raise ValueError("quantità non positiva")
        cost = qty * price + fee
        if cost > self.cash + 1e-6:
            raise ValueError(f"liquidità insufficiente: servono {cost:.2f} €, ci sono {self.cash:.2f} €")
        p = self.positions.setdefault(key, Position())
        p.avg_cost = (p.cost_basis + cost) / (p.qty + qty)
        p.qty += qty
        self.cash -= cost
        self.fees += fee
        self.history.append({"date": date, "type": "buy", "asset": key, "qty": round(qty, 6),
                             "price": round(price, 4), "fee": round(fee, 2)})

    def sell(self, key: str, qty: float, price: float, fee: float, tax_rate: float, date: str) -> float:
        """Vende e trattiene il 26% sulla plusvalenza (minusvalenze ETF non compensabili). Restituisce la tassa."""
        p = self.positions.get(key)
        if p is None or qty > p.qty + 1e-9:
            raise ValueError(f"vendita di {qty} {key} oltre le quote possedute")
        proceeds = qty * price - fee
        gain = proceeds - qty * p.avg_cost
        tax = tax_rate * gain if gain > 0 else 0.0
        p.qty -= qty
        if p.qty <= 1e-9:
            del self.positions[key]
        self.cash += proceeds - tax
        self.fees += fee
        self.taxes += tax
        self.history.append({"date": date, "type": "sell", "asset": key, "qty": round(qty, 6),
                             "price": round(price, 4), "fee": round(fee, 2), "tax": round(tax, 2)})
        return tax

    # --- valutazioni -----------------------------------------------------------------------
    def values(self, prices: dict[str, float]) -> dict[str, float]:
        return {k: p.qty * prices[k] for k, p in self.positions.items()}

    def value(self, prices: dict[str, float]) -> float:
        return self.cash + sum(self.values(prices).values())

    def weights(self, prices: dict[str, float]) -> dict[str, float]:
        v = self.values(prices)
        tot = sum(v.values())
        return {k: x / tot for k, x in v.items()} if tot > 0 else {}

    def net_liquidation(self, prices: dict[str, float], tax_rate: float, fee: float = 0.0) -> float:
        """Quanto avresti in tasca vendendo tutto oggi, tasse incluse."""
        out = self.cash
        for k, p in self.positions.items():
            proceeds = p.qty * prices[k] - fee
            gain = proceeds - p.cost_basis
            out += proceeds - (tax_rate * gain if gain > 0 else 0.0)
        return out

    def update_peaks(self, prices: dict[str, float]) -> None:
        self.peak_value = max(self.peak_value, self.value(prices))
        for k in self.positions:
            self.peak_by_asset[k] = max(self.peak_by_asset.get(k, 0.0), prices[k])

    # --- persistenza -----------------------------------------------------------------------
    def to_dict(self) -> dict:
        d = asdict(self)
        d["positions"] = {k: asdict(v) for k, v in self.positions.items()}
        return d

    @classmethod
    def from_dict(cls, d: dict) -> "Portfolio":
        d = dict(d)
        d["positions"] = {k: Position(**v) for k, v in (d.get("positions") or {}).items()}
        return cls(**d)

    def save(self, path: str) -> None:
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.to_dict(), f, indent=2, ensure_ascii=False)
        os.replace(tmp, path)

    @classmethod
    def load(cls, path: str) -> "Portfolio":
        if not os.path.exists(path):
            return cls()
        with open(path, encoding="utf-8") as f:
            return cls.from_dict(json.load(f))
