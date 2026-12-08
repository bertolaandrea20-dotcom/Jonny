"""Protezione anti-panico: il rischio vero del piano è vendere durante un crollo.

Quando il portafoglio o un ETF scende oltre una soglia dal suo massimo, il bot manda UNA volta un
messaggio che ricorda cosa è già successo in passato e che la regola è non vendere. Le soglie si
riarmano quando il prezzo torna vicino al massimo.
"""
from __future__ import annotations

from .planner import drift

# Cali storici delle serie del backtest 2007-2026 (vedi docs/backtest_pac.md)
HISTORY_NOTES = {
    "WORLD": "Nel 2008-2009 l'azionario mondiale è sceso di circa il 53% e ha recuperato in circa 4 anni.",
    "NDX": "Il Nasdaq 100 è sceso del 46% nel 2008 e di circa l'80% tra il 2000 e il 2002.",
    "NDX2X": "Il Nasdaq 2x è sceso di oltre l'80% nel 2008-2009 e di circa il 60% nel 2022. "
             "Era previsto: per questo pesa al massimo il 10%.",
}


def check(pf, prices: dict[str, float], targets: dict[str, float], guard) -> list[str]:
    msgs = []
    levels = sorted(guard.alert_drawdowns)

    def _alerts(tag: str, current: float, peak: float, note: str, label: str, ref: str = "rispetto al massimo"):
        if peak <= 0:
            return
        dd = 1 - current / peak
        if dd < 0.05:  # tornati vicino al massimo: riarma le soglie
            pf.alerts_sent[:] = [a for a in pf.alerts_sent if not a.startswith(tag + ":")]
            return
        hit = [lv for lv in levels if dd >= lv and f"{tag}:{lv}" not in pf.alerts_sent]
        if hit:
            lv = max(hit)
            for x in hit:
                pf.alerts_sent.append(f"{tag}:{x}")
            parts = [f"⚠️ {label} è sotto del {dd:.0%} {ref}.", note,
                     "Regola del piano: non vendere, continua il PAC. "
                     "I versamenti di questi mesi comprano a prezzi bassi."]
            msgs.append(" ".join(p for p in parts if p))

    # portafoglio: confronto con quanto hai versato (il massimo storico è falsato dai versamenti)
    if pf.contributed > 0:
        _alerts("TOT", pf.value(prices), pf.contributed, "", "Il portafoglio", "rispetto a quanto hai versato")
    for k in pf.positions:
        _alerts(k, prices[k], pf.peak_by_asset.get(k, 0.0), HISTORY_NOTES.get(k, ""), k)

    w = pf.weights(prices)
    if w:
        for k, d in drift(w, targets).items():
            if abs(d) > guard.drift_alert:
                msgs.append(f"ℹ️ {k} pesa {w.get(k, 0):.0%} contro un obiettivo di {targets.get(k, 0):.0%}. "
                            "Il bot sposta i prossimi versamenti per riequilibrare, senza vendere.")
    return msgs
