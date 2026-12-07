# Istruzioni per Claude Code

Progetto: sistema multi-agente che fa trading di opzioni (call e put) su azioni ed ETF USA.
Leggi README.md e il documento di design (link nel README).

## Regole non negoziabili

- **Mai** `live` come default; doppia conferma `mode: live` + `CONFIRM_LIVE=yes`.
- **Mai** leggere, stampare, loggare o committare `.env` o credenziali del broker.
- **Mai** inviare ordini reali senza una richiesta esplicita dell'utente in quel momento.
- Solo strutture a rischio definito (call/put comprate, spread verticali a debito). Mai vendita scoperta.
- Mai ordini a mercato sulle opzioni: solo limite, dal prezzo medio verso il lato opposto.
- Decisione, scelta del contratto e rischio sono codice deterministico; gli LLM scrivono solo report in cache.
- Il backtest non chiama mai LLM né API a pagamento; ogni dato rispetta `as_of` (niente look-ahead).
- Le uscite non vengono mai bloccate dal rischio.
- Backtest, bot simulato e bot IBKR usano lo stesso `Engine`: non duplicare la logica.
- Ogni modifica a agenti, decisione, rischio o esecuzione va con i suoi test; `pytest -q` deve passare.
- Non ottimizzare i parametri sullo stesso periodo su cui si giudica: si sceglie su 2007-2016, si giudica su 2017-2026.
- Non lanciare TradingAgents su molti giorni o simboli senza chiedere: costa API LLM.

## Comandi

```bash
pytest -q
python -m opt.backtest --config config.example.yaml --start 2007-01-01 --end 2026-12-31 --out results/spy
python -m opt.backtest --config config.example.yaml --baseline --out results/baseline
python -m opt.validate --data /tmp/spyq/data
python -m opt.run --config config.cloud.yaml
```
