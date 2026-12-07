"""Black-Scholes: prezzo, greche, volatilità implicita. Nessuna dipendenza oltre la libreria standard.

Convenzioni: T in anni, r e q annui continui, sigma annua. cp = "C" (call) o "P" (put).
"""
from __future__ import annotations

import math
from dataclasses import dataclass

SQRT2 = math.sqrt(2.0)
SQRT2PI = math.sqrt(2.0 * math.pi)


def norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + math.erf(x / SQRT2))


def norm_pdf(x: float) -> float:
    return math.exp(-0.5 * x * x) / SQRT2PI


@dataclass(frozen=True)
class Greeks:
    price: float
    delta: float
    gamma: float
    vega: float      # per 1 punto di volatilità (0.01)
    theta: float     # per giorno di calendario


def _d1d2(S: float, K: float, T: float, r: float, q: float, sigma: float) -> tuple[float, float]:
    v = sigma * math.sqrt(T)
    d1 = (math.log(S / K) + (r - q + 0.5 * sigma * sigma) * T) / v
    return d1, d1 - v


def bs_price(S: float, K: float, T: float, sigma: float, cp: str, r: float = 0.0, q: float = 0.0) -> float:
    if T <= 0 or sigma <= 0:
        return max(0.0, S - K) if cp == "C" else max(0.0, K - S)
    d1, d2 = _d1d2(S, K, T, r, q, sigma)
    if cp == "C":
        return S * math.exp(-q * T) * norm_cdf(d1) - K * math.exp(-r * T) * norm_cdf(d2)
    return K * math.exp(-r * T) * norm_cdf(-d2) - S * math.exp(-q * T) * norm_cdf(-d1)


def bs_greeks(S: float, K: float, T: float, sigma: float, cp: str, r: float = 0.0, q: float = 0.0) -> Greeks:
    price = bs_price(S, K, T, sigma, cp, r, q)
    if T <= 0 or sigma <= 0:
        itm = (S > K) if cp == "C" else (S < K)
        return Greeks(price, (1.0 if cp == "C" else -1.0) if itm else 0.0, 0.0, 0.0, 0.0)
    d1, d2 = _d1d2(S, K, T, r, q, sigma)
    eq, er = math.exp(-q * T), math.exp(-r * T)
    pdf = norm_pdf(d1)
    delta = eq * norm_cdf(d1) if cp == "C" else -eq * norm_cdf(-d1)
    gamma = eq * pdf / (S * sigma * math.sqrt(T))
    vega = S * eq * pdf * math.sqrt(T) / 100.0
    common = -S * eq * pdf * sigma / (2 * math.sqrt(T))
    if cp == "C":
        theta = common - r * K * er * norm_cdf(d2) + q * S * eq * norm_cdf(d1)
    else:
        theta = common + r * K * er * norm_cdf(-d2) - q * S * eq * norm_cdf(-d1)
    return Greeks(price, delta, gamma, vega, theta / 365.0)


def implied_vol(price: float, S: float, K: float, T: float, cp: str, r: float = 0.0, q: float = 0.0,
                lo: float = 1e-4, hi: float = 5.0, tol: float = 1e-7) -> float | None:
    """Volatilità implicita per bisezione (robusta). None se il prezzo è fuori dai limiti."""
    if T <= 0 or price <= 0:
        return None
    if price < bs_price(S, K, T, lo, cp, r, q) - tol or price > bs_price(S, K, T, hi, cp, r, q) + tol:
        return None
    for _ in range(200):
        mid = 0.5 * (lo + hi)
        if bs_price(S, K, T, mid, cp, r, q) > price:
            hi = mid
        else:
            lo = mid
        if hi - lo < tol:
            break
    return 0.5 * (lo + hi)


def strike_for_delta(S: float, T: float, sigma: float, cp: str, target: float,
                     r: float = 0.0, q: float = 0.0) -> float:
    """Strike teorico con |delta| = target (0 < target < 1), forma chiusa."""
    target = min(max(abs(target), 1e-4), 1 - 1e-4)
    # Per la call delta = e^{-qT} N(d1); per la put |delta| = e^{-qT} N(-d1).
    x = target / math.exp(-q * T)
    x = min(max(x, 1e-6), 1 - 1e-6)
    d1 = _inv_norm(x) if cp == "C" else -_inv_norm(x)
    return S * math.exp(-(d1 * sigma * math.sqrt(T)) + (r - q + 0.5 * sigma * sigma) * T)


def _inv_norm(p: float) -> float:
    """Inversa della normale standard (Acklam), errore < 1e-8 dopo un passo di Newton."""
    a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
         1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00]
    b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
         6.680131188771972e+01, -1.328068155288572e+01]
    c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
         -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00]
    d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00]
    pl = 0.02425
    if p < pl:
        u = math.sqrt(-2 * math.log(p))
        x = (((((c[0] * u + c[1]) * u + c[2]) * u + c[3]) * u + c[4]) * u + c[5]) / \
            ((((d[0] * u + d[1]) * u + d[2]) * u + d[3]) * u + 1)
    elif p > 1 - pl:
        u = math.sqrt(-2 * math.log(1 - p))
        x = -(((((c[0] * u + c[1]) * u + c[2]) * u + c[3]) * u + c[4]) * u + c[5]) / \
            ((((d[0] * u + d[1]) * u + d[2]) * u + d[3]) * u + 1)
    else:
        u = p - 0.5
        t = u * u
        x = (((((a[0] * t + a[1]) * t + a[2]) * t + a[3]) * t + a[4]) * t + a[5]) * u / \
            (((((b[0] * t + b[1]) * t + b[2]) * t + b[3]) * t + b[4]) * t + 1)
    e = norm_cdf(x) - p
    return x - e * SQRT2PI * math.exp(0.5 * x * x)
