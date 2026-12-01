# AT Trading FX Analyzer – Audit pro intraday obchodování

*Stav k 2026-12-01. Jen výzkum: žádná změna produkčního kódu, dat ani databáze. Skripty: `research/intraday/`.*

## 1. Verdikt

**Analyzer nedává intraday směr.** Na 2 letech dat (28 párů, 503 obchodních dní) nemá skóre páru, conviction, ani jednotlivé složky statisticky prokazatelný vztah k tomu, kterým směrem se pár bude v dalším dni hýbat mezi 08:00 a 20:00 UTC. Hit rate je všude kolem 50 %, výnos kolem nuly.

**Co ale měřitelně funguje:**
1. **Kalendář říká, KDE se bude hýbat** (rozsah +24 % u páru s High událostí obou měn proti dni bez události).
2. **Překvapení v kalendáři (actual vs forecast) predikuje směr H4 svíčky s událostí** (65 % úspěšnost, t = 9,2), ale to je pohyb v okně zveřejnění, ne vstup, který lze po zveřejnění ještě chytit (viz 4.4).
3. **Analyzer jako mapa kontextu** (kdo je silný, kdo slabý, co přijde dnes): praktická hodnota, ne statistický edge.

Z toho plyne postup v kapitole 5: směr vstupu určuje cena a struktura (SMC), Analyzer určuje **kde a kdy** se dívat a **čeho se vyvarovat**.

## 2. Co jsem měřil a jak (aby šlo výsledky posoudit)

| | |
|---|---|
| Skóre | denní skóre měn a 8 složek (fund_data, policy, yield, cot, sent, season, oil, risk): `calibration_replay.json` (replay skutečného `engine.js`, 2024-05-27 → 2026-08-03) a od 2026-08-04 živé snímky `engine_hist.json` |
| Ceny | H4 OHLC 28 párů, `data/research/ohlc/`, 2024-11-15 → 2026-11-13 |
| Pravidlo bez look-ahead | skóre dne X určuje bias pro **následující** obchodní den |
| Skóre páru | skóre základní měny minus skóre kotované měny, bias = znaménko |
| Okna | A = 08:00 → 20:00 UTC (Londýn + NY), B = celý den (obsahuje Asii, jen pro kontrolu), C = 12:00 → 20:00 |
| Jednotka | výnos v násobcích denního ATR(14) páru, ve směru biasu (R) |
| Statistika | t-statistika přes **dny** (průměr napříč páry za den), protože 28 párů je silně provázaných (8 měn); poloviny vzorku pro stabilitu; BH korekce u 28 párů |

**Omezení (důležitá):**
- H4 svíčky jsou hrubé: nelze měřit vstupy na M15/H1 ani reakci v minutách po zprávě.
- Retail sentiment ve skóre je 0 před 2026-06-22 a `retail_hist.json` má historii jen od října 2026: **retail jsem na intraday otestovat nemohl** (≈ 4 týdny překryvu).
- Kalendářní actual hodnoty v replay před 2026-06-19 jsou finální (revidované), ne první otisk: fundamentální složky v replay mohou být lehce optimistické. Zkresluje to směrem k nalezení edge, takže absence edge je silnější zjištění.
- Spreadové náklady odhadnuty (1 pip majors, 2 pipy crossy): medián ≈ 2 % denního ATR na vstup.
- Test na horizontu 1–5 dní navíc zopakoval dřívější nález z `calibration_replay`: profit factor < 1.

## 3. Výsledky: směr (08–20 UTC ve směru biasu)

### 3.1 Skóre páru
| | n | R (ATR) | t | hit |
|---|---|---|---|---|
| všechny páry | 14 012 | −0,004 | −0,7 | 49,6 % |
| 1. polovina / 2. polovina | | −0,010 / +0,001 | −1,1 / +0,1 | 48,8 / 50,4 % |
| \|diff\| < 1 | 6 482 | +0,002 | +0,3 | 49,6 % |
| 1–2 | 4 661 | −0,003 | −0,3 | 50,6 % |
| 2–3 | 2 021 | −0,025 | −1,6 | 48,3 % |
| 3–4 | 594 | +0,016 | +0,7 | 50,8 % |
| **4+** | 215 | **−0,068** | −1,8 | **43,7 %** |

Vyšší skóre neznamená vyšší pravděpodobnost. Extrém (4+) vychází spíš proti směru (neprůkazně, n = 215).

### 3.2 Konfluence (kolik složek z 8 souhlasí s diffem)
Net shoda −2 až +5: všude hit 47–52 %, R ±0,04, žádný trend. Víc souhlasících složek **nezvyšuje** šanci. (Dnes používaný conviction tedy není intraday potvrzení.)

### 3.3 Jednotlivé složky (výnos ve směru složky, \|složka\| > 0,15)
| Složka | n | R | t | hit | 1. / 2. polovina |
|---|---|---|---|---|---|
| fund_data | 9 798 | −0,007 | −0,8 | 48,1 % | −0,015 / +0,001 |
| policy | 7 462 | −0,013 | −1,2 | 47,8 % | −0,009 / −0,017 |
| **yield** | 9 511 | **+0,019** | **+1,7** | **53,4 %** | +0,003 / +0,034 |
| cot | 12 353 | 0,000 | 0,0 | 51,2 % | −0,007 / +0,008 |
| oil | 5 399 | −0,007 | −0,6 | 48,2 % | +0,022 / −0,033 |
| risk | 7 181 | −0,013 | −1,7 | 48,3 % | −0,011 / −0,016 |
| sent | 75 | +0,088 | +1,7 | 56,0 % | n příliš malé |

Jediný stopový signál: **yield**, p ≈ 0,08 bez korekce na 8 složek (po korekci nevýznamné), zlepšuje se v 2026 (2026Q2–Q4 +0,04 až +0,07). Berte jako hypotézu k dalšímu sledování, ne jako pravidlo.

### 3.4 Další pokusy o „potvrzení“
| Test | Výsledek |
|---|---|
| Asie (00–08) ve směru biasu → pokračuje Londýn+NY? | R −0,005 (t −0,4), hit 50,4 %: ne |
| Asie proti biasu → návrat k biasu? | R −0,012 (t −1,1): ne |
| První londýnský H4 bar (08–12) ve směru biasu → 12–20 | R −0,007 (t −0,7): ne; ani s pohybem > 0,25 ATR |
| Rychlost skóre (změna diffu za 5 dní, \|d5\| ≥ 1,5) | R −0,005 (t −0,4), hit 46,7 %: ne |
| Konkrétní páry (28 testů, BH) | nejlepší GBPJPY −0,045 (q = 0,64): žádný pár nepřežije korekci |
| Rizikové páry long podle VIX (nízký/vysoký) | R +0,035 / −0,004, t ≈ +1: nevýznamné |
| Horizont 1 / 3 / 5 dní, \|diff\| ≥ 2 | R −0,028 / −0,047 / **−0,129** (t −3,2): bias je při týdenním držení spíš proti |

## 4. Výsledky: co funguje

### 4.1 Kalendář určuje volatilitu
Rozsah 08–20 UTC vůči ATR(14) (kalendář od 2025-02):

| Pár | průměr rozsahu / ATR |
|---|---|
| žádná High událost měn páru | 0,81 |
| jedna měna má High událost | 0,91 |
| obě měny mají High událost | 1,00 |

### 4.2 Kdy se hýbe (průměrný podíl denního rozsahu podle H4 baru, UTC)
00–04: 15,6 % · 04–08: 15,7 % · 08–12: 17,1 % · **12–16: 22,2 %** · 16–20: 14,6 % · 20–24: 14,7 %.
Nejvíc pohybu je v bloku **12–16 UTC (14–18 Praha)**: překryv Londýn/NY a americká data.

### 4.3 Kde se hýbe (součet 6 H4 barů, pipy)
Nejpohyblivější: GBPNZD ≈ 377, GBPJPY ≈ 358, EURNZD ≈ 320, GBPAUD ≈ 320, CHFJPY ≈ 307, EURJPY ≈ 286, USDJPY ≈ 281. Nejméně: EURCHF ≈ 123, AUDUSD ≈ 123, NZDCHF ≈ 122, NZDUSD ≈ 109, **EURGBP ≈ 85**.
Spread jako % ATR: medián ≈ 2 %, USDJPY ≈ 0,8 %, EURGBP ≈ 5,7 %. Na úzkých párech spread sežere nepoměrně víc.

### 4.4 Překvapení v kalendáři a směr (actual vs forecast, High, číselné; 679 událostí)
| | událostí | R (H4 rozsahy) | t | hit |
|---|---|---|---|---|
| H4 bar s událostí | 679 | **+0,356** | **+9,2** | **65 %** |
| následující H4 bar | 679 | +0,019 | +0,8 | 52 % |

Silné: CPI (n = 103) hit 80 %, Unemployment Rate 77 %, Employment Change 74 %, Non-Farm 74 % (R +1,15), AUD události 78 %, NZD 79 %. Slabé nebo nulové: Unemployment Claims 47 %, Retail Sales 57 % (R +0,05), PMI 56–62 %, EUR 61 % (n = 41, t +1,1).

**Pozor, co to znamená:** pohyb se děje v H4 svíčce se zprávou a už **další svíčka nic nepřidá** (+0,019). Edge tedy leží v prvních minutách po zveřejnění. Z H4 dat nelze změřit, kolik z toho je ještě k dispozici člověku po zveřejnění. K tomu je potřeba M1/M5 data kolem událostí.

## 5. Použitelný postup pro intraday s Analyzerem

**Princip:** Analyzer = mapa a filtr, **ne** spoušť. Vstup určuje cena/struktura (SMC), ne skóre.

### Ráno (5 minut, 07:30–08:00 Praha)
1. Spusť `rano` (ranní analýza) nebo otevři Analyzer. Zapiš 2 nejsilnější a 2 nejslabší měny a **jestli jsou data čerstvá**.
2. **Kalendář dne:** vypiš High události a jejich čas. Pár, kde mají **obě** měny High událost dnes, má o ~24 % větší rozsah. To je kandidát na pohyb (ne na směr).
3. **Pár vybírej podle rozsahu a nákladů:** raději GBPJPY, GBPNZD, GBPAUD, EURJPY, USDJPY než EURGBP, EURCHF, NZDUSD (spread jako podíl ATR je víc než 2× vyšší na úzkých párech).
4. **Směr:** pokud se silná a slabá měna z Analyzeru shodují s tím, co vidíš v ceně (struktura, sweep, pullback do zóny), je to *kontext*, nic víc. Pokud si **neodpovídají, nevstupuj proti ceně kvůli skóre.**
5. Co **nepoužívat jako důvod**: vysoké skóre ani vysoký conviction (nezvyšují hit rate), \|diff\| 4+ (v datech spíš vyčerpání), rychlost skóre.

### Okno
- Nejvíc pohybu je **14:00–18:00 Praha**. Londýnský vstup (09:00 Praha) je v datech nejlepší jako *příprava*, ne jako okno s největším pohybem.
- **Před High událostí** (±15 min) nevstupovat, pokud nemáš plán na zprávu.

### Zprávy
- Kalendář dává směr jen **v okamžiku zveřejnění**. Nehonit pohyb po zprávě (následující H4 bar: 52 % hit, R +0,02). Pokud obchoduješ zprávu, je to na M1/M5 a hned.
- Důvěryhodnější jsou **CPI, zaměstnanost (Unemployment Rate, Employment Change, NFP)**. Retail Sales, PMI a Unemployment Claims jsou v datech slabé.

### Riziko
- Stop a cíl v násobcích ATR (ne v pipech): spread je ≈ 2 % ATR, takže cíl pod ~0,5 ATR nedává smysl.
- Při rozsahu 85 pipů (EURGBP) vs. 377 pipů (GBPNZD) musí velikost pozice odpovídat ATR páru, ne stejné vzdálenosti stopu.

## 6. Co z toho plyne pro vývoj Analyzeru (návrhy, nic neprovedeno)
1. **Přestat prezentovat skóre/conviction jako intraday potvrzení.** Zobrazit raději: dnešní High události po měnách, očekávaný rozsah (ATR) a spread v % ATR.
2. **Přidat „překvapení“ (actual − forecast) do intraday pohledu** s označením spolehlivé rodiny událostí (CPI, zaměstnanost).
3. **Sbírat 5minutová/hodinová data kolem událostí** a retail s časovou značkou: po 3–6 měsících lze změřit, co lze chytit po zveřejnění a jestli retail extrém funguje intraday.
4. **Sledovat yield složku** jako kandidáta na potvrzení (p ≈ 0,08, zlepšuje se); znovu otestovat po dalším půlroce dat.

## 7. Co jsem neověřil
Retail sentiment (málo dat), intraday vstupy na M15/H1, reakci v minutách po zprávě, vliv slippage, a zda výsledky platí na delším vzorku než 2 roky. Číslo „65 % hit“ u zpráv je pro H4 svíčku s událostí, ne pro obchod po zveřejnění.

*Analyzer není finanční poradenství. Výsledky jsou historické a nezaručují budoucí výnos.*
