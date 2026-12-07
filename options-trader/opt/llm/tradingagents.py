"""Opinioni LLM da TradingAgents (github.com/TauricResearch/TradingAgents), solo tramite cache.

Ripreso da kronos-sol-bot/bot/bias.py. TradingAgents ha già analisti di fondamentali, notizie,
social e tecnica: qui la sua decisione finale diventa bullish / neutral / bearish per simbolo e
giorno, salvata in <llm_cache_dir>/<SIMBOLO>.json.

Anti look-ahead: il valore del giorno D è calcolato con data di analisi D-1.
Il backtest non chiama mai l'LLM: legge solo la cache (allow_compute=False).
"""
from __future__ import annotations

import json
import logging
import os
import re
import sys
from datetime import timedelta
from pathlib import Path

import pandas as pd

log = logging.getLogger(__name__)
BULLISH, NEUTRAL, BEARISH = "bullish", "neutral", "bearish"
SCORE = {BULLISH: 1.0, NEUTRAL: 0.0, BEARISH: -1.0}
_KEYWORDS = {"UNDERWEIGHT": BEARISH, "OVERWEIGHT": BULLISH, "STRONG BUY": BULLISH, "STRONG SELL": BEARISH,
             "BUY": BULLISH, "SELL": BEARISH, "HOLD": NEUTRAL}
_PATTERN = re.compile(r"\b(" + "|".join(sorted(_KEYWORDS, key=len, reverse=True)) + r")\b")


def parse_decision(decision) -> str:
    """Ultima parola chiave trovata nel testo (la conclusione finale)."""
    matches = _PATTERN.findall(str(decision).upper())
    if not matches:
        raise ValueError(f"Decisione TradingAgents non riconosciuta: {str(decision)[:200]!r}")
    return _KEYWORDS[matches[-1]]


class LLMCache:
    def __init__(self, cache_dir: str, symbol: str):
        self.path = Path(cache_dir) / f"{symbol}.json"
        self.data: dict = json.loads(self.path.read_text()) if self.path.exists() else {}

    def get(self, day: str) -> str | None:
        e = self.data.get(day)
        return e["bias"] if e else None

    def set(self, day: str, bias: str, raw: str = "") -> None:
        self.data[day] = {"bias": bias, "raw": raw[:2000]}
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = f"{self.path}.tmp"
        Path(tmp).write_text(json.dumps(self.data, indent=1, ensure_ascii=False))
        os.replace(tmp, self.path)


class TradingAgentsRunner:
    """Costoso: decine di chiamate LLM per ogni simbolo e giorno."""

    def __init__(self, repo_path: str, config: dict | None = None):
        repo = Path(repo_path).resolve()
        if repo.exists():
            sys.path.insert(0, str(repo))
        try:
            from tradingagents.default_config import DEFAULT_CONFIG  # type: ignore
            from tradingagents.graph.trading_graph import TradingAgentsGraph  # type: ignore
        except ImportError as e:
            raise ImportError("TradingAgents non installato: git clone https://github.com/TauricResearch/"
                              "TradingAgents vendor/TradingAgents && pip install ./vendor/TradingAgents") from e
        c = DEFAULT_CONFIG.copy()
        c.update({k: v for k, v in (config or {}).items() if v not in ("", None)})
        self.graph = TradingAgentsGraph(debug=False, config=c)

    def run(self, symbol: str, analysis_date: str) -> tuple[str, str]:
        _, decision = self.graph.propagate(symbol, analysis_date)
        return parse_decision(decision), str(decision)


class LLMOpinions:
    """Punteggio LLM per (simbolo, giorno): -1, 0, +1 oppure None se non disponibile."""

    def __init__(self, cfg, runner=None):
        self.a = cfg.agents
        self._caches: dict[str, LLMCache] = {}
        self._runner = runner

    def _cache(self, sym: str) -> LLMCache:
        if sym not in self._caches:
            self._caches[sym] = LLMCache(self.a.llm_cache_dir, sym)
        return self._caches[sym]

    def score(self, sym: str, t) -> tuple[float, str] | None:
        if not self.a.use_llm:
            return None
        day = pd.Timestamp(t).date()
        key = day.isoformat()
        cache = self._cache(sym)
        bias = cache.get(key)
        if bias is None and self.a.allow_llm_compute:
            try:
                if self._runner is None:
                    self._runner = TradingAgentsRunner(self.a.tradingagents_repo_path, self.a.tradingagents_config)
                bias, raw = self._runner.run(sym, (day - timedelta(days=1)).isoformat())
                cache.set(key, bias, raw)
            except Exception as e:  # noqa: BLE001 — un errore LLM non deve fermare il bot
                log.warning("TradingAgents fallito per %s: %s", sym, e)
                cache.set(key, NEUTRAL, f"ERRORE: {e}")
                bias = NEUTRAL
        if bias is None:
            return None
        return SCORE[bias], f"TradingAgents: {bias}"
