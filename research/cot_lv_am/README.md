# COT: LV (Leveraged Funds) vs AM (Asset Managers) pro swing

Výzkum, nemění produkční kód. Skript `lv_vs_am.py`, výsledky `results.json`. Spuštění: `python3 -I research/cot_lv_am/lv_vs_am.py`.

**Data:** `data/research/cot_tff.json` (týdenní TFF COT 2006–07/2026, hlavní trh CME pro EUR, GBP, JPY, CHF, AUD, NZD, CAD), ceny `data/fx_daily/*` (výnos měny vs USD).
**Metoda:** net pozice / open interest -> percentil za posledních 156 týdnů (jen minulost) -> signál. Vstup v pátek po úterních datech (zveřejnění), výnos za 1/4/8 týdnů. n_eff pro t-stat ~ n/h (překryv oken). Podobdobí 2009–14, 2015–20, 2021–dnes.

## Výsledky (celé období, ve směru signálu)
| Pravidlo | h | n | hit | průměr % | t |
|---|---|---|---|---|---|
| LV kontrarián extrém (pct ≥85 / ≤15) | 1 t | 1721 | 49,6 | -0,002 | -0,05 |
| | 4 t | 1721 | 51,5 | 0,023 | 0,19 |
| | 8 t | 1721 | 50,4 | -0,067 | -0,29 |
| AM kontrarián extrém | 1 t | 2446 | 50,5 | 0,014 | 0,54 |
| | 4 t | 2446 | 51,9 | 0,052 | 0,54 |
| | 8 t | 2446 | 53,4 | 0,147 | 0,82 |
| AM kontrarián silný extrém (≥95 / ≤5) | 8 t | 1212 | 54,1 | 0,133 | 0,53 |
| LV extrém + AM proti | 4 t | 627 | 52,0 | 0,033 | 0,17 |
| LV extrém + AM stejně | 4 t | 1094 | 51,2 | 0,017 | 0,12 |
| LV změna za 4 t (trend) | 1 t | 5434 | 48,7 | -0,035 | -2,04 |

Podobdobí (AM kontrarián extrém, 8 t): 2009–14 50,3 % (t -0,4), 2015–20 51,0 % (t 0,03), 2021–dnes 59,8 % (t 1,96, n=728).
Podobdobí (LV kontrarián extrém, 4 t): 2009–14 49,4 %, 2015–20 49,6 %, 2021–dnes 55,5 % (t 1,32).

## Závěr
- **Žádné pravidlo není statisticky průkazné** (kromě slabě záporného „LV trend změny“, t -2,04, ale po korekci na mnohonásobné testy nevýznamné).
- **LV:** extrém jako kontrarián signál nefunguje (hit ≈50 %). Standardní teze „extrém LV = obrat“ se v těchto datech nepotvrdila.
- **AM:** kontrarián extrém má nejlepší čísla (53 až 54 % na 8 týdnech), ale vychází to hlavně z let 2021–dnes (t 1,96, hraniční); v předchozích obdobích ≈50 %. Při počtu testovaných kombinací (2 skupiny × 4 pravidla × 3 horizonty × 3 období) je to v rozsahu náhody.
- Kombinace LV+AM (shoda/rozpor) nepřidává nic.
- **Praktické:** COT zůstává kontext, ne spouštěč. Pokud by se mělo něco sledovat, je to AM extrém na delším horizontu (4 až 8 týdnů) a ověřit ho na dalších datech (out-of-sample), ne LV.

## Omezení
- Jen 7 měn vs USD, jeden hlavní trh; nezapočítány swapy a náklady (spread, swap).
- Překryv oken nafukuje n; t-stat je zjednodušený (n/h), ne plné Newey-West.
- COT data v souboru končí 7/2026; poslední týdny nejsou zahrnuty.
- Nic z toho není poradenství ani slib ziskovosti.
