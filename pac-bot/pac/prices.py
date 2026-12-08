"""Prezzi: storico mensile per il backtest e ultimo prezzo giornaliero da Yahoo per il bot."""
from __future__ import annotations

import os

import pandas as pd
import requests

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HISTORY = os.path.join(HERE, "data", "history_eur.csv")


def load_history(path: str = HISTORY) -> pd.DataFrame:
    return pd.read_csv(path, parse_dates=["date"], index_col="date")


def parse_yahoo_chart(payload: dict) -> float:
    res = payload["chart"]["result"][0]
    price = res["meta"].get("regularMarketPrice")
    if price is None:
        closes = [c for c in res["indicators"]["quote"][0]["close"] if c is not None]
        price = closes[-1]
    return float(price)


def fetch_last_prices(assets: dict, session=None) -> dict[str, float]:
    """Ultimo prezzo in euro per ogni ETF (simbolo `yahoo` della configurazione)."""
    s = session or requests.Session()
    out = {}
    for key, a in assets.items():
        r = s.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{a.yahoo}",
                  params={"range": "5d", "interval": "1d"}, headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
        r.raise_for_status()
        out[key] = parse_yahoo_chart(r.json())
    return out
