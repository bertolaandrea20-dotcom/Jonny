# Istruzioni per Claude Code

Progetto: bot che esegue il piano di accumulo (PAC) base + satellite del documento
"Cosa fare con 100 €". Leggi README.md e docs/backtest_pac.md.

## Regole non negoziabili

- **Mai** `live` come default; ordini reali solo con `broker: ibkr`, `mode: live`, porta reale e `CONFIRM_LIVE=yes`.
- **Mai** leggere, stampare, loggare o committare `.env`, token o credenziali.
- **Mai** inviare ordini reali senza una richiesta esplicita dell'utente in quel momento.
- Il bot **non vende** su broker reali: le vendite di riequilibrio sono solo istruzioni. `IBKRBroker` non ha `sell`.
- Solo ordini limite su IBKR. Leva massima nel portafoglio: 25% (validata in config), il piano ne usa al massimo il 10%.
- Bot e backtest usano lo stesso `monthly_cycle`: non duplicare la logica.
- Ogni modifica a planner, engine, guard o broker va con i suoi test; `pytest -q` deve passare.

## Comandi

```bash
pytest -q
python -m pac.backtest --initial 100 --monthly 50
python -m pac.run plan --config config.yaml
python -m pac.run cycle --config config.yaml
python -m pac.run record --config config.yaml --asset WORLD --amount 40 --price 101.23
python -m pac.run status --config config.yaml
```
