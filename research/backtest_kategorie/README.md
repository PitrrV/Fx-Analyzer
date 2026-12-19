# Zpětný test kategorií signálů (SILNÝ / SWEETSPOT / SLABÝ, Edge Reversal, RP…) — z toho, co Analyzer ukazoval tehdy

**Jen výzkum, hypotézy, ne finanční poradenství. Žádný produkční kód se nemění.**

## Co je v datech
- `raw.csv` — 700 řádků = 25 obchodních dnů (16. 11.–18. 12. 2026) × 28 párů. Bias, skóre (`score` = |diff|), jistota (`conviction` x/5), Edge Reversal (typ, souhlas s biasem, stáří), skóre a COT percentil obou měn, retail L/S, VIX jsou **skutečné hodnoty ze snímku ~05:46 UTC** (git historie `data/analyzer_state.json`, viz `extract_snapshots.sh`) → žádný lookahead v biasu.
- `summary.csv` — všechny tabulky (n, průměr v ATR a pipech, hit rate, medián, PF, 95% bootstrap CI po dnech, týdny v plusu, `reliable`=0 když n<30).
- `oos.csv` — první polovina (do 1. 12.) vs druhá (od 2. 12.).
- `build_dataset.py`, `analyze.py`, `extract_snapshots.sh` — reprodukce. H1 ceny: `data/research/ohlc_h1` (Yahoo 60m, workflow `research-ohlc.yml`).
- Vstup = open H1 baru 06:00 UTC, spread odečten 1× (JPY 2 pipy, ostatní 1,5). Horizonty: `h4` (+4 h), `eod` (22:00 UTC), `d1/d3/d5` (06:00 UTC n-tého dalšího obchodního dne). MFE/MAE ve směru biasu. Jednotky: pipy a násobky ATR(14) D1 (jen dny před vstupem).

## Co v zadání NEBYLO dostupné (a proč)
- **Historie snímků jen od 13. 11.** (dřív se pár-úroveň neukládala). Rekonstrukce dřívějších párů ze skóre měn (`engine_hist.json`, od 11. 7.) je možná jen pro score/kategorii, ale ne pro jistotu a Edge Reversal; neudělal jsem ji, ať se nemíchají dva typy dat.
- **Neuloženo, nelze zpětně přesně obnovit:** hvězdy (0–5), 14d výhled %, CBDI, přesná definice „momentum potvrzuje“ a bias_flip_36h. Náhrady: hvězdy → `conviction`; momentum → znaménko 5d pohybu z D1 close vs. bias (aproximace); flip → změna biasu oproti předchozímu snímku (`flip_1d`). Výhled ≥60 % se netestoval. High eventy dne = plánované High události base/quote měny 06–22 UTC (MISS/BEAT by byl lookahead).
- **XAUUSD chybí** (Yahoo pro H1 zlata nevrátil data). Pár `rp_pos_10d`/`er` jsou z D1 close do předchozího dne + vstupní cena (aproximace definice aplikace).
- Kategorie podle `BAND_THRESHOLDS` v `engine.js`: <2 SLABÝ, 2–3 SWEETSPOT, ≥3 SILNÝ.

## Hlavní zjištění (25 dní, ~5 týdnů, jediný tržní režim → hypotézy)
1. **Nic není průkazné.** Vzorek má 700 řádků, ale jen **25 nezávislých dnů** (páry ve stejný den se hýbou spolu — společný faktor dolar). Bootstrap po dnech dává u většiny buněk CI přes nulu.
2. **Horizonty:** pro všechny signály dohromady je průměr po spreadu **h4 −0,04 ATR (hit 47 %)**, **eod 0,00**, **d1 +0,01**, **d3 +0,09**, **d5 +0,15 ATR (hit 57 %, CI −0,03…+0,34)**. Tj. intraday (4 h i do konce dne) je v nule či mírně záporně, zisk (pokud nějaký) přichází až po dnech — to **sedí s tvým týdenním pozorováním** (swing > intraday), ale statisticky je to na hraně a opírá se o 4 týdny.
3. **Kategorie:** **SILNÝ nefunguje lépe** než ostatní — je to nejhorší (d5 −0,19 ATR, n=68), SWEETSPOT kolem nuly, **SLABÝ nejlepší** (d5 +0,27 ATR, hit 61 %, CI +0,10…+0,45, n=394 — jediná buňka s CI nad nulou u d3/d5, ale závisí na režimu viz bod 7). To je ve shodě s poznámkou v `engine.js` (pásmo ≥3 mělo PF pod 1).
4. **Edge Reversal:** když signál **souhlasí s biasem**, bylo to **horší** (d3 −0,29, d5 −0,38 ATR, hit 34–39 %, n=50–61); když je **proti biasu**, výsledky byly kladné (d3 +0,27, hit 64 %, CI +0,01…+0,50). Stáří 0–1 vs 2–5 dní: u souhlasných bez rozdílu (obojí záporné), u protivných 2–5 d nejlepší (d5 +0,66, n=39). Pozor: souhlasných je málo a jde o jinou věc než „edge v den signálu“ (viz `research/reversal`).
5. **Kombinace:** SILNÝ + jistota ≥3/5 (n=77–87) ≈ SILNÝ, nic navíc; SILNÝ + jistota ≥4/5 je horší (d3 −0,37, d5 −0,59, CI u d3 jen těsně přes 0). SWEETSPOT + edge souhlasí: n=23 (nespolehlivé), d3 −0,72. SILNÝ **s** High eventem dne vyšel lépe než bez eventu (d5 +0,92 vs −0,51), ale n=15–26 (nespolehlivé).
6. **Pravidlo „short v premiu, long v discountu“ se NEPOTVRDILO** — spíš naopak: „BUY v discountu (rp<40)“ je záporné (eod −0,14, d3 −0,24), nejlépe vychází „SELL v discountu“ (d3 +0,29, hit 64 %) a „BUY v premiu“. Souhrn pravidla: ANO d3 −0,16 vs NE d3 +0,19 ATR. Vysvětlení v tomto vzorku: trendové pokračování (pohyb pokračoval dál), nikoli návrat do rozpětí.
7. **Režimová závislost / out-of-sample:** výsledky se mezi polovinami **otáčejí**: SILNÝ d3 −0,37 (do 1. 12.) → **+0,48** (od 2. 12.); SWEETSPOT d3 −0,26 → +0,40; jistota ≥4/5 d3 −0,65 → +0,45. Průměr d3 podle dne vstupu skáče z −0,59 (23.–24. 11.) na +0,57…+0,67 (8.–10. 12.). Pravidla vybraná na první polovině by na druhé polovině selhala. **Žádné pravidlo nelze z těchto dat doporučit** jako stabilní.

## Doporučení (nízká jistota)
- Pro **horizont** je z dat jediná konzistentní věc: držet signál **dny, ne hodiny** — intraday (do 4 h / do konce dne) je po spreadu bez hrany (hit 46–50 %). Ber to jako hypotézu k ověření na delším vzorku.
- **Nesázet na kategorii SILNÝ ani na vyšší jistotu** jako na filtr kvality; v tomto vzorku nepomáhají.
- Pro spolehlivý závěr je třeba **60+ dní a víc režimů**. Snímky se ukládají každých 15 min, takže se test dá po 8–12 týdnech zopakovat stejnými skripty (doporučuji znovu ~ konec února 2027). Chybějící pole (hvězdy, výhled, CBDI, momentum) by se musela začít ukládat do snímků — to je změna `scripts/snapshot-analyzer-state.js` a před ní se ptám.
