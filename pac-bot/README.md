# pac-bot: il piano di accumulo base + satellite

Bot che segue il piano del documento "Cosa fare con 100 €": ogni mese divide il versamento tra gli
ETF del profilo scelto, comprando di più quello rimasto indietro, e ti avvisa quando i mercati
crollano ricordandoti di non vendere. Non fa trading: il rendimento viene dal mercato e dai versamenti.

## Profili

| Profilo | Azionario mondiale | Nasdaq 100 | Nasdaq 100 a leva 2x |
|---|---|---|---|
| `base` (consigliato) | 100% | | |
| `piu_rischio` | 80% | 20% | |
| `rischio_alto` | 70% | 20% | 10% |

ETF predefiniti (verifica ISIN e TER nel KID prima di comprare):

| Chiave | ETF | ISIN |
|---|---|---|
| WORLD | iShares Core MSCI World UCITS ETF (Acc) | IE00B4L5Y983 |
| NDX | iShares Nasdaq 100 UCITS ETF (Acc) | IE00B53SZB19 |
| NDX2X | Amundi Nasdaq-100 Daily (2x) Leveraged UCITS ETF | FR0010342592 |

Si cambiano in `config.yaml` sotto `assets` (per esempio Vanguard FTSE All-World al posto di MSCI World).

## Broker

- **`manual` (predefinito): Trade Republic o Scalable Capital.** Non hanno API per i privati, quindi il
  bot non compra: ogni mese ti manda gli importi. Tu imposti il PAC nell'app e, quando è stato eseguito,
  lo registri:
  `python -m pac.run record --config config.yaml --asset WORLD --amount 40 --price 101.23`.
  Regime amministrato: le tasse le paga il broker.
- **`paper`: simulazione completa** con prezzi veri, per provare il bot senza soldi.
- **`ibkr`: Interactive Brokers.** Compra da solo con ordini limite, ma solo quote intere: con 50 € al
  mese serve accumulare liquidità per qualche mese. IBKR in Italia è in regime dichiarativo (dichiari
  tu le plusvalenze). Demo sulla porta 4002; reale solo con `mode: live`, porta reale e
  `CONFIRM_LIVE=yes`.

## Uso

```bash
pip install -r requirements.txt
cp config.example.yaml config.yaml       # scegli profilo, importi e broker
cp .env.example .env                     # token Telegram (facoltativo)

python -m pac.run plan   --config config.yaml   # cosa comprare questo mese
python -m pac.run cycle  --config config.yaml   # ciclo del mese (paper/ibkr comprano; manual manda il piano)
python -m pac.run check  --config config.yaml   # controllo giornaliero di cali e pesi
python -m pac.run status --config config.yaml   # portafoglio, pesi, netto se vendi oggi
python -m pac.run daemon --config config.yaml   # sempre acceso: check ogni giorno alle 18, ciclo il giorno del versamento
```

I prezzi arrivano da Yahoo Finance (simboli in euro: EUNL.DE, SXRV.DE, LQQ.PA). Se Yahoo non
risponde: `--prices WORLD=101.2,NDX=1100`.

Con cron al posto del daemon:

```
0 18 * * *  cd /percorso/pac-bot && python -m pac.run check --config config.yaml
0 18 2 * *  cd /percorso/pac-bot && python -m pac.run plan  --config config.yaml
```

Con Docker: `docker build -t pac-bot . && docker run -v $PWD/config.yaml:/app/config.yaml -v $PWD/state:/app/state --env-file .env pac-bot`.

## Cosa fa il bot ogni mese

1. Versa l'importo mensile (il primo mese anche quello iniziale).
2. Divide il versamento tra gli ETF: va prima a chi è sotto il suo peso obiettivo (`pac/planner.py`).
   Non vende mai per riequilibrare, perché ogni vendita in guadagno paga il 26%.
3. Una volta l'anno, solo se attivi `rebalance.sell`, indica la parte da vendere oltre la banda
   (10 punti). Lo esegue da solo solo nella simulazione `paper`.
4. Controlla i cali: oltre il 20%, 35%, 50% e 70% dal massimo ti manda un solo messaggio per soglia,
   con il precedente storico e la regola "non vendere" (`pac/guard.py`).

## Backtest

`python -m pac.backtest --initial 100 --monthly 50` usa lo stesso ciclo del bot su
`data/history_eur.csv` (fine mese, in euro, 2005-2026). Risultati e limiti in
[docs/backtest_pac.md](docs/backtest_pac.md).

## Test

`pytest -q`. Copre configurazione e sicurezza, pianificatore, costo medio e tasse, ciclo, avvisi,
backtest, comandi e IBKR con un finto gateway.
