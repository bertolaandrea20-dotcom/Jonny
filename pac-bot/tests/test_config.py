import pytest

from pac.config import PROFILES, from_dict


def test_profiles_sum_to_one():
    for name in PROFILES:
        cfg = from_dict({"profile": name})
        assert abs(sum(cfg.targets.values()) - 1) < 1e-9
        assert set(cfg.assets) == set(cfg.targets)


def test_defaults_are_safe():
    cfg = from_dict({})
    assert cfg.broker == "manual" and cfg.mode == "paper" and not cfg.rebalance.sell and not cfg.live


def test_rejects_too_much_leverage():
    with pytest.raises(ValueError, match="leva"):
        from_dict({"targets": {"WORLD": 0.6, "NDX2X": 0.4}})


def test_rejects_bad_weights():
    with pytest.raises(ValueError):
        from_dict({"targets": {"WORLD": 0.5, "NDX": 0.4}})
    with pytest.raises(ValueError):
        from_dict({"targets": {"WORLD": 1.2, "NDX": -0.2}})


def test_live_needs_double_confirmation(monkeypatch):
    monkeypatch.delenv("CONFIRM_LIVE", raising=False)
    with pytest.raises(ValueError, match="CONFIRM_LIVE"):
        from_dict({"broker": "ibkr", "mode": "live", "ibkr": {"port": 4001}})
    monkeypatch.setenv("CONFIRM_LIVE", "yes")
    with pytest.raises(ValueError, match="porta"):
        from_dict({"broker": "ibkr", "mode": "live"})
    assert from_dict({"broker": "ibkr", "mode": "live", "ibkr": {"port": 4001}}).live
    with pytest.raises(ValueError):
        from_dict({"broker": "paper", "mode": "live"})


def test_asset_override():
    cfg = from_dict({"assets": {"WORLD": {"isin": "IE00BK5BQT80", "yahoo": "VWCE.DE"}}})
    assert cfg.assets["WORLD"].isin == "IE00BK5BQT80"
    assert cfg.assets["WORLD"].name.startswith("iShares")  # gli altri campi restano
