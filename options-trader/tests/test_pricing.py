import math

import pytest

from opt.pricing import bs_greeks, bs_price, implied_vol, strike_for_delta


def test_put_call_parity():
    S, K, T, r, v = 100, 95, 0.25, 0.03, 0.25
    c, p = bs_price(S, K, T, v, "C", r), bs_price(S, K, T, v, "P", r)
    assert c - p == pytest.approx(S - K * math.exp(-r * T), abs=1e-9)


def test_implied_vol_roundtrip():
    for cp in "CP":
        px = bs_price(420, 400, 45 / 365, 0.22, cp, 0.04)
        assert implied_vol(px, 420, 400, 45 / 365, cp, 0.04) == pytest.approx(0.22, abs=1e-5)


def test_strike_for_delta_gives_that_delta():
    for cp, d in (("C", 0.5), ("C", 0.25), ("P", 0.3)):
        K = strike_for_delta(500, 40 / 365, 0.2, cp, d, 0.02)
        assert abs(bs_greeks(500, K, 40 / 365, 0.2, cp, 0.02).delta) == pytest.approx(d, abs=1e-4)


def test_expired_option_is_intrinsic():
    assert bs_price(110, 100, 0, 0.3, "C") == 10
    assert bs_greeks(90, 100, 0, 0.3, "P").delta == -1.0
