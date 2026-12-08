import math

from pac.backtest import irr_monthly, run
from pac.config import from_dict
from pac.prices import load_history, parse_yahoo_chart
from pac.run import main, parse_prices


def test_irr():
    # 100 versati, dopo 12 mesi valgono 110: 10% annuo
    assert abs(irr_monthly([-100] + [0] * 11 + [110]) - 0.10) < 1e-6


def test_backtest_matches_buy_and_hold_without_contributions():
    h = load_history()
    cfg = from_dict({"profile": "base", "initial": 100, "monthly": 0, "broker": "paper"})
    r = run(cfg, h, "2006-12-31", "2026-11-30")
    gross = 100 * h.loc["2026-11-30", "WORLD"] / h.loc["2006-12-31", "WORLD"] / 1.001
    assert math.isclose(r["valore"], gross, rel_tol=1e-6)
    assert math.isclose(r["netto"], gross - 0.26 * (gross - 100), rel_tol=1e-6)


def test_yahoo_parser():
    payload = {"chart": {"result": [{"meta": {}, "indicators": {"quote": [{"close": [1.0, 2.5, None]}]}}]}}
    assert parse_yahoo_chart(payload) == 2.5
    payload["chart"]["result"][0]["meta"]["regularMarketPrice"] = 3.0
    assert parse_yahoo_chart(payload) == 3.0


def test_cli_cycle_once_per_month(tmp_path, capsys):
    conf = tmp_path / "c.yaml"
    conf.write_text(f"profile: piu_rischio\nbroker: paper\nstate_path: {tmp_path}/s.json\n")
    args = ["cycle", "--config", str(conf), "--prices", "WORLD=100,NDX=1000", "--date", "2026-12-02"]
    assert main(args) == 0
    assert main(args) == 0
    assert "già eseguito" in capsys.readouterr().out
    assert parse_prices("A=1, B=2.5") == {"A": 1.0, "B": 2.5}
