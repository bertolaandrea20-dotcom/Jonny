"""Backtest mensile del PAC con lo stesso `monthly_cycle` del bot.

Prezzi: data/history_eur.csv (fine mese, in euro). Costi: spread a ogni acquisto, commissione del PAC,
26% sulle plusvalenze quando si vende tutto alla fine ("netto").

    python -m pac.backtest                       # tutti i profili, finestre standard
    python -m pac.backtest --initial 100 --monthly 50 --out results
"""
from __future__ import annotations

import argparse
import os

import pandas as pd

from .broker.paper import PaperBroker
from .config import PROFILES, from_dict
from .engine import monthly_cycle
from .portfolio import Portfolio
from .prices import load_history

WINDOWS = {
    "2007-2026 (20 anni)": ("2006-12-31", "2026-11-30"),
    "2017-2026 (10 anni)": ("2016-12-31", "2026-11-30"),
    "2022-2026 (5 anni)": ("2021-12-31", "2026-11-30"),
    "Nov 2007 - ott 2012 (crisi)": ("2007-10-31", "2012-10-31"),
}



def irr_monthly(flows: list[float]) -> float:
    """Rendimento annuo ponderato per il denaro: flussi mensili (negativi = versamenti, ultimo = valore)."""
    def npv(r):
        return sum(f / (1 + r) ** i for i, f in enumerate(flows))
    lo, hi = -0.2, 0.2  # mensile
    if npv(lo) * npv(hi) > 0:
        return float("nan")
    for _ in range(200):
        mid = (lo + hi) / 2
        if npv(lo) * npv(mid) <= 0:
            hi = mid
        else:
            lo = mid
    return (1 + (lo + hi) / 2) ** 12 - 1


def run(cfg, hist: pd.DataFrame, start: str, end: str, rebalance: bool = True) -> dict:
    cols = {k: cfg.assets[k].history for k in cfg.targets}
    h = hist.loc[start:end, list(cols.values())].dropna()
    pf, broker = Portfolio(), PaperBroker(cfg)
    twr, flows, prev_post = [1.0], [], None
    for i, (t, row) in enumerate(h.iterrows()):
        prices = {k: float(row[c]) for k, c in cols.items()}
        if prev_post:
            twr.append(twr[-1] * pf.value(prices) / prev_post)
        dep = cfg.initial + cfg.monthly if i == 0 else cfg.monthly
        if rebalance:
            monthly_cycle(cfg, pf, prices, str(t.date()), broker, deposit=dep)
        else:  # importi fissi secondo i target
            pf.deposit(dep, str(t.date()))
            for k, w in cfg.targets.items():
                f = broker.buy(k, min(dep * w, pf.cash), prices[k])
                if f:
                    pf.buy(k, f.qty, f.price, f.fee, str(t.date()))
        flows.append(-dep)
        prev_post = pf.value(prices)
    flows[-1] += pf.net_liquidation(prices, cfg.costs.tax_rate)
    s = pd.Series(twr, index=h.index)
    yearly = s.resample("YE").last().pct_change().dropna()
    return {
        "versati": pf.contributed,
        "valore": pf.value(prices),
        "netto": pf.net_liquidation(prices, cfg.costs.tax_rate),
        "rend_annuo_netto": irr_monthly(flows),
        "calo_max": float((s / s.cummax() - 1).min()),
        "anno_peggiore": float(yearly.min()) if len(yearly) else float("nan"),
        "pesi_finali": pf.weights(prices),
    }


def table(initial: float, monthly: float, hist: pd.DataFrame, base: dict | None = None) -> pd.DataFrame:
    rows = []
    for prof in PROFILES:
        cfg = from_dict({**(base or {}), "profile": prof, "initial": initial, "monthly": monthly, "broker": "paper"})
        for wname, (a, b) in WINDOWS.items():
            variants = [("versamenti", cfg, True)]
            if prof != "base":
                sell_cfg = from_dict({**(base or {}), "profile": prof, "initial": initial, "monthly": monthly,
                                      "broker": "paper", "rebalance": {"sell": True}})
                variants += [("nessuno", cfg, False), ("versamenti + vendita annuale", sell_cfg, True)]
            for name, c, reb in variants:
                r = run(c, hist, a, b, rebalance=reb)
                rows.append({"profilo": prof, "riequilibrio": name, "periodo": wname,
                             "versati €": round(r["versati"]), "netto €": round(r["netto"]),
                             "rend. annuo netto %": round(100 * r["rend_annuo_netto"], 1),
                             "calo max %": round(100 * r["calo_max"], 1),
                             "anno peggiore %": round(100 * r["anno_peggiore"], 1),
                             "leva finale %": round(100 * sum(v for k, v in r["pesi_finali"].items()
                                                              if c.assets[k].leverage > 1))})
    return pd.DataFrame(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--initial", type=float, default=100.0)
    ap.add_argument("--monthly", type=float, default=50.0)
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    hist = load_history()
    df = table(a.initial, a.monthly, hist)
    pd.set_option("display.width", 200)
    print(df.to_string(index=False))
    if a.out:
        os.makedirs(a.out, exist_ok=True)
        df.to_csv(os.path.join(a.out, f"pac_{int(a.initial)}_{int(a.monthly)}.csv"), index=False)


if __name__ == "__main__":
    main()
