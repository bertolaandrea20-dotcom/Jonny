"""Comandi del bot.

    python -m pac.run plan   --config config.yaml           # cosa comprare questo mese (non esegue)
    python -m pac.run cycle  --config config.yaml           # ciclo mensile (una volta al mese)
    python -m pac.run check  --config config.yaml           # controllo giornaliero: cali e pesi
    python -m pac.run record --config config.yaml --asset WORLD --amount 40 --price 101.23
    python -m pac.run status --config config.yaml

Prezzi: da Yahoo, oppure a mano con --prices WORLD=101.2,NDX=1100 (utile se Yahoo non risponde).
"""
from __future__ import annotations

import argparse
import datetime as dt
import logging
import sys

from .broker import make_broker
from .config import load_config
from .engine import format_report, monthly_cycle, record_execution
from .guard import check as guard_check
from .planner import pac_amounts, split_contribution
from .portfolio import Portfolio
from .prices import fetch_last_prices
from .notify import Notifier


def parse_prices(text: str) -> dict[str, float]:
    out = {}
    for part in filter(None, (x.strip() for x in text.split(","))):
        k, v = part.split("=")
        out[k.strip()] = float(v)
    return out


def get_prices(cfg, override: str) -> dict[str, float]:
    p = parse_prices(override) if override else {}
    missing = {k: a for k, a in cfg.assets.items() if k not in p}
    if missing:
        p.update(fetch_last_prices(missing))
    return p


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="pac.run")
    ap.add_argument("cmd", choices=["plan", "cycle", "check", "record", "status", "daemon"])
    ap.add_argument("--config", default="config.yaml")
    ap.add_argument("--prices", default="")
    ap.add_argument("--date", default=dt.date.today().isoformat())
    ap.add_argument("--force", action="store_true", help="ripete il ciclo anche se già fatto questo mese")
    ap.add_argument("--asset")
    ap.add_argument("--amount", type=float)
    ap.add_argument("--price", type=float)
    ap.add_argument("--fee", type=float, default=0.0)
    a = ap.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    cfg = load_config(a.config)
    pf = Portfolio.load(cfg.state_path)
    tg = Notifier(cfg.telegram)

    if a.cmd == "record":
        if a.asset not in cfg.targets or not a.amount or not a.price:
            print("Servono --asset (uno dei target), --amount e --price", file=sys.stderr)
            return 2
        qty = record_execution(pf, a.asset, a.amount, a.price, a.fee, a.date)
        pf.peak_by_asset[a.asset] = max(pf.peak_by_asset.get(a.asset, 0.0), a.price)
        pf.save(cfg.state_path)
        print(f"Registrate {qty:.4f} quote di {a.asset} a {a.price:.2f} €. Versati in totale {pf.contributed:.2f} €.")
        return 0

    if a.cmd == "daemon":
        return daemon(a.config)

    prices = get_prices(cfg, a.prices)

    if a.cmd == "plan":
        values = {k: v for k, v in pf.values(prices).items() if k in cfg.targets}
        amount = cfg.initial + cfg.monthly if pf.contributed == 0 else cfg.monthly
        lines = [f"Piano del mese ({cfg.profile}), {amount:.2f} €:"]
        for b in split_contribution(values, cfg.targets, amount, cfg.min_buy):
            x = cfg.assets[b.key]
            lines.append(f"  • {b.amount:.2f} € su {x.name} ({x.isin}) a circa {prices[b.key]:.2f} €")
        lines.append("PAC fisso da impostare nell'app: " + ", ".join(
            f"{k} {v:.2f} €" for k, v in pac_amounts(cfg.targets, cfg.monthly, cfg.min_buy).items()))
        tg.send("\n".join(lines))
        return 0

    if a.cmd == "cycle":
        month = a.date[:7]
        if pf.last_cycle == month and not a.force:
            print(f"Ciclo di {month} già eseguito. Usa --force per ripeterlo.")
            return 0
        if cfg.live:
            logging.warning("MODALITÀ REALE: ordini veri su IBKR, conto %s", cfg.ibkr.account or "predefinito")
        broker = make_broker(cfg)
        rep = monthly_cycle(cfg, pf, prices, a.date, broker)
        if broker.executes:
            pf.last_cycle = month
        pf.save(cfg.state_path)
        tg.send(format_report(cfg, pf, rep, prices))
        return 0

    if a.cmd == "check":
        pf.update_peaks(prices)
        msgs = guard_check(pf, prices, cfg.targets, cfg.guard)
        pf.save(cfg.state_path)
        for m in msgs:
            tg.send(m)
        if not msgs:
            print("Nessun avviso.")
        return 0

    # status
    if not pf.positions:
        print("Portafoglio vuoto. Registra il primo acquisto con `record` o lancia `cycle`.")
        return 0
    w = pf.weights(prices)
    for k, p in pf.positions.items():
        print(f"{k:6s} {p.qty:10.4f} quote · costo medio {p.avg_cost:8.2f} € · prezzo {prices[k]:8.2f} € · "
              f"peso {w[k]:.0%} (obiettivo {cfg.targets.get(k, 0):.0%})")
    print(f"Valore {pf.value(prices):.2f} € · versati {pf.contributed:.2f} € · "
          f"netto se vendi oggi {pf.net_liquidation(prices, cfg.costs.tax_rate):.2f} € · liquidità {pf.cash:.2f} €")
    return 0


def daemon(config: str, hour: int = 18) -> int:
    """Processo sempre acceso (Docker, Render, Raspberry): ogni giorno alle `hour` controlla i cali;
    il giorno `contribution_day` di ogni mese lancia il ciclo (in manuale: manda il piano)."""
    import time
    done = ""
    while True:
        now = dt.datetime.now()
        key = now.date().isoformat()
        if now.hour >= hour and done != key:
            cfg = load_config(config)
            try:
                if now.day == cfg.contribution_day:
                    main(["plan" if cfg.broker == "manual" else "cycle", "--config", config, "--date", key])
                main(["check", "--config", config, "--date", key])
            except Exception as e:  # un errore di rete non deve fermare il processo
                logging.exception("Ciclo fallito: %s", e)
                Notifier(cfg.telegram).send(f"❗ pac-bot: errore nel ciclo del {key}: {e}")
            done = key
        time.sleep(600)


if __name__ == "__main__":
    sys.exit(main())
