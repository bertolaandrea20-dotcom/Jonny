# Backtest del sistema multi-agente su opzioni (dicembre 2026)

**In sintesi.** Su SPY dal 2007 a fine 2026 il sistema chiude a +70,8% con drawdown massimo del
16,4%, contro +76,2% della strategia banale "compra sempre una call ATM" e +649,9% del semplice
possesso di SPY. Gli agenti aiutano nei mercati in discesa (2007-2009: +19,0% contro −7,3% della
strategia banale; 2022: +0,7% contro −8,2%) ma rendono meno nei mercati in salita. Sulle 20 azioni
il sistema perde il 39%. **Nessun vantaggio dimostrato: niente soldi veri.**

Riproducibile con `python -m opt.backtest` (vedi README). Nessun parametro è stato ottimizzato
sui periodi mostrati: la configurazione è quella di `config.example.yaml`, scelta a priori.

## Impostazioni

- Capitale 100.000 $, 2% di premio massimo per posizione, 15% totale, massimo 6 posizioni.
- Decisione alla chiusura di t, esecuzione all'apertura di t+1 (prezzo di apertura del sottostante,
  volatilità della chiusura di t). Scadenze mensili, ~45 giorni, uscita a 10 giorni dalla scadenza.
- Costi: 0,70 $ per contratto e per gamba; si paga **tutto** il mezzo spread in entrata e in uscita.
- Agenti attivi nel backtest: tecnico, volatilità, sentiment (solo paura VIX e volumi). Fondamentali
  SEC, StockTwits e TradingAgents non sono ricostruibili sul passato da qui (vedi Limiti).
- Prezzi: [sp500-data](https://github.com/Johnbrick123/sp500-data) (aggiustati per dividendi),
  VIX da [datasets/finance-vix](https://github.com/datasets/finance-vix).
- Opzioni: catena sintetica (`opt/volmodel.py`): IV ATM di SPY = 0,835 x VIX, sorriso e spread
  misurati su quotazioni SPY reali. Controllo del modello in fondo.

## SPY, per periodo

| Periodo | Agenti | Max DD | Trade | Profit factor | Call sempre | Max DD | SPY posseduto | Max DD |
|---|---|---|---|---|---|---|---|---|
| 2007-2009 (crisi) | **+19,0%** | −8,8% | 72 | 1,43 | −7,3% | −22,3% | −15,9% | −55,2% |
| 2010-2014 | +5,4% | −12,3% | 83 | 1,10 | +23,5% | −8,7% | +100,7% | −18,6% |
| 2015-2019 | +6,7% | −14,3% | 91 | 1,13 | +24,2% | −8,5% | +72,9% | −19,3% |
| 2020-2021 (Covid) | +6,1% | −4,9% | 30 | 1,39 | +11,0% | −5,1% | +51,0% | −33,7% |
| 2022 (ribasso) | **+0,7%** | −4,9% | 24 | 1,09 | −8,2% | −8,5% | −18,6% | −24,5% |
| 2023-2026 | +12,2% | −5,1% | 72 | 1,34 | +21,4% | −6,8% | +103,5% | −18,8% |
| **2007-2026** | **+70,8%** | −16,4% | 376 | 1,27 | +76,2% | −22,3% | +649,9% | −55,2% |

Sul totale: rendimento annuo 2,7%, Sharpe 0,48 (uguale alla strategia banale), 46% di trade
vincenti. Ogni periodo parte da zero (100.000 $, nessuna posizione).

Il confronto con SPY posseduto non è alla pari: il sistema rischia al massimo il 15% del capitale
in premi e il resto resta fermo (senza interessi nel backtest). Il confronto giusto per gli agenti è
con la strategia banale, che usa le stesse regole di rischio, uscite e costi.

Per struttura (2007-2026): call singole +50.971 $ su 221 trade, put singole +3.509 $ su 58,
bull call spread +8.578 $ su 60, bear put spread +7.754 $ su 37. Gli stop loss (183 trade) costano
250.820 $, i take profit (146) rendono 309.723 $.

## Scelta su 2007-2016, giudizio su 2017-2026

Otto varianti decise a priori, confrontate sul primo decennio; il secondo serve solo da verifica.

| Variante | Rendimento 2007-2016 | Sharpe | Rendimento 2017-2026 | Sharpe |
|---|---|---|---|---|
| Default | +12,4% | 0,21 | +53,4% | 0,80 |
| Soglia di apertura 0,5 | +13,6% | 0,24 | +27,7% | 0,52 |
| Solo opzioni singole | −0,9% | 0,02 | +43,4% | 0,69 |
| Solo spread a debito | +13,9% | 0,25 | +34,6% | 0,63 |
| Senza take profit | +15,9% | 0,23 | +31,2% | 0,46 |
| 60 giorni, delta 0,6 | +13,0% | 0,27 | +32,7% | 0,78 |
| Solo agente tecnico | **+27,6%** | **0,40** | +28,6% | 0,49 |
| Solo call | +9,8% | 0,21 | +41,2% | 0,75 |
| Call sempre (confronto) | +10,5% | 0,18 | +51,1% | 0,75 |
| SPY posseduto | +94,7% | | +282,3% | |

La variante migliore sul primo decennio (solo agente tecnico) è tra le peggiori sul secondo: le
differenze tra varianti sono dentro il rumore. Nessuna variante batte in modo stabile la strategia
banale.

## Sensibilità ai costi (SPY 2007-2026, default)

| Ipotesi | Rendimento | Sharpe |
|---|---|---|
| Base: si paga tutto il mezzo spread | +70,8% | 0,48 |
| Esecuzione a metà del mezzo spread | +79,9% | 0,52 |
| Spread denaro-lettera doppi | +55,7% | 0,40 |
| Opzioni più care del 10% (IV = 0,92 x VIX) | +31,5% | 0,28 |

Il risultato dipende soprattutto da quanto si paga la volatilità: con IV del 10% più alta il
rendimento si dimezza. È il motivo per cui serve l'agente di volatilità, e per cui il backtest
con catene reali è il passo successivo obbligato.

## 20 azioni (+ SPY), 2007-2026

Universo scelto **a priori** tra le società più grandi dell'S&P 500 a fine 2006 (XOM, GE, MSFT, C,
BAC, PG, JNJ, PFE, WMT, CVX, JPM, IBM, INTC, KO, CSCO, WFC, T, HPQ, PEP, MRK), per non scegliere
col senno di poi i vincitori di oggi.

| | Rendimento | Max DD | Trade | Trade vincenti | Spread pagati |
|---|---|---|---|---|---|
| Agenti | −39,0% | −42,0% | 175 | 34% | 20.943 $ |
| Call sempre | −34,7% | −42,2% | 387 | 32% | 16.203 $ |

Sulle azioni si perde in entrambi i casi. Gli spread verticali stretti (es. 38/39 su XOM) hanno
un valore piccolo rispetto allo spread denaro-lettera delle due gambe, e lo stop al −50% scatta
dopo pochi giorni. La volatilità implicita delle azioni qui è stimata (vedi Limiti): questi numeri
sono meno affidabili di quelli su SPY, ma vanno nella stessa direzione dei risultati di Jonny.

## Controllo del modello di prezzo

Confronto tra prezzo medio del modello e prezzo medio reale su 1.851 quotazioni SPY
(gen-giu 2025, 20-70 giorni, |delta| 0,2-0,65), da
[SP500-hedging-analysis](https://github.com/AlessandroRadice/SP500-hedging-analysis):

| Tipo | Delta | Quotazioni | Errore mediano | Errore assoluto mediano | Spread reale mediano |
|---|---|---|---|---|---|
| Call | 0,20-0,35 | 273 | +12,3% | 13,5% | 0,95% |
| Call | 0,35-0,50 | 205 | +3,4% | 7,2% | 0,63% |
| Call | 0,50-0,65 | 362 | +1,4% | 3,4% | 0,43% |
| Put | 0,20-0,35 | 476 | −7,0% | 10,8% | 0,77% |
| Put | 0,35-0,50 | 361 | −3,6% | 5,6% | 0,58% |
| Put | 0,50-0,65 | 173 | −3,0% | 4,3% | 2,84% |

Totale: errore mediano −0,4%, errore assoluto mediano 6,8%. Le opzioni vicine al denaro (quelle
comprate dal sistema) sono prezzate entro pochi punti; le call fuori dal denaro (gamba venduta
degli spread rialzisti) sono sopravvalutate di circa il 12%, le put fuori dal denaro sottovalutate
di circa il 7%. **Attenzione:** rapporto IV/VIX, sorriso e spread sono stati stimati su queste
stesse quotazioni, quindi questo controllo è in campione e misura la forma del modello, non la sua
capacità di prevedere prezzi in altri anni.

## Limiti

1. **Catene sintetiche.** Niente catene storiche reali (a pagamento: ThetaData, ORATS, Massive).
   Il modello non riproduce i picchi di IV prima delle trimestrali, i salti del sorriso nei crolli,
   la liquidità reale dei singoli strike.
2. **Agenti non ricostruibili sul passato.** Fondamentali SEC (il codice è point-in-time, ma
   data.sec.gov non era raggiungibile da questo ambiente), StockTwits e TradingAgents (LLM:
   contaminato dal senno di poi e costoso). Vanno valutati in avanti: il bot salva i loro report
   ogni giorno.
3. **Dividendi.** Si usano prezzi aggiustati per i dividendi con opzioni prezzate a dividendo zero.
4. **Tassi.** Medie annue approssimate dei T-bill a 3 mesi; il contante fermo non rende interessi.
5. **Capitale.** Con il 2% per posizione una call SPY a 45 giorni (1.000-2.000 $) richiede circa
   100.000 $. Con capitali piccoli servono rischi per posizione molto più alti o solo spread.

## Prossimi passi sensati

1. Backtest con catene reali di SPY su almeno 3-5 anni (ThetaData da 40 $/mese) prima di altro.
2. Bot in simulazione ogni giorno per 3-6 mesi con tutti gli agenti attivi (SEC, StockTwits,
   eventualmente TradingAgents) per misurare se aggiungono qualcosa al solo agente tecnico.
3. Conto demo IBKR solo dopo i punti 1 e 2.
