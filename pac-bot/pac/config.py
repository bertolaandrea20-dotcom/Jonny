"""Configurazione: profili, ETF, versamenti, costi, broker. Valida tutto all'avvio.

Regole di sicurezza:
- `broker: ibkr` con `mode: live` richiede anche la variabile d'ambiente CONFIRM_LIVE=yes.
- `rebalance.sell` è falso di default: il bot ribilancia solo con i nuovi versamenti. Se lo attivi,
  una volta l'anno vende la parte in eccesso oltre la banda (pagando il 26% sul guadagno).
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field

import yaml

# Profili del documento (sezione "Versione aggressiva")
PROFILES: dict[str, dict[str, float]] = {
    "base": {"WORLD": 1.0},
    "piu_rischio": {"WORLD": 0.8, "NDX": 0.2},
    "rischio_alto": {"WORLD": 0.7, "NDX": 0.2, "NDX2X": 0.1},
}

# ETF suggeriti. `history` = colonna di data/history_eur.csv usata nel backtest.
# `yahoo` = simbolo in euro per i prezzi giornalieri. Verifica ISIN e TER nel KID prima di comprare.
DEFAULT_ASSETS: dict[str, dict] = {
    "WORLD": {"name": "iShares Core MSCI World UCITS ETF (Acc)", "isin": "IE00B4L5Y983",
              "yahoo": "EUNL.DE", "ibkr_symbol": "EUNL", "ibkr_exchange": "IBIS", "leverage": 1, "history": "WORLD"},
    "NDX": {"name": "iShares Nasdaq 100 UCITS ETF (Acc)", "isin": "IE00B53SZB19",
            "yahoo": "SXRV.DE", "ibkr_symbol": "SXRV", "ibkr_exchange": "IBIS", "leverage": 1, "history": "NDX"},
    "NDX2X": {"name": "Amundi Nasdaq-100 Daily (2x) Leveraged UCITS ETF", "isin": "FR0010342592",
              "yahoo": "LQQ.PA", "ibkr_symbol": "LQQ", "ibkr_exchange": "SBF", "leverage": 2, "history": "NDX2X"},
}


@dataclass
class Asset:
    key: str
    name: str
    isin: str
    yahoo: str = ""
    ibkr_symbol: str = ""
    ibkr_exchange: str = "SMART"
    leverage: int = 1
    history: str = ""


@dataclass
class Costs:
    pac_fee: float = 0.0        # costo di un acquisto in PAC (Trade Republic / Scalable: 0 €)
    order_fee: float = 1.0      # costo di un ordine singolo (Trade Republic 1 €, Scalable 0,99 €)
    spread: float = 0.001       # metà spread denaro-lettera pagata a ogni acquisto
    tax_rate: float = 0.26      # plusvalenze ETF in Italia


@dataclass
class IBKR:
    host: str = "127.0.0.1"
    port: int = 4002            # 4002 = IB Gateway demo; 4001 = reale
    client_id: int = 31
    account: str = ""
    currency: str = "EUR"
    limit_slippage: float = 0.003   # prezzo limite = ultimo prezzo + 0,3%


@dataclass
class Telegram:
    enabled: bool = False
    token_env: str = "TELEGRAM_BOT_TOKEN"
    chat_id_env: str = "TELEGRAM_CHAT_ID"


@dataclass
class Guard:
    alert_drawdowns: list[float] = field(default_factory=lambda: [0.2, 0.35, 0.5, 0.7])
    drift_alert: float = 0.10   # avvisa se un peso si allontana dal target di più di 10 punti


@dataclass
class Rebalance:
    sell: bool = False          # vendere una volta l'anno ciò che supera target + banda
    band: float = 0.10          # 10 punti percentuali
    month: int = 12             # mese del controllo annuale


@dataclass
class Config:
    profile: str = "base"
    targets: dict[str, float] = field(default_factory=dict)
    assets: dict[str, Asset] = field(default_factory=dict)
    initial: float = 100.0
    monthly: float = 50.0
    contribution_day: int = 2
    min_buy: float = 1.0        # importo minimo per ETF in un PAC
    rebalance: Rebalance = field(default_factory=Rebalance)
    broker: str = "manual"      # manual | paper | ibkr
    mode: str = "paper"         # paper | live (solo ibkr)
    state_path: str = "state/portfolio.json"
    costs: Costs = field(default_factory=Costs)
    ibkr: IBKR = field(default_factory=IBKR)
    telegram: Telegram = field(default_factory=Telegram)
    guard: Guard = field(default_factory=Guard)

    @property
    def live(self) -> bool:
        return self.broker == "ibkr" and self.mode == "live"


def from_dict(d: dict | None) -> Config:
    d = dict(d or {})
    profile = d.get("profile", "base")
    targets = d.get("targets") or PROFILES.get(profile)
    if targets is None:
        raise ValueError(f"Profilo sconosciuto: {profile}. Scegli tra {', '.join(PROFILES)} o definisci targets.")
    raw_assets = {k: dict(v) for k, v in DEFAULT_ASSETS.items()}
    for k, v in (d.get("assets") or {}).items():
        raw_assets[k] = {**raw_assets.get(k, {}), **v}
    assets = {k: Asset(key=k, **{f: x for f, x in v.items() if f in Asset.__dataclass_fields__})
              for k, v in raw_assets.items() if k in targets}
    cfg = Config(
        profile=profile, targets={k: float(v) for k, v in targets.items()}, assets=assets,
        initial=float(d.get("initial", 100.0)), monthly=float(d.get("monthly", 50.0)),
        contribution_day=int(d.get("contribution_day", 2)), min_buy=float(d.get("min_buy", 1.0)),
        rebalance=Rebalance(**(d.get("rebalance") or {})), broker=d.get("broker", "manual"),
        mode=d.get("mode", "paper"), state_path=d.get("state_path", "state/portfolio.json"),
        costs=Costs(**(d.get("costs") or {})), ibkr=IBKR(**(d.get("ibkr") or {})),
        telegram=Telegram(**(d.get("telegram") or {})), guard=Guard(**(d.get("guard") or {})),
    )
    validate(cfg)
    return cfg


def validate(cfg: Config) -> None:
    if abs(sum(cfg.targets.values()) - 1.0) > 1e-6:
        raise ValueError(f"I pesi target devono sommare a 1, sommano a {sum(cfg.targets.values()):.4f}")
    if any(w < 0 for w in cfg.targets.values()):
        raise ValueError("Pesi negativi non ammessi (niente vendite allo scoperto)")
    missing = [k for k in cfg.targets if k not in cfg.assets]
    if missing:
        raise ValueError(f"ETF senza definizione in assets: {missing}")
    lev = sum(w for k, w in cfg.targets.items() if cfg.assets[k].leverage > 1)
    if lev > 0.25:
        raise ValueError(f"Quota a leva {lev:.0%} oltre il limite del 25%: il piano ne prevede al massimo il 10%")
    if cfg.broker not in {"manual", "paper", "ibkr"}:
        raise ValueError(f"broker sconosciuto: {cfg.broker}")
    if cfg.mode not in {"paper", "live"}:
        raise ValueError(f"mode sconosciuto: {cfg.mode}")
    if cfg.mode == "live" and cfg.broker != "ibkr":
        raise ValueError("mode: live ha senso solo con broker: ibkr")
    if cfg.live and os.environ.get("CONFIRM_LIVE") != "yes":
        raise ValueError("mode: live richiede anche CONFIRM_LIVE=yes nell'ambiente")
    if cfg.live and cfg.ibkr.port == 4002:
        raise ValueError("mode: live con la porta demo 4002: imposta la porta del conto reale")
    if cfg.monthly < 0 or cfg.initial < 0:
        raise ValueError("Importi negativi non ammessi")


def load_config(path: str) -> Config:
    with open(path, encoding="utf-8") as f:
        return from_dict(yaml.safe_load(f))
