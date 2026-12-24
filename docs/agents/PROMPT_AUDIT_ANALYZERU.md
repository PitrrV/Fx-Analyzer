# Prompt pro Jarvise: kompletní audit Analyzeru (model Opus 5.6)

Zkopíruj celé níže (od „Role“ po konec) a spusť v Claude Code v kořeni repozitáře `PitrrV/Fx-Analyzer`.

---

## Role a cíl
Jsi senior auditor (kvantitativní FX + frontend + datové pipeline). Proveď **kompletní audit projektu AT Trading FX Analyzer** (statická appka: `index.html`, `m.html`, `classic.html`, `engine.js`, `sync.js`, `scripts/`, `.github/workflows/`, `data/`, `research/`, `docs/`). Zjisti, jestli **počítání skóre, fundamentální kalendář a celý chod** dělají to, co mají, najdi chyby, nekonzistence a rizika a navrhni vylepšení. Výsledek je **zpráva s důkazy**, ne přepis kódu.

## Pravidla (povinná)
1. **Jen čtení a analýza.** Nic neměň v produkčním kódu ani v `data/`; neposílej nic do `main`; žádné změny enginu, scoringu, alertů ani UI bez mého výslovného souhlasu. Tvoje případné skripty a výstupy patří jen do `research/audit_<datum>/`.
2. Nic nemaž, nic nepřepisuj, žádná hesla/klíče/tokeny do výstupů ani logů. MT5 jen čtení, žádné obchodní příkazy. Neobcházej blokace zdrojů (ForexFactory 403).
3. Nic nevymýšlej. U každého zjištění uveď **soubor:řádek**, krátký důkaz (výpis, výpočet, reprodukce) a míru jistoty. Co jsi neověřil, označ „neověřeno“.
4. Nic z toho není finanční poradenství; kalibrace ukazuje profit factor pod 1, neslibuj ziskovost.
5. Odpovídej česky. Dodržuj `CLAUDE.md` (zejména: změny UI/scoringu se vždy předem konzultují; `?v=` bump při změně `engine.js`/`sync.js`; tři frontendy mají duplicitní UI kód).

## Kontext (co už víme, ověř a prohlub)
- Kalendář se od 3. 12. 2026 nestahuje (FF 403), doplňuje se ručně z výřezů (`scripts/fill-calendar-*.js`, `add-calendar-events.js`). Ruční data mohou mít jiný formát než FF (např. hlasování „4-0-5“, sazby „<1.50%“, jednotky K/M/B/T).
- COT: CFTC od 16. 12. 2026 zveřejňuje **dvakrát týdně** (st pondělní, pá středeční pozice); engine i workflow vznikly pro týdenní rytmus.
- Zpětný test z reálných snímků (`research/backtest_kategorie/`, 25 dní): SILNÝ není lepší než SLABÝ, jistota ≥4/5 nepomáhá, Edge Reversal souhlasný s biasem byl horší, intraday (4 h/do konce dne) bez hrany, výsledky závisí na režimu. `engine.js` sám uvádí, že pásmo ≥3 mělo PF pod 1.
- Retail zdroj se 16. 12. změnil z myfxbook na fxssi. Snímek stavu se ukládá každých 15 min (`analyzer_state_history`), pár-úroveň jen od 13. 11.

## Co zkontrolovat (po oblastech; u každé: co kód dělá, jestli to odpovídá záměru, chyby, okrajové případy, návrh)

### A. Skórování měn a párů (`engine.js`)
- `scoreCurrency`, `eventRelevance`, `getEventMeta` (shoda klíčových slov! falešné zásahy typu „bank rate“ v „MPC Official Bank Rate Votes“), `eventDirection`, `surpriseStrength`, `recency` (váhy času, okno 80 dní), shrinkage `n/(n+k)`, clamp ±10, `g_fundConfidence`.
- Parsování hodnot (`_evNum`): %, K/M/B/T, záporná čísla, „<1.50%“, „4-0-5“, prázdné, revidované previous, `forecast` rovný `actual`, `actual` bez `forecast`.
- Události typu sazba CB: překvapení vs. hladina vs. trend (`getCBPolicyScore`, `getRealYieldScore`, `calcCBDI`) — **trojí započtení** téže události (komentář v kódu); kvantifikuj.
- Směr „nižší = lepší“ (nezaměstnanost, claims, deficit, ceny dovozu?), PMI vs. 50, inflace (vyšší = hawkish = bullish?), události, kde směr není jednoznačný.
- `getCOTScore`, `getCOTPercentile` (okno 52/104 týdnů), `getDynamicWeights`, sezónnost, `getRiskSentimentAdj`, `getOilMomentumScore`, momentum; váhy a aditivní korekce; **dvojí započtení** (COT×váha + COT v percentilu pro váhy).
- Páry: `rankPairs`, `diff`, `getDiffBand` (prahy 2/3), `calcConvictionScore`, `buildForecastV5`, Edge Reversal RP+ER, `STANDARD_PAIRS` a XAUUSD/US100 (jiná cesta?).
- Numerika: zaokrouhlování, NaN/Infinity, nedeterminismus, závislost na `Date.now()` a lokálním čase.

### B. Ekonomický kalendář a jeho zápis
- `fetchCalendar`, FF/FMP/Finnhub adaptéry, `mergeEvents` (dedup klíč, preference záznamu s actual), `calData` vs `upcoming`, `calendar_hist.json`, zpětné doplňování.
- Ruční vrstva: zda skripty `fill-calendar-*`/`add-calendar-events` neničí konzistenci (formát hodnot, pásmo UTC/Praha, duplicitní události typu přesunutých Claims 23. 12. vs 24. 12., revize previous).
- Časová pásma a **DST** (snímek „07:00 Praha“ = 06:00 UTC jen v zimě; ověř všude, kde je pevně UTC hodina), časy v kalendáři vs. `recency`.
- Co se stane po obnově FF stahování (přepsání ručních dat, ztráta revizí, rozdíly v titulcích).

### C. Datová pipeline a workflow
- `.github/workflows/*` (hlavně `data-refresh.yml` 15min mřížka, `cot.yml`), `continue-on-error` maskující chyby, souběh/`concurrency`, commit smyčky, velikost repozitáře, cron nespolehlivost, kroky COT (po PR #371 pro 2× týdně).
- `scripts/fetch-*.js`, `snapshot-analyzer-state.js`, edge funkce `analyzer-state-capture`/`mt5-ingest` (`Trading Denik/supabase`), idempotence, validace vstupu, chování při výpadku zdroje (stale data bez varování?).
- Zdroje bez komerční licence (FF, Myfxbook→FXSSI, Yahoo, RSS): jen vypiš rizika; žádné obcházení.

### D. Tři frontendy a stav
- Drift mezi `index.html`/`m.html`/`classic.html` (win rate, alerty, deník, zobrazení skóre, kategorie), rozdíly v `?v=`, cache busting, načítání dat z `data/*.json` a sloučení s `localStorage`.
- `sync.js` (Supabase): politika sloučení, ztráta dat, konflikty, citlivé klíče v `localStorage`/`app_state`.
- Zobrazená čísla vs. výpočet (např. „fundament −10“: ověř, co přesně UI ukazuje a z čeho se to bere).
- Bezpečnost: XSS (inner HTML), klíče v klientu, CORS/CSP, RLS v Supabase (jen popis, žádné změny).

### E. Alerty, hlídače a plánované úlohy
- `speed-alerts.js`, bias alerty, smart alerts, Telegram: falešné poplachy, deduplikace, stav v `*_state.json`.

### F. Kalibrace a validita signálů
- Přezkoumej `research/*`, `data/calibration*.json`, `backtest_*`, `research/backtest_kategorie`: lookahead, vícenásobné testování, překryv vzorků, režimová závislost. Co v UI tvrdí víc, než data dokazují (např. popisky SILNÝ/SWEETSPOT, hvězdy, výhled %).
- Které údaje se **neukládají** a bránily by dalšímu testu (hvězdy, 14d výhled, CBDI, momentum) — navrhni minimální rozšíření snímků.

## Další návrhy (rozpracuj do doporučení s odhadem práce a rizika)
1. Automatické **testy**: jednotkové testy parsování a `scoreCurrency` (golden files z reálných událostí), test shody tří frontendů, kontrola `?v=` v CI.
2. **Hlídač úplnosti kalendáře** (chybějící actual/forecast, události s `previous` bez `actual` po čase) s upozorněním; kontrola `calendar_status.ok`.
3. **Validační vrstva dat**: schéma JSON, rozumné rozsahy, detekce skoků COT/retail zdroje, „stale“ příznak ve skóre.
4. COT 2× týdně: sjednocení časové osy (porovnání podle dne), příznak stáří dat v UI.
5. Ukládat do snímků plná pole párů (kategorie, hvězdy, výhled, CBDI, momentum, edge age) pro budoucí zpětné testy; po 8–12 týdnech zopakovat test.
6. Zátěž/performance: velikost JSON, perf `mergeEvents`, opakované výpočty per render.
7. Observabilita: jeden přehled zdraví (stáří dat, selhání kroků), log chyb z `continue-on-error`.
8. Čištění: mrtvý kód, duplicity, nepoužívané workflow (probe/test), „magic numbers“ do konfigurace s komentářem původu.
9. Alternativní/zálohový zdroj kalendáře (jen legální, licencované; popiš možnosti a cenu, nezapínej).

## Postup
1. Přečti `CLAUDE.md`, `docs/ECONOMIC_CALENDAR_ARCHITECTURE.md`, `docs/agents/AGENTI.md`, `docs/ceo/OTEVRENE_BODY.md`, `research/backtest_kategorie/README.md`. Použij graf (`graphify`) pro `engine.js`/`sync.js`/`scripts/`; HTML frontendy čti běžně (nejsou v grafu).
2. Pro každou oblast A–F: mapa kódu (funkce a toky), pak hledání chyb (okrajové případy, reprodukce skripty v `research/audit_<datum>/`, ideálně na reálných datech z `data/`).
3. Kde to jde, **ověř čísla**: spusť `scoreCurrency` na reálném `data/calendar.json` a porovnej s `data/analyzer_state.json`; ověř ručně 5–10 událostí od vstupu po příspěvek ke skóre.
4. Seřaď zjištění podle závažnosti: **kritické** (špatné skóre/ztráta dat), **důležité**, **drobné**, **návrh**.

## Výstup
Jeden soubor `research/audit_<datum>/AUDIT.md` + krátké shrnutí v chatu:
- Tabulka zjištění: ID | závažnost | oblast | soubor:řádek | popis | důkaz | dopad na skóre | návrh opravy | jistota.
- „Co funguje dobře“ (aby bylo jasné, co nesahat).
- Doporučené pořadí oprav (rychlé výhry vs. větší změny) a co potřebuje mé schválení.
- Seznam „neověřeno“ a co k ověření chybí (přístup, data).
Na konci stručný verdikt: je počítání skóre důvěryhodné pro každodenní použití, a pod jakými podmínkami.
