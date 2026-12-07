import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from opt.config import from_dict  # noqa: E402
from opt.data.market import Market  # noqa: E402


def make_market(n=700, seed=1, drift=0.0004, symbols=("SPY", "AAA")):
    rng = np.random.default_rng(seed)
    idx = pd.bdate_range("2020-01-01", periods=n)
    prices = {}
    for k, s in enumerate(symbols):
        r = rng.normal(drift, 0.012 + 0.004 * k, n)
        c = 100 * (1 + k) * np.exp(np.cumsum(r))
        o = c * np.exp(rng.normal(0, 0.003, n))
        prices[s] = pd.DataFrame({"open": o, "high": np.maximum(o, c) * 1.004, "low": np.minimum(o, c) * 0.996,
                                  "close": c, "volume": rng.integers(1e6, 2e6, n).astype(float)}, index=idx)
    vix = pd.Series(18 + 4 * np.sin(np.arange(n) / 40) + rng.normal(0, 1, n), index=idx).clip(lower=10)
    return Market(prices, {"VIX": vix})


@pytest.fixture
def market():
    return make_market()


@pytest.fixture
def cfg(tmp_path):
    return from_dict({"universe": {"symbols": ["SPY", "AAA"]}, "risk": {"capital": 100000},
                      "agents": {"llm_cache_dir": str(tmp_path / "llm"), "stocktwits": False},
                      "state_dir": str(tmp_path / "state")})
