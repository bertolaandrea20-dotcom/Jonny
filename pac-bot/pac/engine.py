"""Ciclo mensile, uguale per bot e backtest: versa, divide il versamento, compra, controlla i rischi."""
from __future__ import annotations

from dataclasses import dataclass, field

from . import guard
from .planner import Buy, pac_amounts, split_contribution
from .portfolio import Portfolio


@dataclass
class CycleReport:
    date: str
    deposit: float
    plan: list[Buy]
    fills: list = field(default_factory=list)
    sales: list[str] = field(default_factory=list)
    alerts: list[str] = field(default_factory=list)
    value: float = 0.0
    net: float = 0.0


def monthly_cycle(cfg, pf: Portfolio, prices: dict[str, float], date: str, broker,
                  deposit: float | None = None) -> CycleReport:
    sales = annual_rebalance(cfg, pf, prices, date, broker)
    first = pf.contributed == 0
    amount = deposit if deposit is not None else (cfg.initial + cfg.monthly if first else cfg.monthly)
    values = {k: v for k, v in pf.values(prices).items() if k in cfg.targets}
    if broker.executes:
        pf.deposit(amount, date)
        investable = pf.cash  # include eventuali avanzi dei mesi prima (es. quote intere su IBKR)
    else:
        investable = amount
    plan = split_contribution(values, cfg.targets, investable, cfg.min_buy)
    rep = CycleReport(date=date, deposit=amount, plan=plan, sales=sales)
    if broker.executes:
        for b in plan:
            spend = min(b.amount, pf.cash)
            f = broker.buy(b.key, spend, prices[b.key])
            if f is not None:
                pf.buy(f.key, f.qty, f.price, f.fee, date)
                rep.fills.append(f)
    pf.update_peaks(prices)
    rep.alerts = guard.check(pf, prices, cfg.targets, cfg.guard)
    rep.value = pf.value(prices)
    rep.net = pf.net_liquidation(prices, cfg.costs.tax_rate)
    return rep


def annual_rebalance(cfg, pf: Portfolio, prices: dict[str, float], date: str, broker) -> list[str]:
    """Una volta l'anno, se attivo: riporta al target chi lo supera di più della banda.

    Con il broker simulato vende davvero; con manuale e IBKR manda solo l'istruzione (il bot non
    invia mai ordini di vendita reali)."""
    r = cfg.rebalance
    if not r.sell or int(date[5:7]) != r.month or not pf.positions:
        return []
    total = sum(pf.values(prices).values())
    out = []
    for k, w in pf.weights(prices).items():
        tgt = cfg.targets.get(k, 0.0)
        if w - tgt <= r.band:
            continue
        qty = (w - tgt) * total / prices[k]
        if hasattr(broker, "sell"):
            f = broker.sell(k, qty, prices[k])
            tax = pf.sell(k, f.qty, f.price, f.fee, cfg.costs.tax_rate, date)
            out.append(f"Venduto {f.qty:.4f} {k} ({w:.0%} contro {tgt:.0%}), tasse {tax:.2f} €")
        else:
            out.append(f"Da vendere a mano: circa {qty * prices[k]:.2f} € di {k} "
                       f"({w:.0%} contro un obiettivo di {tgt:.0%}). Paghi il 26% sull'eventuale guadagno.")
    return out


def record_execution(pf: Portfolio, key: str, amount: float, price: float, fee: float, date: str) -> float:
    """Registra un acquisto fatto dal PAC del broker (modalità manuale). Restituisce le quote."""
    pf.deposit(amount, date)
    qty = (amount - fee) / price
    pf.buy(key, qty, price, fee, date)
    return qty


def format_report(cfg, pf: Portfolio, rep: CycleReport, prices: dict[str, float]) -> str:
    lines = [f"📅 PAC {rep.date} · profilo {cfg.profile}"]
    if rep.fills:
        lines.append(f"Versati {rep.deposit:.2f} €. Acquisti:")
        for f in rep.fills:
            lines.append(f"  • {f.key}: {f.qty:.4f} quote a {f.price:.2f} € (commissione {f.fee:.2f} €)")
        if pf.cash > 0.5:
            lines.append(f"  Liquidità rimasta: {pf.cash:.2f} €")
    else:
        lines.append(f"Questo mese investi {sum(b.amount for b in rep.plan):.2f} € così:")
        for b in rep.plan:
            a = cfg.assets[b.key]
            lines.append(f"  • {b.amount:.2f} € su {a.name} ({a.isin})")
        fixed = pac_amounts(cfg.targets, cfg.monthly, cfg.min_buy)
        if any(abs(fixed.get(b.key, 0) - b.amount) > 0.5 for b in rep.plan):
            lines.append("  Gli importi differiscono dal PAC fisso per riequilibrare: aggiornali nell'app "
                         "o aggiungi un acquisto singolo.")
    lines += rep.sales
    if pf.positions:
        w = pf.weights(prices)
        lines.append("Portafoglio: " + ", ".join(f"{k} {w[k]:.0%}" for k in sorted(w)) +
                     f" · valore {rep.value:.2f} € · versati {pf.contributed:.2f} € · "
                     f"netto se vendi oggi {rep.net:.2f} €")
    lines += rep.alerts
    return "\n".join(lines)
