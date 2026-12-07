import pandas as pd
import pytest

from opt.agents.decision import DecisionAgent
from opt.agents.fundamentals import fundamental_score, quarterly_series
from opt.agents.sentiment import SentimentAgent
from opt.agents.technical import TechnicalAgent, technical_features, technical_table
from opt.agents.volatility import VolatilityAgent
from opt.engine import Context
from opt.llm.tradingagents import parse_decision
from opt.reports import AgentReport, ReportStore
from opt.volmodel import SyntheticChain


def ctx(cfg, market):
    return Context(cfg, market, SyntheticChain(market, cfg))


def test_technical_no_lookahead(cfg, market):
    """Il report del giorno t non cambia se si alterano i prezzi successivi a t."""
    c = ctx(cfg, market)
    t = market.prices["SPY"].index[400]
    r1 = TechnicalAgent().report("SPY", t, c)
    market.prices["SPY"].loc[market.prices["SPY"].index > t, "close"] *= 3
    r2 = TechnicalAgent().report("SPY", t, ctx(cfg, market))
    assert r1.score == pytest.approx(r2.score) and r1.features == pytest.approx(r2.features)


def test_technical_table_equals_recompute(market):
    close = market.prices["SPY"]["close"]
    t = close.index[500]
    assert technical_table(close).loc[t, "mom6m"] == pytest.approx(technical_features(close.loc[:t])["mom6m"])


def test_volatility_agent_and_sentiment(cfg, market):
    c = ctx(cfg, market)
    t = market.prices["SPY"].index[-1]
    v = VolatilityAgent().report("SPY", t, c)
    assert -1 <= v.score <= 1 and 0 <= v.features["iv_rank"] <= 1
    s = SentimentAgent(cfg).report("AAA", t, c)
    assert s is not None and -1 <= s.score <= 1


def rep(agent, score, conf=0.8):
    return AgentReport(agent, "SPY", "2022-06-01", score, conf)


def test_decision_requires_agreement_and_respects_veto(cfg, market):
    d, ch = DecisionAgent(cfg), SyntheticChain(market, cfg)
    t = market.prices["SPY"].index[-30]
    i, why, _ = d.decide("SPY", t, {"technical": rep("technical", 0.8), "sentiment": rep("sentiment", -0.05),
                                    "fundamentals": rep("fundamentals", 0.6)}, ch)
    assert i is not None and i.direction == 1
    i, why, _ = d.decide("SPY", t, {"technical": rep("technical", 0.9), "fundamentals": rep("fundamentals", -0.7)}, ch)
    assert i is None
    i, why, _ = d.decide("SPY", t, {"technical": rep("technical", 0.2)}, ch)
    assert i is None and "sotto soglia" in why


def test_decision_structure_follows_volatility(cfg, market):
    d, ch = DecisionAgent(cfg), SyntheticChain(market, cfg)
    t = market.prices["SPY"].index[-30]
    base = {"technical": rep("technical", -0.9), "sentiment": rep("sentiment", -0.5)}
    cheap = d.decide("SPY", t, {**base, "volatility": rep("volatility", 0.5, 1)}, ch)[0]
    dear = d.decide("SPY", t, {**base, "volatility": rep("volatility", -0.5, 1)}, ch)[0]
    assert cheap.structure == "long_put" and len(cheap.legs) == 1
    assert dear.structure == "bear_put_spread" and dear.legs[0].strike > dear.legs[1].strike


def test_store_respects_as_of():
    s = ReportStore()
    s.add(AgentReport("technical", "SPY", "2022-01-03", 0.5, 1))
    s.add(AgentReport("technical", "SPY", "2022-01-05", -0.5, 1))
    assert s.latest("SPY", "technical", "2022-01-04").score == 0.5
    assert s.latest("SPY", "technical", "2022-01-02") is None


def _fact(start, end, val, filed):
    return {"start": start, "end": end, "val": val, "filed": filed}


def test_fundamentals_point_in_time():
    q = []
    for y in (2020, 2021):
        for qs, qe, f in (("01-01", "03-31", "05-01"), ("04-01", "06-30", "08-01"), ("07-01", "09-30", "11-01")):
            q.append(_fact(f"{y}-{qs}", f"{y}-{qe}", 100 * (1 + (y - 2020) * 0.2), f"{y}-{f}"))
        q.append(_fact(f"{y}-01-01", f"{y}-12-31", 400 * (1 + (y - 2020) * 0.2), f"{y + 1}-02-15"))
    s = quarterly_series(q, "2022-03-01")
    assert len(s) == 8 and s.iloc[3] == pytest.approx(100)          # Q4 = annuale - 3 trimestri
    assert len(quarterly_series(q, "2021-12-01")) == 7               # il 10-K non è ancora depositato
    facts = {"facts": {"us-gaap": {"Revenues": {"units": {"USD": q}}}}}
    score, feats, _ = fundamental_score(facts, "2022-03-01")
    assert feats["rev_growth"] == pytest.approx(0.2) and score > 0
    assert fundamental_score(facts, "2021-12-01") is None


def test_parse_decision():
    assert parse_decision("... FINAL TRANSACTION PROPOSAL: **BUY**") == "bullish"
    assert parse_decision("Rating: Underweight") == "bearish"
    with pytest.raises(ValueError):
        parse_decision("boh")
