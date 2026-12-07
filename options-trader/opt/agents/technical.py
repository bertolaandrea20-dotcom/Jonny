"""Agente tecnico: deterministico, solo prezzi del sottostante fino alla chiusura di t.

Tre componenti (riprese dalle famiglie di evo-trader/evo/signals.py):
- trend: prezzo sopra/sotto la media di 200 giorni e media 50 sopra/sotto la 200
  (il filtro a media mobile è la regola che ha retto meglio nei test di Jonny);
- momentum: rendimento a 6 mesi (escluso l'ultimo mese) normalizzato per la volatilità;
- mean reversion: eccesso di breve (5 giorni) in z-score, con peso piccolo e segno opposto.
Le feature sono calcolate in blocco su tutta la serie con finestre solo all'indietro: il valore
del giorno t usa solo prezzi fino a t, identico a ricalcolarlo da zero quel giorno.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd

from ..data.market import row_asof
from ..reports import AgentReport

NAME = "technical"


def technical_table(close: pd.Series) -> pd.DataFrame:
    c = close.astype(float)
    r = np.log(c).diff()
    vol = r.rolling(63).std() * math.sqrt(252)
    df = pd.DataFrame({
        "close": c, "sma50": c.rolling(50).mean(), "sma200": c.rolling(200).mean(), "vol63": vol,
        "mom6m": np.log(c.shift(21) / c.shift(147)),
        "z5": np.log(c / c.shift(5)) / (vol * math.sqrt(5 / 252)),
    })
    df["n"] = np.arange(1, len(c) + 1)
    return df


def technical_features(close: pd.Series) -> dict | None:
    row = technical_table(close).iloc[-1]
    return _features(row)


def _features(row) -> dict | None:
    if row is None or row["n"] < 210 or row[["sma200", "vol63", "mom6m", "z5"]].isna().any() or row["vol63"] <= 0:
        return None
    return {k: float(row[k]) for k in ("close", "sma50", "sma200", "vol63", "mom6m", "z5")}


def technical_score(f: dict) -> tuple[float, float, str]:
    trend = 0.5 * (1 if f["close"] > f["sma200"] else -1) + 0.5 * (1 if f["sma50"] > f["sma200"] else -1)
    mom = math.tanh(f["mom6m"] / (f["vol63"] * math.sqrt(0.5)))
    mr = -math.tanh(f["z5"] / 2)
    score = 0.45 * trend + 0.4 * mom + 0.15 * mr
    conf = min(1.0, abs(score) * 1.2)
    why = (f"trend {trend:+.1f} (prezzo vs media 200g), momentum 6m {f['mom6m']:+.1%} "
           f"-> {mom:+.2f}, eccesso 5g z={f['z5']:+.1f}")
    return score, conf, why


class TechnicalAgent:
    name = NAME

    def report(self, sym: str, t, ctx) -> AgentReport | None:
        tab = ctx.table(("tech", sym), lambda: technical_table(ctx.market.prices[sym]["close"]))
        f = _features(row_asof(tab, t))
        if f is None:
            return None
        s, c, why = technical_score(f)
        return AgentReport(NAME, sym, str(pd.Timestamp(t).date()), s, c, 30, f, why)
