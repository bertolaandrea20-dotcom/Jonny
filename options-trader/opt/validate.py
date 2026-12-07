"""Controllo del modello di prezzo contro quotazioni SPY reali.

Dati: github.com/AlessandroRadice/SP500-hedging-analysis (cartella data/: quotazioni denaro/lettera
di SPY gen-giu 2025, SPY giornaliero, indici Cboe). Si confronta il prezzo medio del modello
(VIX del giorno + sorriso + Black-Scholes) con il prezzo medio reale, sulle opzioni che il sistema
userebbe davvero: 20-70 giorni alla scadenza, |delta| tra 0,2 e 0,65.

  git clone --depth 1 https://github.com/AlessandroRadice/SP500-hedging-analysis /tmp/spyq
  python -m opt.validate --data /tmp/spyq/data
"""
from __future__ import annotations

import argparse
import math

import numpy as np
import pandas as pd

from .config import from_dict
from .pricing import bs_greeks
from .volmodel import risk_free, smile


def validate(data_dir: str, cfg=None) -> pd.DataFrame:
    cfg = cfg or from_dict({})
    q = pd.read_csv(f"{data_dir}/spy_options_raw.csv", parse_dates=["date", "expiration"])
    spot = pd.read_csv(f"{data_dir}/spy_ohlcv.csv", parse_dates=["date"]).set_index("date")["close"]
    vix = pd.read_csv(f"{data_dir}/cboe_indices.csv", parse_dates=["date"]).set_index("date")["VIX"]
    q = q[(q.bid > 0) & (q.ask > q.bid)].copy()
    q["S"], q["vix"] = q.date.map(spot), q.date.map(vix)
    q = q.dropna(subset=["S", "vix"])
    q["dte"] = (q.expiration - q.date).dt.days
    q = q[(q.dte >= 20) & (q.dte <= 70) & (q.delta.abs() >= 0.2) & (q.delta.abs() <= 0.65)]
    rows = []
    for r in q.itertuples():
        T = r.dte / 365
        atm = cfg.volmodel.index_atm_ratio * r.vix / 100
        k = math.log(r.strike / r.S) / math.sqrt(T)
        sig = atm * smile(k, cfg.volmodel.skew_scale_index)
        g = bs_greeks(r.S, r.strike, T, sig, r.cp, risk_free(r.date))
        mid = (r.bid + r.ask) / 2
        rows.append({"date": r.date, "cp": r.cp, "dte": r.dte, "delta": r.delta, "real_mid": mid,
                     "model_mid": g.price, "err_pct": (g.price / mid - 1) * 100,
                     "real_spread_pct": (r.ask - r.bid) / mid * 100})
    return pd.DataFrame(rows)


def summary(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["tipo"] = np.where(df.cp == "C", "call", "put")
    df["delta"] = pd.cut(df.delta.abs(), [0.2, 0.35, 0.5, 0.65])
    g = df.groupby(["tipo", "delta"], observed=True)
    return pd.DataFrame({"quotazioni": g.size(), "errore_mediano_pct": g.err_pct.median().round(1),
                         "errore_assoluto_mediano_pct": g.err_pct.apply(lambda x: x.abs().median()).round(1),
                         "spread_reale_mediano_pct": g.real_spread_pct.median().round(2)})


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    df = validate(ap.parse_args().data)
    print(summary(df).to_string())
    print(f"\nTotale {len(df)} quotazioni: errore mediano {df.err_pct.median():+.1f}%, "
          f"errore assoluto mediano {df.err_pct.abs().median():.1f}%")


if __name__ == "__main__":
    main()
