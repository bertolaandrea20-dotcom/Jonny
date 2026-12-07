"""Configurazione: config.yaml per i parametri, .env per i segreti (mai nel repo).

Il live richiede DUE conferme: `mode: live` nel config e CONFIRM_LIVE=yes nel .env
(stessa regola di evo-trader e kronos-sol-bot).
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field, fields, is_dataclass
from pathlib import Path

import yaml


@dataclass
class UniverseCfg:
    # Sottostanti. Gli ETF/indici hanno la volatilità implicita da un indice (VIX per SPY);
    # le azioni hanno una volatilità implicita stimata (vedi volmodel.py).
    symbols: list[str] = field(default_factory=lambda: ["SPY"])
    index_vol: dict = field(default_factory=lambda: {"SPY": "VIX"})   # simbolo -> indice di volatilità


@dataclass
class DataCfg:
    source: str = "sp500data"        # sp500data (storico, GitHub) | yahoo (live) | csv
    cache_dir: str = "data"
    csv_dir: str = "data/csv"        # per source: csv -> <csv_dir>/<SIMBOLO>.csv (date,open,high,low,close,volume)


@dataclass
class VolModelCfg:
    index_atm_ratio: float = 0.835   # IV ATM 30g di SPY / VIX (stimato su quotazioni SPY reali, gen-giu 2025)
    stock_vrp: float = 1.10          # IV azione ~ vrp x volatilità realizzata mista (stima, non calibrata)
    stock_rv_short: int = 30
    stock_rv_long: int = 252
    stock_rv_mix: float = 0.6        # peso della realizzata breve
    iv_floor: float = 0.08
    skew_scale_index: float = 1.0    # sorriso di SPY stimato sulle quotazioni reali
    skew_scale_stock: float = 0.5    # le azioni singole hanno skew più piatto (ipotesi)
    term_slope: float = 0.0          # variazione relativa della IV per anno di scadenza oltre 30g


@dataclass
class CostsCfg:
    commission_per_contract: float = 0.70     # IBKR circa 0,65 $ + fee di borsa: da verificare sul listino
    spread_atm_index: float = 0.006           # spread denaro-lettera / prezzo medio, SPY ATM 20-45g (misurato)
    spread_atm_stock: float = 0.03            # azioni large cap (ipotesi prudente)
    spread_otm_mult: float = 2.0              # gli OTM (delta 0,25) hanno spread relativo ~2x
    min_spread: float = 0.02                  # $ per opzione
    fill_fraction: float = 1.0                # 1 = si paga tutto il mezzo spread (si incrocia), 0 = prezzo medio
    rate: float | None = None                 # tasso privo di rischio annuo; None = tabella storica approssimata


@dataclass
class AgentsCfg:
    weights: dict = field(default_factory=lambda: {"technical": 1.0, "sentiment": 0.5, "fundamentals": 1.0})
    use_llm: bool = False            # True: fondamentali/sentiment leggono anche la cache TradingAgents
    llm_cache_dir: str = "data/llm"
    allow_llm_compute: bool = False  # True solo nel bot live: può chiamare TradingAgents (costa API)
    tradingagents_repo_path: str = "vendor/TradingAgents"
    tradingagents_config: dict = field(default_factory=dict)
    sec_user_agent: str = ""         # SEC chiede un User-Agent con un contatto: impostalo tu nel config
    stocktwits: bool = True


@dataclass
class DecisionCfg:
    min_score: float = 0.35          # |punteggio combinato| minimo per aprire
    min_agree: int = 2               # agenti direzionali concordi (con confidenza >= min_conf)
    min_conf: float = 0.2
    veto: float = 0.5                # un agente contrario oltre questa soglia blocca
    dte_target: int = 45             # giorni alla scadenza cercati
    dte_min: int = 30
    long_delta: float = 0.50
    short_delta: float = 0.25        # gamba venduta degli spread
    spread_if_vol_below: float = 0.0 # punteggio volatilità sotto questa soglia (IV cara) -> spread a debito
    allow_puts: bool = True
    allow_calls: bool = True


@dataclass
class RiskCfg:
    capital: float = 10000.0
    risk_per_trade: float = 0.02     # premio massimo per posizione / capitale
    max_open_risk: float = 0.15      # premio totale aperto / capitale
    max_positions: int = 6
    max_per_symbol: int = 1
    max_net_delta: float = 1.0       # |delta netto in $| / capitale
    daily_loss_limit: float = 0.05
    max_drawdown: float = 0.40       # oltre: stop alle aperture finché non lo sblocchi
    take_profit: float = 0.80        # +80% sul premio pagato (opzione singola)
    take_profit_spread: float = 0.60 # +60% sul debito (spread)
    stop_loss: float = 0.50          # -50% del premio
    exit_dte: int = 10               # si chiude a 10 giorni dalla scadenza
    exit_on_flip: bool = True        # si chiude se il punteggio combinato si gira oltre min_score


@dataclass
class IBKRCfg:
    host: str = "127.0.0.1"
    port: int = 4002                 # 4002 IB Gateway demo, 4001 reale; 7497 TWS demo, 7496 reale
    client_id: int = 21
    account: str = ""
    exchange: str = "SMART"
    currency: str = "USD"
    step_wait_s: int = 20            # attesa tra un ritocco del prezzo limite e il successivo
    max_steps: int = 5               # ritocchi dal prezzo medio verso il lato opposto
    DEMO_PORTS = (4002, 7497)
    LIVE_PORTS = (4001, 7496)


@dataclass
class TelegramCfg:
    enabled: bool = False


@dataclass
class Secrets:
    confirm_live: bool = False
    telegram_token: str = ""
    telegram_chat_id: str = ""


@dataclass
class Config:
    mode: str = "paper"              # paper | live
    broker: str = "paper"            # paper (fill simulati) | ibkr
    universe: UniverseCfg = field(default_factory=UniverseCfg)
    data: DataCfg = field(default_factory=DataCfg)
    volmodel: VolModelCfg = field(default_factory=VolModelCfg)
    costs: CostsCfg = field(default_factory=CostsCfg)
    agents: AgentsCfg = field(default_factory=AgentsCfg)
    decision: DecisionCfg = field(default_factory=DecisionCfg)
    risk: RiskCfg = field(default_factory=RiskCfg)
    ibkr: IBKRCfg = field(default_factory=IBKRCfg)
    telegram: TelegramCfg = field(default_factory=TelegramCfg)
    state_dir: str = "state"
    secrets: Secrets = field(default_factory=Secrets)


def _build(cls, data):
    data = data or {}
    names = {f.name for f in fields(cls)}
    unknown = set(data) - names
    if unknown:
        raise ValueError(f"Chiavi sconosciute in {cls.__name__}: {sorted(unknown)}")
    kw = {}
    for f in fields(cls):
        if f.name not in data:
            continue
        sub = f.default_factory() if callable(f.default_factory) else None  # type: ignore[misc]
        kw[f.name] = _build(type(sub), data[f.name]) if is_dataclass(sub) else data[f.name]
    return cls(**kw)


def from_dict(raw: dict | None) -> Config:
    raw = dict(raw or {})
    raw.pop("secrets", None)                       # i segreti arrivano solo dall'ambiente
    cfg = _build(Config, raw)
    cfg.secrets = Secrets(
        confirm_live=os.getenv("CONFIRM_LIVE", "no").lower() == "yes",
        telegram_token=os.getenv("TELEGRAM_BOT_TOKEN", ""),
        telegram_chat_id=os.getenv("TELEGRAM_CHAT_ID", ""),
    )
    validate(cfg)
    return cfg


def load_config(path: str | os.PathLike = "config.yaml") -> Config:
    try:
        from dotenv import load_dotenv
        load_dotenv(".env")
    except ImportError:
        pass
    p = Path(path)
    raw = (yaml.safe_load(p.read_text()) if p.exists() else None) or {}
    return from_dict(raw)


def validate(cfg: Config) -> None:
    if cfg.mode not in ("paper", "live"):
        raise ValueError("mode deve essere 'paper' o 'live'")
    if cfg.broker not in ("paper", "ibkr"):
        raise ValueError("broker deve essere 'paper' o 'ibkr'")
    d, r = cfg.decision, cfg.risk
    if not 0 < d.short_delta < d.long_delta < 1:
        raise ValueError("serve 0 < decision.short_delta < decision.long_delta < 1")
    if d.dte_min > d.dte_target:
        raise ValueError("decision.dte_min non può superare dte_target")
    if not 0 < r.risk_per_trade <= r.max_open_risk <= 1:
        raise ValueError("serve 0 < risk_per_trade <= max_open_risk <= 1")
    if not 0 < r.stop_loss < 1:
        raise ValueError("risk.stop_loss deve stare tra 0 e 1")
    if r.exit_dte >= d.dte_min:
        raise ValueError("risk.exit_dte deve essere minore di decision.dte_min")
    if cfg.broker == "ibkr":
        if cfg.mode == "paper" and cfg.ibkr.port in IBKRCfg.LIVE_PORTS:
            raise RuntimeError(f"mode=paper ma la porta {cfg.ibkr.port} è quella del conto REALE: usa 4002")
        if cfg.mode == "live" and cfg.ibkr.port in IBKRCfg.DEMO_PORTS:
            raise RuntimeError(f"mode=live ma la porta {cfg.ibkr.port} è quella del conto DEMO")
    if cfg.mode == "live":
        if not cfg.secrets.confirm_live:
            raise RuntimeError("mode=live richiede CONFIRM_LIVE=yes nel .env")
        if cfg.broker != "ibkr":
            raise RuntimeError("mode=live richiede broker: ibkr")
