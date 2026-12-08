"""Ricostruisce data/history_eur.csv (prezzi di fine mese in euro, base 100) dalle fonti pubbliche.

Fonti: Johnbrick123/sp500-data (prices.parquet, prezzi aggiustati per i dividendi) e
datasets/exchange-rates (euro per dollaro). Uso:
    python tools/build_history.py --prices /tmp/data/prices.parquet --fx /tmp/study/eur.csv

Serie (approssimazioni degli ETF UCITS, non coperte dal cambio):
  WORLD     70% SPY + 30% EFA ribilanciati ogni giorno (MSCI World circa)
  SP500     SPY
  NDX       QQQ (Nasdaq 100)
  NDX2X     2x giornaliero di QQQ meno costo del prestito e TER 0,6% (come Amundi Nasdaq-100 2x)
  SP500_2X  idem su SPY
  EM        EEM
"""
from __future__ import annotations

import argparse

import pandas as pd

# tasso di finanziamento USD medio annuo (approssimato, %), usato per il costo della leva
USD_RATE = {2005: 3.2, 2006: 5.0, 2007: 5.0, 2008: 1.9, 2009: 0.2, 2010: 0.2, 2011: 0.1, 2012: 0.1, 2013: 0.1,
            2014: 0.1, 2015: 0.1, 2016: 0.4, 2017: 1.0, 2018: 1.8, 2019: 2.2, 2020: 0.4, 2021: 0.1, 2022: 1.7,
            2023: 5.0, 2024: 5.2, 2025: 4.3, 2026: 3.8}


def leveraged(r: pd.Series, L: float = 2.0, ter: float = 0.006) -> pd.Series:
    rate = pd.Series([USD_RATE.get(t.year, 2.0) / 100 for t in r.index], index=r.index)
    return L * r - (L - 1) * rate / 252 - ter / 252


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--prices", required=True)
    ap.add_argument("--fx", required=True)
    ap.add_argument("--out", default="data/history_eur.csv")
    a = ap.parse_args()
    px = pd.read_parquet(a.prices, columns=["date", "ticker", "adj_close"])
    px = px[px.ticker.isin(["SPY", "EFA", "QQQ", "EEM"]) & (px.date >= "2005-01-01")]
    px = px.pivot(index="date", columns="ticker", values="adj_close").sort_index()
    px.index = pd.DatetimeIndex(px.index).normalize()
    fx = pd.read_csv(a.fx, header=None, names=["date", "c", "eur"], parse_dates=["date"]).set_index("date")["eur"]
    fx = fx.reindex(px.index).ffill()
    r = px.pct_change().fillna(0)
    usd = pd.DataFrame({
        "WORLD": (1 + 0.7 * r["SPY"] + 0.3 * r["EFA"]).cumprod(),
        "SP500": (1 + r["SPY"]).cumprod(),
        "NDX": (1 + r["QQQ"]).cumprod(),
        "NDX2X": (1 + leveraged(r["QQQ"])).cumprod(),
        "SP500_2X": (1 + leveraged(r["SPY"])).cumprod(),
        "EM": (1 + r["EEM"]).cumprod(),
    })
    eur = usd.mul(fx, axis=0).dropna()
    m = eur.resample("ME").last()
    m = 100 * m / m.iloc[0]
    m.index.name = "date"
    m.round(4).to_csv(a.out)
    print(f"{a.out}: {len(m)} mesi, {m.index[0].date()} - {m.index[-1].date()}")


if __name__ == "__main__":
    main()
