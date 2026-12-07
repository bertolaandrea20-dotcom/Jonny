"""Interactive Brokers: catena di opzioni reale e ordini limite (anche combo per gli spread).

Ripreso da evo-trader/evo/brokers.py (connessione, qualifica dei contratti, conto dedicato).
Regole: MAI ordini a mercato sulle opzioni. Si parte dal prezzo medio e ci si sposta verso il lato
opposto in `max_steps` passi; se non si viene eseguiti l'ordine si cancella e si riprova al giro
dopo. Demo (porta 4002) con mode: paper; reale (4001) solo con mode: live + CONFIRM_LIVE=yes.
"""
from __future__ import annotations

import logging
import math
import time

import pandas as pd

from ..pricing import Greeks
from ..volmodel import Quote, SyntheticChain
from .paper import Fill

log = logging.getLogger(__name__)


class IBKRSession:
    def __init__(self, cfg, ib=None):
        self.cfg, self.i = cfg, cfg.ibkr
        self.ib = ib
        self._und: dict = {}
        self._opt: dict = {}
        self._params: dict = {}

    def connect(self):
        if self.ib is None:
            from ib_async import IB  # import qui: serve solo con broker ibkr
            self.ib = IB()
        if not self.ib.isConnected():
            self.ib.connect(self.i.host, self.i.port, clientId=self.i.client_id, account=self.i.account)
        return self.ib

    def underlying(self, sym: str):
        if sym not in self._und:
            from ib_async import Stock
            q = self.connect().qualifyContracts(Stock(sym, self.i.exchange, self.i.currency))
            if not q:
                raise KeyError(f"IBKR non riconosce {sym}")
            self._und[sym] = q[0]
        return self._und[sym]

    def chain_params(self, sym: str) -> tuple[list[str], list[float]]:
        """(scadenze YYYYMMDD, strike) disponibili su SMART."""
        if sym not in self._params:
            u = self.underlying(sym)
            ps = self.connect().reqSecDefOptParams(u.symbol, "", u.secType, u.conId)
            p = next((x for x in ps if x.exchange == "SMART" and x.tradingClass == sym), None) or \
                next((x for x in ps if x.exchange == "SMART"), None)
            if p is None:
                raise KeyError(f"Nessuna catena di opzioni per {sym}")
            self._params[sym] = (sorted(p.expirations), sorted(p.strikes))
        return self._params[sym]

    def option(self, sym: str, expiry: str, strike: float, cp: str):
        key = (sym, expiry, strike, cp)
        if key not in self._opt:
            from ib_async import Option
            o = Option(sym, expiry.replace("-", ""), strike, cp, "SMART", currency=self.i.currency, tradingClass=sym)
            q = self.connect().qualifyContracts(o)
            if not q:
                raise KeyError(f"Contratto non trovato: {key}")
            self._opt[key] = q[0]
        return self._opt[key]


class IBKRChain(SyntheticChain):
    """Quotazioni e greche reali da IBKR; scadenze e strike tra quelli quotati davvero.
    La scelta dello strike per delta usa il modello e poi si aggancia allo strike reale più vicino."""

    def __init__(self, market, cfg, session: IBKRSession):
        super().__init__(market, cfg)
        self.s = session

    def pick_expiry(self, t, dte_target: int, dte_min: int, sym: str | None = None):
        exps, _ = self.s.chain_params(sym)
        t = pd.Timestamp(t)
        cands = [pd.Timestamp(e) for e in exps if (pd.Timestamp(e) - t).days >= dte_min]
        if not cands:
            return None
        return min(cands, key=lambda e: abs((e - t).days - dte_target)).date()

    def strike_for(self, sym: str, t, expiry, cp: str, delta: float):
        k = super().strike_for(sym, t, expiry, cp, delta)
        if k is None:
            return None
        _, strikes = self.s.chain_params(sym)
        return min(strikes, key=lambda x: abs(x - k)) if strikes else k

    def quote(self, sym, t, expiry, K, cp, spot=None, iv_date=None):
        try:
            c = self.s.option(sym, str(expiry), K, cp)
            tk = self.s.connect().reqTickers(c)[0]
        except Exception as e:  # noqa: BLE001
            log.warning("Quotazione IBKR fallita %s %s %s%s: %s", sym, expiry, cp, K, e)
            return None
        bid, ask = tk.bid, tk.ask
        if not (bid and ask) or any(math.isnan(x) for x in (bid, ask)) or bid <= 0 or ask < bid:
            return None
        g = tk.modelGreeks
        greeks = Greeks((bid + ask) / 2, g.delta if g else 0.0, g.gamma if g else 0.0,
                        g.vega if g else 0.0, g.theta if g else 0.0)
        return Quote(bid, ask, (bid + ask) / 2, g.impliedVol if g else float("nan"), greeks)


class IBKRBroker:
    name = "ibkr"

    def __init__(self, cfg, session: IBKRSession, sleep=time.sleep):
        self.cfg, self.s, self.sleep = cfg, session, sleep

    def _contract(self, sym: str, legs: list[dict], opening: bool):
        if len(legs) == 1:
            l = legs[0]
            return self.s.option(sym, l["expiry"], l["strike"], l["cp"])
        from ib_async import Bag, ComboLeg
        bag = Bag(symbol=sym, exchange="SMART", currency=self.cfg.ibkr.currency)
        bag.comboLegs = [ComboLeg(conId=self.s.option(sym, l["expiry"], l["strike"], l["cp"]).conId, ratio=1,
                                  action="BUY" if l["qty"] > 0 else "SELL", exchange="SMART") for l in legs]
        return bag

    def execute(self, legs: list[dict], quotes: list, n: int, opening: bool, symbol: str | None = None) -> Fill:
        from ib_async import LimitOrder
        if any(q is None for q in quotes):
            return Fill(False, 0.0, 0.0, 0.0, "quotazione mancante")
        sym = symbol or self.cfg.universe.symbols[0]
        mid = sum(l["qty"] * q.mid for l, q in zip(legs, quotes))
        natural = sum(l["qty"] * (q.ask if l["qty"] > 0 else q.bid) for l, q in zip(legs, quotes))
        if not opening:
            natural = sum(l["qty"] * (q.bid if l["qty"] > 0 else q.ask) for l, q in zip(legs, quotes))
        action = "BUY" if opening else "SELL"
        contract = self._contract(sym, legs, opening)
        ib = self.s.connect()
        steps = max(1, self.cfg.ibkr.max_steps)
        trade = None
        for k in range(steps + 1):
            px = round(mid + (natural - mid) * k / steps, 2)
            if trade is None:
                trade = ib.placeOrder(contract, LimitOrder(action, n, px, tif="DAY"))
            else:
                trade.order.lmtPrice = px
                ib.placeOrder(contract, trade.order)
            self.sleep(self.cfg.ibkr.step_wait_s)
            if trade.orderStatus.status == "Filled":
                fills = trade.fills
                comm = sum((f.commissionReport.commission or 0.0) for f in fills if f.commissionReport)
                avg = trade.orderStatus.avgFillPrice
                return Fill(True, abs(avg) * 100, comm, abs(avg - mid) * 100 * n, f"eseguito a {avg}")
        ib.cancelOrder(trade.order)
        return Fill(False, 0.0, 0.0, 0.0, f"non eseguito fino a {px}: ordine cancellato")
