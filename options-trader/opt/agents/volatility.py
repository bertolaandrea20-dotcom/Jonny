"""Agente di volatilità: dice se le opzioni sono care o economiche.

Punteggio: +1 IV economica (conviene comprare opzioni singole), -1 IV cara (meglio uno spread a
debito, che vende volatilità con la gamba corta). Componenti:
- IV rank a 12 mesi (posizione della IV di oggi tra minimo e massimo dell'ultimo anno);
- rapporto IV / volatilità realizzata a 20 giorni (premio per il rischio di volatilità).
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd

from ..data.market import row_asof
from ..reports import AgentReport

NAME = "volatility"


def vol_table(iv: pd.Series, close: pd.Series) -> pd.DataFrame:
    rv20 = np.log(close.astype(float)).diff().rolling(20).std() * math.sqrt(252)
    lo, hi = iv.rolling(252, min_periods=120).min(), iv.rolling(252, min_periods=120).max()
    df = pd.DataFrame({"iv": iv, "lo": lo, "hi": hi}).join(rv20.rename("rv20"), how="left")
    df["rv20"] = df["rv20"].ffill()
    df["iv_rank"] = ((df.iv - df.lo) / (df.hi - df.lo)).where(df.hi > df.lo, 0.5)
    df["iv_rv"] = (df.iv / df.rv20).where(df.rv20 > 0, 1.0)
    return df


def vol_score(iv: float, iv_rank: float, iv_rv: float) -> tuple[float, str]:
    s = 0.6 * (0.5 - iv_rank) * 2 + 0.4 * math.tanh((1.0 - iv_rv) * 2)
    return float(max(-1, min(1, s))), f"IV {iv:.1%}, IV rank {iv_rank:.0%}, IV/realizzata {iv_rv:.2f}"


class VolatilityAgent:
    name = NAME

    def report(self, sym: str, t, ctx) -> AgentReport | None:
        tab = ctx.table(("vol", sym), lambda: vol_table(ctx.chain.iv_series(sym), ctx.market.prices[sym]["close"]))
        row = row_asof(tab, t)
        if row is None or row[["iv_rank", "iv_rv"]].isna().any() or pd.isna(row["lo"]):
            return None
        s, why = vol_score(row.iv, row.iv_rank, row.iv_rv)
        feats = {k: float(row[k]) for k in ("iv", "iv_rank", "rv20", "iv_rv")}
        return AgentReport(NAME, sym, str(pd.Timestamp(t).date()), s, 1.0, 30, feats, why)
