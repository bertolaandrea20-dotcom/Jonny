"""Agente decisore: combina i report e sceglie la struttura. Codice deterministico, niente LLM.

1. Punteggio combinato = media dei punteggi direzionali pesata per peso x confidenza.
2. Si apre solo se |combinato| >= min_score, almeno `min_agree` agenti concordano e nessuno è
   fortemente contrario (veto).
3. Struttura: IV economica -> opzione singola (delta ~0,50); IV cara -> spread verticale a debito
   (compra delta 0,50, vende delta 0,25).
4. Scadenza mensile più vicina a dte_target, con almeno dte_min giorni.
"""
from __future__ import annotations

import pandas as pd

from ..reports import DIRECTIONAL, AgentReport, Intent, Leg

NAME = "decision"


def combine(reports: dict[str, AgentReport], weights: dict[str, float], min_conf: float) -> tuple[float, list]:
    num = den = 0.0
    used = []
    for name in DIRECTIONAL:
        r = reports.get(name)
        if r is None or r.confidence < min_conf:
            continue
        w = float(weights.get(name, 0.0)) * r.confidence
        if w <= 0:
            continue
        num += w * r.score
        den += w
        used.append(r)
    return (num / den if den > 0 else 0.0), used


class DecisionAgent:
    name = NAME

    def __init__(self, cfg):
        self.cfg, self.d = cfg, cfg.decision

    def decide(self, sym: str, t, reports: dict[str, AgentReport], chain) -> tuple[Intent | None, str, float]:
        """Ritorna (intenzione o None, motivo, punteggio combinato)."""
        d = self.d
        score, used = combine(reports, self.cfg.agents.weights, d.min_conf)
        if not used:
            return None, "nessun agente direzionale con opinione", 0.0
        if abs(score) < d.min_score:
            return None, f"punteggio combinato {score:+.2f} sotto soglia {d.min_score}", score
        direction = 1 if score > 0 else -1
        if direction > 0 and not d.allow_calls or direction < 0 and not d.allow_puts:
            return None, "direzione disattivata nel config", score
        agree = [r.agent for r in used if r.score * direction >= 0.1]
        need = min(d.min_agree, len(used))
        if len(agree) < need:
            return None, f"solo {len(agree)} agenti concordi su {need} richiesti ({', '.join(agree) or '-'})", score
        against = [r.agent for r in used if r.score * direction <= -d.veto]
        if against:
            return None, f"veto di {', '.join(against)}", score
        expiry = chain.pick_expiry(t, d.dte_target, d.dte_min, sym)
        if expiry is None:
            return None, "nessuna scadenza adatta", score
        cp = "C" if direction > 0 else "P"
        k_long = chain.strike_for(sym, t, expiry, cp, d.long_delta)
        if k_long is None:
            return None, "volatilità non disponibile", score
        vol = reports.get("volatility")
        vol_s = vol.score if vol is not None else 0.0
        e = str(expiry)
        if vol_s < d.spread_if_vol_below:
            k_short = chain.strike_for(sym, t, expiry, cp, d.short_delta)
            if k_short is None or k_short == k_long:
                return None, "strike dello spread coincidenti", score
            legs = [Leg(e, k_long, cp, 1), Leg(e, k_short, cp, -1)]
            structure = "bull_call_spread" if cp == "C" else "bear_put_spread"
        else:
            legs = [Leg(e, k_long, cp, 1)]
            structure = "long_call" if cp == "C" else "long_put"
        why = (f"combinato {score:+.2f} ({', '.join(f'{r.agent} {r.score:+.2f}' for r in used)}); "
               f"volatilità {vol_s:+.2f} -> {structure}")
        ids = [f"{r.agent}@{r.as_of}" for r in used] + ([f"volatility@{vol.as_of}"] if vol else [])
        return Intent(sym, direction, structure, legs, score, why, ids), why, score
