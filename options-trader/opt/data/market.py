"""Dati di mercato: prezzi giornalieri OHLCV per sottostante e indici di volatilità (VIX).

Fonti (``data.source``):
- ``sp500data``: archivio storico https://github.com/Johnbrick123/sp500-data (Parquet, ~235 MB,
  scaricato una volta in ``cache_dir``), prezzi aggiustati per split e dividendi.
- ``yahoo``: API chart di Yahoo (stessa di evo-trader), per il bot giornaliero.
- ``csv``: ``<csv_dir>/<SIMBOLO>.csv`` con colonne date,open,high,low,close,volume.

VIX da https://github.com/datasets/finance-vix (oppure Yahoo ^VIX con source yahoo).
Ogni serie è indicizzata per data (Timestamp senza fuso) e ordinata.
"""
from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pandas as pd
import requests

log = logging.getLogger(__name__)

SP500_URL = "https://github.com/Johnbrick123/sp500-data/releases/download/data/prices.parquet"
VIX_URL = "https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv"
YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart"
HEADERS = {"User-Agent": "Mozilla/5.0"}
COLS = ["open", "high", "low", "close", "volume"]


def asof_pos(index: pd.Index, t) -> int:
    """Posizione dell'ultima data <= t, -1 se non c'è."""
    return int(index.searchsorted(pd.Timestamp(t), side="right")) - 1


def row_asof(table: pd.DataFrame, t) -> pd.Series | None:
    """Riga della tabella nota alla chiusura di t (ultima data <= t)."""
    i = asof_pos(table.index, t)
    return None if i < 0 else table.iloc[i]


class Market:
    def __init__(self, prices: dict[str, pd.DataFrame], vol_index: dict[str, pd.Series] | None = None):
        self.prices = prices
        self.vol_index = vol_index or {}

    def calendar(self) -> pd.DatetimeIndex:
        idx = None
        for df in self.prices.values():
            idx = df.index if idx is None else idx.union(df.index)
        return pd.DatetimeIndex(idx if idx is not None else [])

    def close_at(self, sym: str, t) -> float:
        c = self.prices[sym]["close"]
        i = asof_pos(c.index, t)
        if i < 0:
            raise KeyError(f"nessun prezzo per {sym} al {t}")
        return float(c.iat[i])


# ------------------------------------------------------------------ download
def _download(url: str, path: Path) -> Path:
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        log.info("scarico %s", url)
        with requests.get(url, stream=True, timeout=120) as r:
            r.raise_for_status()
            tmp = path.with_suffix(path.suffix + ".part")
            with open(tmp, "wb") as f:
                for chunk in r.iter_content(1 << 20):
                    f.write(chunk)
            tmp.rename(path)
    return path


def _refresh_if_old(path: Path, max_age_h: float) -> None:
    if path.exists() and (pd.Timestamp.now().timestamp() - path.stat().st_mtime) > max_age_h * 3600:
        path.unlink()


def load_sp500data(symbols: list[str], cache_dir: str, max_age_h: float = 20) -> dict[str, pd.DataFrame]:
    path = Path(cache_dir) / "sp500data_prices.parquet"
    _refresh_if_old(path, max_age_h)
    _download(SP500_URL, path)
    raw = pd.read_parquet(path, filters=[("ticker", "in", list(symbols))])
    out = {}
    for sym, g in raw.groupby("ticker"):
        g = g.sort_values("date").drop_duplicates("date", keep="last")
        k = (g["adj_close"] / g["close"]).replace([np.inf, -np.inf], np.nan).fillna(1.0)
        df = pd.DataFrame({c: g[c] * k for c in ["open", "high", "low", "close"]})
        df["volume"] = g["volume"].fillna(0.0)
        df["open"] = df["open"].fillna(df["close"])
        df["high"] = df["high"].fillna(df[["open", "close"]].max(axis=1))
        df["low"] = df["low"].fillna(df[["open", "close"]].min(axis=1))
        df.index = pd.DatetimeIndex(pd.to_datetime(g["date"]).dt.tz_localize(None).dt.normalize(), name="date")
        out[str(sym)] = df.dropna(subset=["close"])
    missing = set(symbols) - set(out)
    if missing:
        log.warning("sp500-data: simboli non trovati %s", sorted(missing))
    return out


def fetch_yahoo(symbol: str, start="2005-01-01") -> pd.DataFrame:
    params = {"period1": int(pd.Timestamp(start).timestamp()), "period2": int(pd.Timestamp.now().timestamp()),
              "interval": "1d", "includePrePost": "false", "events": "div,split"}
    r = requests.get(f"{YAHOO}/{symbol}", params=params, headers=HEADERS, timeout=30)
    r.raise_for_status()
    res = r.json()["chart"]["result"][0]
    q = res["indicators"]["quote"][0]
    adj = res["indicators"].get("adjclose", [{}])[0].get("adjclose")
    ts = pd.to_datetime(res["timestamp"], unit="s", utc=True)
    tz = res.get("meta", {}).get("exchangeTimezoneName", "America/New_York")
    df = pd.DataFrame({c: q.get(c) for c in COLS}, index=pd.DatetimeIndex(ts.tz_convert(tz).tz_localize(None).normalize()))
    if adj is not None:
        k = pd.Series(adj, index=df.index) / df["close"]
        for c in ["open", "high", "low", "close"]:
            df[c] = df[c] * k
    df["volume"] = df["volume"].fillna(0.0)
    df = df.dropna(subset=["open", "high", "low", "close"])
    # Niente candela del giorno in corso: il bot decide sulla chiusura.
    now_ny = pd.Timestamp.now(tz="America/New_York")
    if now_ny.hour < 16 or (now_ny.hour == 16 and now_ny.minute < 15):
        df = df[df.index < now_ny.tz_localize(None).normalize()]
    return df[~df.index.duplicated(keep="last")].sort_index()


def load_csv_dir(symbols: list[str], csv_dir: str) -> dict[str, pd.DataFrame]:
    out = {}
    for s in symbols:
        df = pd.read_csv(Path(csv_dir) / f"{s}.csv", parse_dates=["date"]).set_index("date").sort_index()
        df.columns = [c.lower() for c in df.columns]
        if "volume" not in df:
            df["volume"] = 0.0
        out[s] = df[COLS]
    return out


def load_vix(cache_dir: str, source: str, max_age_h: float = 20) -> pd.Series:
    if source == "yahoo":
        try:
            return fetch_yahoo("^VIX")["close"].rename("VIX")
        except Exception as e:  # noqa: BLE001
            log.warning("VIX da Yahoo non disponibile (%s), uso datasets/finance-vix", e)
    path = Path(cache_dir) / "vix-daily.csv"
    _refresh_if_old(path, max_age_h)
    _download(VIX_URL, path)
    v = pd.read_csv(path, parse_dates=["DATE"]).set_index("DATE")["CLOSE"]
    v.index.name = "date"
    return v.sort_index().rename("VIX")


def load_market(cfg) -> Market:
    syms = list(cfg.universe.symbols)
    src, cache = cfg.data.source, cfg.data.cache_dir
    if src == "sp500data":
        prices = load_sp500data(syms, cache)
    elif src == "yahoo":
        prices = {}
        for s in syms:
            try:
                prices[s] = fetch_yahoo(s)
            except Exception as e:  # noqa: BLE001
                log.warning("Yahoo non disponibile per %s (%s): uso sp500-data", s, e)
        rest = [s for s in syms if s not in prices]
        if rest:
            prices.update(load_sp500data(rest, cache))
    elif src == "csv":
        prices = load_csv_dir(syms, cfg.data.csv_dir)
    else:
        raise ValueError(f"data.source sconosciuta: {src}")
    vol = {}
    for name in sorted(set(cfg.universe.index_vol.values())):
        if name == "VIX":
            vol["VIX"] = load_vix(cache, src)
        else:
            vol[name] = fetch_yahoo("^" + name)["close"]
    return Market(prices, vol)
