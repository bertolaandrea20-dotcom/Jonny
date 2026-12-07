"""Agente di sentiment: tono e attenzione del mercato su un sottostante.

Componenti (si usano solo quelle disponibili):
- paura di mercato (contrarian, ricostruibile sul passato): VIX molto sopra la sua media di un anno
  e già in calo dal picco = paura che si sgonfia -> rialzista;
- attenzione (ricostruibile sul passato): volumi anomali a 20 giorni nella direzione del movimento;
- social (SOLO in avanti): rapporto messaggi Bullish/Bearish su StockTwits, salvato giorno per
  giorno in data/sentiment/ (lo storico non è scaricabile gratis: va accumulato dal bot);
- LLM (opzionale, solo da cache): TradingAgents.
"""
from __future__ import annotations

import json
import logging
import math
from pathlib import Path

import numpy as np
import pandas as pd
import requests

from ..data.market import row_asof
from ..llm.tradingagents import LLMOpinions
from ..reports import AgentReport

log = logging.getLogger(__name__)
NAME = "sentiment"
STOCKTWITS = "https://api.stocktwits.com/api/2/streams/symbol/{sym}.json"


def fear_table(vix: pd.Series) -> pd.DataFrame:
    v = vix.dropna().astype(float)
    return pd.DataFrame({"vix": v, "mean": v.rolling(252).mean(), "std": v.rolling(252).std(),
                         "peak": v.rolling(10).max()})


def attention_table(df: pd.DataFrame) -> pd.DataFrame:
    vol = df["volume"].astype(float)
    z = (vol.rolling(20).mean() - vol.rolling(120).mean()) / (vol.rolling(120).std() / math.sqrt(20) + 1e-9)
    return pd.DataFrame({"volume_z20": z, "ret20": np.log(df["close"] / df["close"].shift(20)),
                         "vsum": vol.rolling(120).sum()})


def fear_component(row) -> tuple[float, dict] | None:
    if row is None or pd.isna(row["mean"]):
        return None
    last, mean, std, peak = float(row["vix"]), float(row["mean"]), float(row["std"]), float(row["peak"])
    z = (last - mean) / std if std > 0 else 0.0
    easing = last < 0.9 * peak
    s = 0.0
    if z > 1.0 and easing:
        s = min(1.0, 0.4 * z)            # paura alta che rientra: contrarian rialzista
    elif z > 2.0:
        s = -0.3                         # panico ancora in salita: prudenza
    return s, {"vix": last, "vix_z": z, "vix_easing": easing}


def attention_component(row) -> tuple[float, dict] | None:
    if row is None or pd.isna(row["volume_z20"]) or pd.isna(row["ret20"]) or not row["vsum"] > 0:
        return None
    z, r20 = float(row["volume_z20"]), float(row["ret20"])
    s = math.tanh(max(z, 0) / 3) * (1 if r20 > 0 else -1)
    return float(s), {"volume_z20": float(z), "ret20": r20}


class StockTwits:
    """Rapporto Bullish/Bearish degli ultimi 30 messaggi, salvato in cache giornaliera."""

    def __init__(self, cache_dir: str = "data/sentiment"):
        self.dir = Path(cache_dir)

    def get(self, sym: str, day: str, fetch: bool) -> dict | None:
        p = self.dir / f"{day}.json"
        data = json.loads(p.read_text()) if p.exists() else {}
        if sym in data:
            return data[sym]
        if not fetch:
            return None
        try:
            r = requests.get(STOCKTWITS.format(sym=sym), timeout=15, headers={"User-Agent": "Mozilla/5.0"})
            r.raise_for_status()
            msgs = r.json().get("messages", [])
        except (requests.RequestException, ValueError) as e:
            log.info("StockTwits non disponibile per %s: %s", sym, e)
            return None
        tags = [((m.get("entities") or {}).get("sentiment") or {}).get("basic") for m in msgs]
        bull, bear = tags.count("Bullish"), tags.count("Bearish")
        data[sym] = {"bull": bull, "bear": bear, "n": len(msgs)}
        self.dir.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(data, indent=1))
        return data[sym]


class SentimentAgent:
    name = NAME

    def __init__(self, cfg, live: bool = False, llm: LLMOpinions | None = None):
        self.cfg, self.live = cfg, live
        self.llm = llm or LLMOpinions(cfg)
        self.st = StockTwits(str(Path(cfg.agents.llm_cache_dir).parent / "sentiment"))

    def report(self, sym: str, t, ctx) -> AgentReport | None:
        parts, feats, why = [], {}, []
        vix = ctx.market.vol_index.get("VIX")
        if vix is not None:
            f = fear_component(row_asof(ctx.table("fear", lambda: fear_table(vix)), t))
            if f:
                parts.append((f[0], 1.0)); feats.update(f[1]); why.append(f"paura VIX z={f[1]['vix_z']:+.1f}")
        a = attention_component(row_asof(ctx.table(("att", sym), lambda: attention_table(ctx.market.prices[sym])), t))
        if a:
            parts.append((a[0], 0.7)); feats.update(a[1]); why.append(f"volumi z={a[1]['volume_z20']:+.1f}")
        if self.cfg.agents.stocktwits:
            s = self.st.get(sym, str(pd.Timestamp(t).date()), fetch=self.live)
            if s and s["bull"] + s["bear"] >= 5:
                v = (s["bull"] - s["bear"]) / (s["bull"] + s["bear"])
                parts.append((v, 1.0)); feats["stocktwits"] = s; why.append(f"StockTwits {v:+.2f}")
        llm = self.llm.score(sym, t)
        if llm:
            parts.append((llm[0], 1.5)); feats["llm"] = llm[0]; why.append(llm[1])
        if not parts:
            return None
        w = sum(p[1] for p in parts)
        score = sum(p[0] * p[1] for p in parts) / w
        conf = min(1.0, abs(score) + 0.1 * (len(parts) - 1))
        return AgentReport(NAME, sym, str(pd.Timestamp(t).date()), score, conf, 20, feats, "; ".join(why))
