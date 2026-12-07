import pytest

from opt.config import from_dict


def test_defaults_are_paper():
    c = from_dict({})
    assert c.mode == "paper" and c.broker == "paper"


def test_live_needs_double_confirmation(monkeypatch):
    monkeypatch.delenv("CONFIRM_LIVE", raising=False)
    with pytest.raises(RuntimeError, match="CONFIRM_LIVE"):
        from_dict({"mode": "live", "broker": "ibkr", "ibkr": {"port": 4001}})
    monkeypatch.setenv("CONFIRM_LIVE", "yes")
    assert from_dict({"mode": "live", "broker": "ibkr", "ibkr": {"port": 4001}}).mode == "live"


def test_port_mismatch_refused(monkeypatch):
    with pytest.raises(RuntimeError, match="REALE"):
        from_dict({"broker": "ibkr", "ibkr": {"port": 4001}})
    monkeypatch.setenv("CONFIRM_LIVE", "yes")
    with pytest.raises(RuntimeError, match="DEMO"):
        from_dict({"mode": "live", "broker": "ibkr", "ibkr": {"port": 4002}})


def test_unknown_keys_and_secrets_ignored():
    with pytest.raises(ValueError):
        from_dict({"risk": {"nope": 1}})
    assert from_dict({"secrets": {"confirm_live": True}}).secrets.confirm_live is False


def test_inconsistent_risk_refused():
    with pytest.raises(ValueError):
        from_dict({"risk": {"risk_per_trade": 0.3, "max_open_risk": 0.1}})
