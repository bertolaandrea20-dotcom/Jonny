# Options Trader: agenti che fanno trading di call e put

Sistema multi-agente per opzioni su ETF e azioni USA. Quattro agenti di analisi (tecnico,
volatilità, sentiment, fondamentali) scrivono ogni giorno un report per sottostante; un decisore
li combina con regole fisse e sceglie la struttura; un agente di rischio approva, dimensiona o
blocca; l'esecuzione passa da una simulazione o da Interactive Brokers.

> ⚠️ Software sperimentale, non è consulenza finanziaria. Nei backtest il sistema **non batte**
> né il semplice possesso di SPY né una strategia banale di call comprate: vedi
> [docs/backtest_2026-12.md](docs/backtest_2026-12.md). Oggi serve per ricerca e simulazione.

Design completo: documento "Options Trader: architettura multi-agente per call e put" nel progetto.

## Come decide

```
dati (prezzi, VIX, bilanci SEC, StockTwits)
   │
   ├─ tecnico ──────┐  trend (media 200g), momentum 6 mesi, eccessi di breve
   ├─ sentiment ────┤  paura VIX che rientra, volumi anomali, StockTwits, TradingAgents (cache)
   ├─ fondamentali ─┤  crescita ricavi e utile TTM dai bilanci SEC (point-in-time), TradingAgents
   └─ volatilità ───┤  IV rank 12 mesi, IV / volatilità realizzata
                    ▼
            archivio report (AgentReport con as_of)
                    ▼
   decisore: punteggio combinato >= 0,35, agenti concordi, nessun veto
             IV economica -> call/put singola delta 0,50 | IV cara -> spread a debito 0,50/0,25
             scadenza mensile ~45 giorni
                    ▼
   rischio: 2% del capitale per posizione, 15% totale, 6 posizioni, delta netto,
            perdita giornaliera, drawdown, file STOP. Uscite: +80% / -50% / 10 giorni / segnale girato
                    ▼
   esecuzione: simulata (prezzo medio + mezzo spread) oppure IBKR con ordini limite a passi
```

Solo strutture a rischio definito: la perdita massima di ogni posizione è il premio pagato.

## Uso

```bash
cd options-trader
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp config.example.yaml config.yaml
pytest -q

# Backtest 2007-2026 su SPY (scarica ~240 MB di prezzi storici da GitHub al primo avvio)
python -m opt.backtest --config config.yaml --start 2007-01-01 --end 2026-12-31 --out results/spy
# Confronto con la strategia banale "compra una call ATM ogni volta che si può"
python -m opt.backtest --config config.yaml --baseline --out results/baseline

# Controllo del modello di prezzo su quotazioni SPY reali (gen-giu 2025)
git clone --depth 1 https://github.com/AlessandroRadice/SP500-hedging-analysis /tmp/spyq
python -m opt.validate --data /tmp/spyq/data

# Bot giornaliero in simulazione (prezzi Yahoo, nessun broker): un controllo e poi esce
python -m opt.run --config config.cloud.yaml
```

Output del backtest in `results/...`: `equity.csv`, `trades.csv` (con il motivo di ingresso e di
uscita di ogni operazione), `events.txt` (anche le aperture bloccate dal rischio), `summary.json`.

## Dati

| Uso | Fonte | Note |
|---|---|---|
| Prezzi storici | [Johnbrick123/sp500-data](https://github.com/Johnbrick123/sp500-data) | Azioni S&P 500 ed ETF dal 1995, aggiornato ogni notte, aggiustato per split e dividendi |
| VIX storico | [datasets/finance-vix](https://github.com/datasets/finance-vix) | Dal 1990 |
| Controllo del modello | [AlessandroRadice/SP500-hedging-analysis](https://github.com/AlessandroRadice/SP500-hedging-analysis) | Quotazioni SPY reali gen-giu 2025 |
| Prezzi per il bot | Yahoo (stessa API di evo-trader) | |
| Bilanci | SEC EDGAR companyfacts | Serve `agents.sec_user_agent` con un tuo contatto |
| Social | StockTwits | Solo in avanti: il bot salva ogni giorno in `data/sentiment/` |
| Opinioni LLM | TradingAgents, via cache | Opzionale, costa API: `agents.use_llm` |
| Catene reali | IBKR | Con `broker: ibkr` |

**Le catene di opzioni storiche non sono gratuite**: il backtest usa una catena sintetica
(Black-Scholes + VIX + sorriso + spread misurati su quotazioni SPY reali, `opt/volmodel.py`).
Sulle azioni la volatilità implicita è stimata dalla realizzata, senza i picchi prima delle
trimestrali: quei risultati sono meno affidabili.

## Interactive Brokers

1. Conto IBKR con **paper trading account**, IB Gateway sulla porta 4002 (API attive, 127.0.0.1 fidato).
2. `pip install ib_async`, nel config `broker: ibkr`, `mode: paper`, `ibkr.port: 4002`.
3. `data.source: yahoo` e lancio del bot **a mercato aperto** (es. 15:45 ora italiana), così gli
   ordini limite vengono eseguiti: si decide sulla chiusura di ieri e si esegue all'apertura,
   come nel backtest.
4. Il conto reale (porta 4001) solo con `mode: live` + `CONFIRM_LIVE=yes` nel `.env`, dopo mesi di demo.

Le opzioni quotate USA sono negoziabili dai clienti retail UE perché hanno il KID; in caso di
esercizio le azioni consegnate di un ETF USA sono in sola chiusura
([FAQ IBKR](https://www.interactivebrokers.com/support/faq/content/trade-option-having-underlying-restricted-40360001)).
Le plusvalenze vanno dichiarate in proprio: parlane con un commercialista.

## Struttura

| File | Cosa fa | Da Jonny |
|---|---|---|
| `opt/config.py` | Config + doppia conferma per il live | `evo/config.py` |
| `opt/reports.py` | `AgentReport`, `Intent`, archivio con `as_of` | nuovo |
| `opt/pricing.py` | Black-Scholes, greche, IV, strike per delta | nuovo |
| `opt/volmodel.py` | Catena sintetica: IV da VIX o realizzata, sorriso, spread, scadenze mensili | nuovo |
| `opt/data/market.py` | Prezzi da sp500-data, Yahoo o CSV; VIX | `evo/data.py` |
| `opt/agents/technical.py` | Agente tecnico | `evo/signals.py`, `evo/trend.py` |
| `opt/agents/volatility.py` | Agente di volatilità | nuovo |
| `opt/agents/sentiment.py` | Agente di sentiment | nuovo |
| `opt/agents/fundamentals.py` | Agente fondamentale (SEC XBRL point-in-time) | nuovo |
| `opt/llm/tradingagents.py` | Opinioni TradingAgents in cache, regola D-1 | `kronos-sol-bot/bot/bias.py` |
| `opt/agents/decision.py` | Decisore | nuovo |
| `opt/agents/risk.py` | Rischio | `kronos-sol-bot/bot/risk.py` |
| `opt/broker/paper.py`, `opt/broker/ibkr.py` | Esecuzione simulata e IBKR (limite a passi, combo) | `evo/brokers.py` |
| `opt/engine.py` | Motore unico per backtest e bot | `kronos-sol-bot/bot/engine.py` |
| `opt/backtest.py`, `opt/run.py`, `opt/validate.py` | Backtest, bot giornaliero, controllo del modello | |
| `opt/telegram_ui.py` | Notifiche | `kronos-sol-bot/bot/telegram_ui.py` |

## Rigiocare il bot su un periodo passato

```bash
# Il bot giornaliero (stesso codice di opt.run) eseguito un giorno alla volta dal 2 gennaio 2026
python -m opt.replay --config config.cloud.yaml --start 2026-01-02 --out replay_run
```

A ogni giorno vede solo i dati fino a quella chiusura. Output in `replay_run/`: `log.txt`
(decisioni e ordini), `trades.csv`, `equity.csv`, `status.md`. Se Yahoo non è raggiungibile
il bot usa sp500-data e datasets/finance-vix (aggiornati ogni sera).
