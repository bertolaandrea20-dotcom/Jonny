"""Catena di opzioni sintetica: prezzi Black-Scholes con volatilità implicita modellata.

Serve al backtest (le catene storiche reali sono a pagamento) e alla simulazione giornaliera senza
IBKR. Il modello è tarato dove possibile su dati reali (docs/validazione_modello.md):

- SPY: IV ATM = index_atm_ratio x VIX. Su 133 giorni di quotazioni SPY reali (gen-giu 2025) il
  rapporto mediano IV ATM 20-45g / VIX è 0,835.
- Sorriso: IV relativa all'ATM in funzione di k = ln(K/S)/sqrt(T), mediane sulle stesse quotazioni.
- Spread denaro-lettera: in % del prezzo medio, misurato su SPY (ATM ~0,6%).
- Azioni singole: IV = vrp x volatilità realizzata mista. È una STIMA: niente picchi prima delle
  trimestrali, quindi i risultati sulle azioni sono meno affidabili di quelli su SPY.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

from .data.market import asof_pos
from .pricing import Greeks, bs_greeks, strike_for_delta

# Sorriso di SPY: k = ln(K/S)/sqrt(T) -> IV / IV_ATM - 1 (mediane per fascia, quotazioni 2025).
SMILE_K = np.array([-1.25, -0.75, -0.35, -0.10, 0.0, 0.10, 0.35, 0.65])
SMILE_V = np.array([1.94, 1.14, 0.495, 0.124, 0.0, -0.125, -0.168, 0.217])

# Tasso a 3 mesi USA, media annua APPROSSIMATA (%). Conta poco su opzioni a 30-60 giorni.
RATES = {2006: 4.7, 2007: 4.4, 2008: 1.4, 2009: 0.15, 2010: 0.14, 2011: 0.05, 2012: 0.09, 2013: 0.06,
         2014: 0.03, 2015: 0.05, 2016: 0.32, 2017: 0.93, 2018: 1.94, 2019: 2.06, 2020: 0.37,
         2021: 0.05, 2022: 2.02, 2023: 5.07, 2024: 4.97, 2025: 4.2, 2026: 3.8}


def risk_free(t, override: float | None = None) -> float:
    if override is not None:
        return override
    y = pd.Timestamp(t).year
    return RATES.get(y, RATES[max(RATES)] if y > max(RATES) else RATES[min(RATES)]) / 100.0


def smile(k: float, scale: float = 1.0) -> float:
    return 1.0 + scale * float(np.interp(k, SMILE_K, SMILE_V))


def monthly_expiries(start, months: int = 4) -> list[date]:
    """Terzi venerdì dei prossimi mesi (scadenze mensili standard, esistono da decenni)."""
    d0 = pd.Timestamp(start)
    out = []
    for m in range(months + 1):
        first = (d0 + pd.DateOffset(months=m)).replace(day=1)
        fri = first + pd.Timedelta(days=(4 - first.weekday()) % 7) + pd.Timedelta(days=14)
        if fri > d0:
            out.append(fri.date())
    return out


def strike_step(S: float, is_index: bool) -> float:
    if is_index:
        return 1.0
    return 1.0 if S < 50 else 2.5 if S < 200 else 5.0


def round_strike(K: float, step: float) -> float:
    return round(round(K / step) * step, 4)


@dataclass(frozen=True)
class Quote:
    bid: float
    ask: float
    mid: float
    iv: float
    greeks: Greeks


class SyntheticChain:
    def __init__(self, market, cfg):
        self.m, self.cfg = market, cfg
        self.v, self.c = cfg.volmodel, cfg.costs
        self._rv: dict[str, pd.DataFrame] = {}
        self._iv: dict[str, pd.Series] = {}

    # ------------------------------------------------------------ volatilità
    def is_index(self, sym: str) -> bool:
        return sym in self.cfg.universe.index_vol

    def _rv_table(self, sym: str) -> pd.DataFrame:
        if sym not in self._rv:
            c = self.m.prices[sym]["close"]
            r = np.log(c).diff()
            v = self.v
            self._rv[sym] = pd.DataFrame({
                "short": r.rolling(v.stock_rv_short, min_periods=max(10, v.stock_rv_short // 2)).std() * math.sqrt(252),
                "long": r.rolling(v.stock_rv_long, min_periods=60).std() * math.sqrt(252),
            })
        return self._rv[sym]

    def iv_series(self, sym: str) -> pd.Series:
        """IV ATM a 30 giorni per ogni giorno (ogni valore usa solo dati fino a quel giorno)."""
        if sym not in self._iv:
            if self.is_index(sym):
                s = self.m.vol_index[self.cfg.universe.index_vol[sym]] * self.v.index_atm_ratio / 100.0
            else:
                tab = self._rv_table(sym)
                short = tab["short"].fillna(tab["long"])
                long_ = tab["long"].fillna(short)
                s = self.v.stock_vrp * (self.v.stock_rv_mix * short + (1 - self.v.stock_rv_mix) * long_)
            self._iv[sym] = s.dropna().clip(lower=self.v.iv_floor)
        return self._iv[sym]

    def atm_iv(self, sym: str, t) -> float | None:
        """IV ATM a 30 giorni nota alla chiusura di t."""
        s = self.iv_series(sym)
        i = asof_pos(s.index, t)
        return None if i < 0 else float(s.iat[i])

    def iv(self, sym: str, t, S: float, K: float, T: float) -> float | None:
        atm = self.atm_iv(sym, t)
        if atm is None:
            return None
        atm *= 1.0 + self.v.term_slope * (T - 30 / 365)
        scale = self.v.skew_scale_index if self.is_index(sym) else self.v.skew_scale_stock
        k = math.log(K / S) / math.sqrt(max(T, 1 / 365))
        return max(self.v.iv_floor, atm * smile(k, scale))

    # ------------------------------------------------------------ quotazioni
    def half_spread(self, sym: str, mid: float, delta: float) -> float:
        base = self.c.spread_atm_index if self.is_index(sym) else self.c.spread_atm_stock
        # Spread relativo più largo lontano dall'ATM: interpolazione tra delta 0,5 (x1) e 0,25 (x mult).
        ad = min(max(abs(delta), 0.05), 0.95)
        dist = abs(ad - 0.5) / 0.25
        rel = base * (1 + (self.c.spread_otm_mult - 1) * min(dist, 2.0))
        return max(self.c.min_spread, rel * mid) / 2.0

    def quote(self, sym: str, t, expiry, K: float, cp: str, spot: float | None = None,
              iv_date=None) -> Quote | None:
        """Quotazione al tempo t. spot: prezzo del sottostante (default close di t);
        iv_date: giorno da cui leggere la volatilità (default t)."""
        t = pd.Timestamp(t)
        S = float(spot) if spot is not None else self.m.close_at(sym, t)
        T = (pd.Timestamp(expiry) + pd.Timedelta(hours=16) - (t + pd.Timedelta(hours=16))).days / 365.0
        r = risk_free(t, self.c.rate)
        if T <= 0:
            intrinsic = max(0.0, S - K) if cp == "C" else max(0.0, K - S)
            g = Greeks(intrinsic, 0.0, 0.0, 0.0, 0.0)
            return Quote(intrinsic, intrinsic, intrinsic, 0.0, g)
        sigma = self.iv(sym, iv_date if iv_date is not None else t, S, K, T)
        if sigma is None:
            return None
        g = bs_greeks(S, K, T, sigma, cp, r)
        mid = max(g.price, 0.01)
        h = self.half_spread(sym, mid, g.delta)
        return Quote(max(0.0, mid - h), mid + h, mid, sigma, g)

    def pick_expiry(self, t, dte_target: int, dte_min: int, sym: str | None = None) -> date | None:
        t = pd.Timestamp(t)
        cands = [e for e in monthly_expiries(t, 4) if (pd.Timestamp(e) - t).days >= dte_min]
        if not cands:
            return None
        return min(cands, key=lambda e: abs((pd.Timestamp(e) - t).days - dte_target))

    def strike_for(self, sym: str, t, expiry, cp: str, delta: float) -> float | None:
        t = pd.Timestamp(t)
        S = self.m.close_at(sym, t)
        T = (pd.Timestamp(expiry) - t).days / 365.0
        atm = self.iv(sym, t, S, S, T)
        if atm is None:
            return None
        r = risk_free(t, self.c.rate)
        K = strike_for_delta(S, T, atm, cp, delta, r)
        # Un passo di correzione con la IV del sorriso a quello strike.
        sig = self.iv(sym, t, S, K, T)
        K = strike_for_delta(S, T, sig, cp, delta, r)
        return round_strike(K, strike_step(S, self.is_index(sym)))
