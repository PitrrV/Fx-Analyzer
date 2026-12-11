# Open Interest (CME futures) jako doplněk COT — výzkum

Nemění produkční kód. Skript `oi_test.py`, výsledky `results.json`. Spuštění: `python3 -I research/cot_oi/oi_test.py`.

**Data:** `data/research/cot_tff.json` (týdenní OI hlavního CME kontraktu, 2006–7/2026, 7 měn vs USD), ceny `data/fx_daily`.
**Metoda:** vstup v pátek po úterních datech, výnos měny vs USD za 1/4/8 týdnů; minulý pohyb ceny a změna OI za 4 týdny, percentil OI a LV za 156 týdnů (jen minulost). t-stat zjednodušený (n/h).

| Pravidlo | h | n | hit % | průměr % | t |
|---|---|---|---|---|---|
| Samotné momentum 4 t (kontrola) | 8 t | 5434 | 48,8 | −0,02 | −0,12 |
| Trend potvrzený rostoucím OI (>+5 %) → pokračování | 8 t | 2133 | 50,9 | +0,08 | 0,41 |
| Trend s klesajícím OI (<−5 %) → obrat | 4 t | 1766 | 52,7 | +0,08 | 0,69 |
| Trend s klesajícím OI (<−5 %) → obrat | 8 t | 1766 | 54,0 | +0,23 | 1,05 |
| LV extrém + vysoký OI (≥80. perc.) → kontrarián | 8 t | 736 | 53,8 | 0,00 | −0,01 |
| LV extrém + nízký OI (≤20. perc.) → kontrarián | 8 t | 187 | 40,1 | −0,47 | −0,71 |

Podobdobí pro „klesající OI → obrat“ (8 t): 2009–14 53,2 %, 2015–20 51,7 %, 2021+ 57,7 % — stejné znaménko ve všech třech, ale slabé.

## Závěr
- Žádné pravidlo není statisticky průkazné (|t| ≤ 1,05).
- „Trend potvrzený OI“ (klasické pravidlo) nefunguje — ani samotné momentum nemá hranu.
- Jediná konzistentní stopa: **trend, během kterého OI klesá, se spíš obrací** (54 % na 8 týdnech, ve všech obdobích nad 50 %). Hrana je malá a v rozsahu náhody; vhodná nanejvýš jako informační kontext, ne do skóre.
- Kombinace s LV extrémy nepřidává nic (squeeze hypotéza se nepotvrdila).
- Omezení: týdenní data, jen futures (malá část FX trhu), rollover kolem expirací, bez nákladů. Není to poradenství.
