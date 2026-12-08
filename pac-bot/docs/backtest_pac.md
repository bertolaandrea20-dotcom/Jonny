# Backtest del pac-bot, 2007-2026

Stesso `monthly_cycle` del bot, su prezzi di fine mese in euro (`data/history_eur.csv`).
Costi: PAC gratuito, 0,1% di spread a ogni acquisto, 1 € a vendita, 26% sulle plusvalenze.
"Netto" = tutto venduto alla data finale, tasse pagate. Rendimento annuo ponderato per i versamenti.
Riprodurre: `python -m pac.backtest --initial 100 --monthly 50`.

## 100 € iniziali + 50 € al mese

| Profilo | Riequilibrio | Periodo | Versati | Netto | Rend. annuo | Calo max | Anno peggiore | Leva a fine periodo |
|---|---|---|---|---|---|---|---|---|
| base | versamenti | 2007-2026 | 12.100 € | 40.868 € | 10,9% | −48,2% | −34,9% | 0% |
| più rischio | versamenti | 2007-2026 | 12.100 € | 47.757 € | 12,2% | −46,1% | −35,6% | 0% |
| più rischio | nessuno | 2007-2026 | 12.100 € | 50.019 € | 12,6% | −46,2% | −35,7% | 0% |
| rischio alto | versamenti | 2007-2026 | 12.100 € | 69.474 € | 15,3% | −49,2% | −40,0% | 34% |
| rischio alto | nessuno | 2007-2026 | 12.100 € | 82.783 € | 16,7% | −49,1% | −39,7% | 46% |
| rischio alto | versamenti + vendita annuale | 2007-2026 | 12.100 € | 61.956 € | 14,3% | −49,2% | −40,0% | 18% |
| base | versamenti | 2017-2026 | 6.100 € | 10.810 € | 11,0% | −19,3% | −12,1% | 0% |
| più rischio | versamenti | 2017-2026 | 6.100 € | 11.360 € | 11,9% | −17,9% | −15,6% | 0% |
| rischio alto | versamenti | 2017-2026 | 6.100 € | 12.358 € | 13,5% | −22,1% | −22,1% | 14% |
| base | versamenti | nov 2007 - ott 2012 (crisi) | 3.150 € | 3.804 € | 7,3% | −46,0% | −34,9% | 0% |
| più rischio | versamenti | nov 2007 - ott 2012 | 3.150 € | 3.907 € | 8,4% | −45,2% | −35,6% | 0% |
| rischio alto | versamenti | nov 2007 - ott 2012 | 3.150 € | 4.044 € | 9,8% | −49,2% | −40,0% | 10% |

## Solo 100 €, nessun versamento

| Profilo | 2007-2026 | 2017-2026 | 2022-2026 | nov 2007 - ott 2012 |
|---|---|---|---|---|
| base | 513 € | 264 € | 149 € | 103 € |
| più rischio | 735 € | 301 € | 150 € | 108 € |
| rischio alto | 1.352 € | 386 € | 152 € | 108 € |

## Cosa dicono i numeri

- **Il versamento mensile conta più del profilo.** 50 € al mese per 20 anni portano il profilo base
  a circa 41.000 € netti; il profilo più aggressivo senza versamenti arriva a 1.352 €.
- **Il profilo più rischioso ha reso di più, ma solo perché il Nasdaq ha vinto** in questi 20 anni.
  È il senno di poi: tra il 2000 e il 2002 il Nasdaq ha perso circa l'80%.
- **Riequilibrare con i soli versamenti non basta a tenere ferma la leva su 20 anni.** Nel profilo
  rischio alto la parte a leva sale dal 10% al 34%, perché dopo qualche anno il portafoglio è molto più
  grande dei 50 € mensili. Senza alcun riequilibrio arriva al 46%.
- **La vendita annuale tiene la leva sotto il 20%** ma costa: 61.956 € invece di 69.474 €, per le tasse
  pagate a ogni vendita e perché la leva in questo periodo è salita molto. È un'assicurazione contro un
  crollo tipo 2000-2002 che in questi dati non c'è stato. Per il profilo rischio alto conviene
  attivarla (`rebalance.sell: true`): senza, dopo 10-15 anni hai un portafoglio molto più rischioso
  di quello che hai scelto.
- **Con 100 € senza versamenti** il riequilibrio non fa nulla (non ci sono soldi nuovi da spostare).

## Limiti

- Serie americane (SPY, EFA, QQQ) convertite in euro come approssimazione degli ETF UCITS; il
  mondiale è 70% S&P 500 e 30% EFA ribilanciati ogni giorno.
- La leva 2x è simulata: 2 volte il rendimento giornaliero, meno costo del prestito (tasso USD medio
  annuo approssimato) e TER 0,6%. L'ETF Amundi reale esiste dal 2006 ma qui non è usato direttamente.
- Prezzi di fine mese: il calo massimo giornaliero è più profondo (per il mondiale −53% invece di −48%).
  Per lo stesso motivo il PAC base dà 40.868 € invece dei 42.685 € del documento, che usava prezzi giornalieri.
- Passato, non futuro. Non è consulenza finanziaria.
