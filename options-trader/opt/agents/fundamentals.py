"""Agente fondamentale: crescita e redditività dai bilanci depositati alla SEC (XBRL).

Fonte: https://data.sec.gov/api/xbrl/companyfacts/CIK##########.json (gratuita). Ogni valore
ha la data di deposito (`filed`): si usano solo i dati depositati entro t, quindi lo stesso codice
è corretto anche sul passato (point-in-time). La SEC chiede un User-Agent con un contatto:
va impostato in `agents.sec_user_agent` (senza, l'agente resta spento).

Componenti (TTM = ultimi 4 trimestri):
- crescita dei ricavi TTM sull'anno prima;
- crescita dell'utile netto TTM;
- variazione del margine netto.
Opzionale: opinione di TradingAgents dalla cache (analista fondamentale + notizie).
Gli ETF e gli indici non hanno fondamentali: l'agente non dà opinione.
"""
from __future__ import annotations

import json
import logging
import math
import time
from pathlib import Path

import pandas as pd
import requests

from ..llm.tradingagents import LLMOpinions
from ..reports import AgentReport

log = logging.getLogger(__name__)
NAME = "fundamentals"
TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"
FACTS_URL = "https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json"
REVENUE_TAGS = ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet",
                "RevenueFromContractWithCustomerIncludingAssessedTax"]
INCOME_TAGS = ["NetIncomeLoss", "ProfitLoss"]


def quarterly_series(entries: list[dict], as_of) -> pd.Series:
    """Valori trimestrali noti entro as_of, per data di fine periodo. Il Q4 si ricava
    dall'annuale meno i tre trimestri precedenti quando non è depositato a parte."""
    t = pd.Timestamp(as_of)
    rows = []
    for e in entries:
        if "start" not in e or pd.Timestamp(e["filed"]) > t:
            continue
        days = (pd.Timestamp(e["end"]) - pd.Timestamp(e["start"])).days
        rows.append((pd.Timestamp(e["start"]), pd.Timestamp(e["end"]), days, float(e["val"]), pd.Timestamp(e["filed"])))
    if not rows:
        return pd.Series(dtype=float)
    df = pd.DataFrame(rows, columns=["start", "end", "days", "val", "filed"])
    df = df.sort_values("filed").drop_duplicates(["start", "end"], keep="last")   # l'ultima revisione nota
    q = df[(df.days >= 80) & (df.days <= 100)].set_index("end")["val"]
    q = q[~q.index.duplicated(keep="last")]
    for _, a in df[(df.days >= 350) & (df.days <= 380)].iterrows():
        if a.end in q.index:
            continue
        inside = q[(q.index > a.start) & (q.index < a.end)]
        if len(inside) == 3:
            q.loc[a.end] = a.val - inside.sum()
    return q.sort_index()


def ttm_growth(q: pd.Series) -> tuple[float, float] | None:
    """(TTM attuale, TTM di un anno prima) se ci sono 8 trimestri consecutivi."""
    if len(q) < 8:
        return None
    last8 = q.iloc[-8:]
    gaps = last8.index.to_series().diff().dt.days.iloc[1:]
    if (gaps > 100).any():
        return None
    return float(last8.iloc[-4:].sum()), float(last8.iloc[:4].sum())


def fundamental_score(facts: dict, as_of) -> tuple[float, dict, str] | None:
    gaap = (facts.get("facts") or {}).get("us-gaap") or {}

    def series(tags):
        for tag in tags:
            units = (gaap.get(tag) or {}).get("units") or {}
            q = quarterly_series(units.get("USD", []), as_of)
            if len(q) >= 8:
                return q
        return None

    rev, ni = series(REVENUE_TAGS), series(INCOME_TAGS)
    if rev is None:
        return None
    rg = ttm_growth(rev)
    if rg is None or rg[1] <= 0:
        return None
    g_rev = rg[0] / rg[1] - 1
    feats = {"rev_ttm": rg[0], "rev_growth": g_rev}
    parts = [(math.tanh(g_rev / 0.15), 0.4)]
    why = [f"ricavi TTM {g_rev:+.1%}"]
    if ni is not None:
        ng = ttm_growth(ni)
        if ng is not None:
            m_now, m_prev = ng[0] / rg[0], ng[1] / rg[1]
            g_ni = (ng[0] - ng[1]) / abs(ng[1]) if ng[1] != 0 else 0.0
            feats.update({"ni_ttm": ng[0], "ni_growth": g_ni, "margin": m_now, "margin_chg": m_now - m_prev})
            parts += [(math.tanh(g_ni / 0.3), 0.4), (math.tanh((m_now - m_prev) / 0.03), 0.2)]
            why += [f"utile TTM {g_ni:+.1%}", f"margine {m_now:.1%} ({m_now - m_prev:+.1%})"]
    w = sum(p[1] for p in parts)
    return sum(p[0] * p[1] for p in parts) / w, feats, ", ".join(why)


class SECFacts:
    """Scarica e mette in cache i companyfacts della SEC (al massimo uno ogni 7 giorni per titolo)."""

    def __init__(self, user_agent: str, cache_dir: str = "data/sec", fetch: bool = True):
        self.ua, self.dir, self.fetch = user_agent, Path(cache_dir), fetch
        self._ciks: dict | None = None
        self._mem: dict = {}

    def _get(self, url: str, dest: Path, max_age_days: float) -> dict | None:
        if dest.exists() and (not self.fetch or time.time() - dest.stat().st_mtime < max_age_days * 86400):
            return json.loads(dest.read_text())
        if not self.fetch or not self.ua:
            return None
        try:
            r = requests.get(url, headers={"User-Agent": self.ua}, timeout=30)
            r.raise_for_status()
        except requests.RequestException as e:
            log.info("SEC non raggiungibile (%s): %s", url, e)
            return json.loads(dest.read_text()) if dest.exists() else None
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(r.text)
        time.sleep(0.15)                       # la SEC chiede massimo 10 richieste al secondo
        return r.json()

    def cik(self, sym: str) -> int | None:
        if self._ciks is None:
            data = self._get(TICKERS_URL, self.dir / "company_tickers.json", 30) or {}
            self._ciks = {v["ticker"].upper(): int(v["cik_str"]) for v in data.values()}
        return self._ciks.get(sym.upper().replace(".", "-"))

    def facts(self, sym: str) -> dict | None:
        if sym not in self._mem:
            cik = self.cik(sym)
            self._mem[sym] = self._get(FACTS_URL.format(cik=cik), self.dir / f"{sym}.json", 7) if cik else None
        return self._mem[sym]


class FundamentalsAgent:
    name = NAME

    def __init__(self, cfg, live: bool = False, llm: LLMOpinions | None = None, sec: SECFacts | None = None):
        self.cfg = cfg
        cache = str(Path(cfg.agents.llm_cache_dir).parent / "sec")
        self.sec = sec or SECFacts(cfg.agents.sec_user_agent, cache, fetch=live)
        self.llm = llm or LLMOpinions(cfg)

    def report(self, sym: str, t, ctx) -> AgentReport | None:
        if sym in self.cfg.universe.index_vol:
            return None                           # ETF/indice: nessun bilancio
        parts, feats, why = [], {}, []
        facts = self.sec.facts(sym) if (self.sec.ua or self.sec.dir.joinpath(f"{sym}.json").exists()) else None
        if facts:
            f = fundamental_score(facts, t)
            if f:
                parts.append((f[0], 1.0)); feats.update(f[1]); why.append(f[2])
        llm = self.llm.score(sym, t)
        if llm:
            parts.append((llm[0], 1.0)); feats["llm"] = llm[0]; why.append(llm[1])
        if not parts:
            return None
        score = sum(p[0] * p[1] for p in parts) / sum(p[1] for p in parts)
        conf = min(1.0, 0.3 + 0.5 * abs(score))
        return AgentReport(NAME, sym, str(pd.Timestamp(t).date()), score, conf, 60, feats, "; ".join(why))
