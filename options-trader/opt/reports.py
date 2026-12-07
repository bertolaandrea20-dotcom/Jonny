"""Il contratto comune tra gli agenti: report di analisi, intenzioni, archivio con `as_of`.

Gli agenti non si parlano tra loro: scrivono AgentReport nell'archivio e il decisore li legge.
Il backtest rilegge lo stesso archivio, rispettando `as_of` (mai dati successivi alla decisione).
"""
from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path

import pandas as pd

DIRECTIONAL = ("technical", "sentiment", "fundamentals")


@dataclass
class AgentReport:
    agent: str               # technical | sentiment | fundamentals | volatility
    symbol: str
    as_of: str               # ISO date/time: dati usati fino a questo istante, mai oltre
    score: float             # -1 ribassista .. +1 rialzista (volatilità: -1 IV cara .. +1 IV economica)
    confidence: float        # 0 .. 1 (0 = nessuna opinione: il decisore lo ignora)
    horizon_days: int = 30
    features: dict = field(default_factory=dict)
    rationale: str = ""
    source: str = "rules"    # rules | llm | cache

    def __post_init__(self):
        self.score = float(max(-1.0, min(1.0, self.score)))
        self.confidence = float(max(0.0, min(1.0, self.confidence)))


@dataclass
class Leg:
    expiry: str              # YYYY-MM-DD
    strike: float
    cp: str                  # C | P
    qty: int                 # +1 comprata, -1 venduta (per unità di struttura)


@dataclass
class Intent:
    symbol: str
    direction: int           # +1 rialzista (call), -1 ribassista (put)
    structure: str           # long_call | long_put | bull_call_spread | bear_put_spread
    legs: list[Leg]
    score: float
    reason: str
    reports: list[str] = field(default_factory=list)


class ReportStore:
    """Archivio dei report: in memoria per il backtest, su file JSONL (uno al giorno) per il bot."""

    def __init__(self, path: str | None = None):
        self.path = Path(path) if path else None
        self.rows: list[AgentReport] = []

    def add(self, r: AgentReport) -> None:
        self.rows.append(r)
        if self.path is not None:
            self.path.mkdir(parents=True, exist_ok=True)
            day = str(r.as_of)[:10]
            with open(self.path / f"{day}.jsonl", "a") as f:
                f.write(json.dumps(asdict(r), ensure_ascii=False, default=str) + "\n")

    def latest(self, symbol: str, agent: str, as_of) -> AgentReport | None:
        """Ultimo report dell'agente per il simbolo con as_of <= as_of (anti look-ahead)."""
        t = pd.Timestamp(as_of)
        best = None
        for r in reversed(self.rows):
            if r.symbol == symbol and r.agent == agent and pd.Timestamp(r.as_of) <= t:
                if best is None or pd.Timestamp(r.as_of) > pd.Timestamp(best.as_of):
                    best = r
                if best is not None and pd.Timestamp(best.as_of) == t:
                    break
        return best

    def prune(self, keep_after) -> None:
        """Libera memoria nel backtest: tiene solo i report più recenti di keep_after."""
        t = pd.Timestamp(keep_after)
        self.rows = [r for r in self.rows if pd.Timestamp(r.as_of) >= t]
