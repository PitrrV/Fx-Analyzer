# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"AT Trading FX Command Center" — a fundamental FX-bias analyzer. It scores currencies from
economic-calendar events, COT (CFTC) positioning, retail sentiment, and central-bank policy,
then ranks currency pairs by bias strength. There is no backend and no build step: this is a
set of static HTML files deployed via GitHub Pages, with all state in the browser's
`localStorage` (optionally synced via Supabase).

## Commands

There is no `package.json`, no bundler, and no test runner — this is plain static HTML/JS.

- **Run locally**: open `index.html` (or `m.html`, `classic.html`) directly in a browser, or
  serve the repo root with any static file server (e.g. `npx serve .`). No install step needed.
- **Syntax-check `engine.js`**: `node --check engine.js`
- **Syntax/JSX-check an HTML frontend**: each `<script type="text/babel">` block must transpile
  cleanly. There's no checked-in validation script — quickly verify with Babel:
  ```js
  const fs=require("fs");const babel=require("@babel/core");
  const html=fs.readFileSync("index.html","utf8"); // or m.html / classic.html
  const m=html.match(/<script type="text\/babel">([\s\S]*?)<\/script>/);
  babel.transformSync(m[1],{presets:["@babel/preset-react"]}); // throws on syntax error
  ```
  (requires `@babel/core` and `@babel/preset-react` available somewhere on `NODE_PATH`, e.g. a
  scratch `npm install` — there's no project-local `node_modules`).
- **Run a data-fetch script manually**: `node scripts/fetch-cot.js` (also `fetch-calendar.js`,
  `fetch-prices.js`, `fetch-retail.js`) — same scripts the GitHub Actions crons run. Pure
  Node built-ins only, no npm dependencies.

## Architecture

### Three frontends share one engine, with no shared UI/state code

- `index.html` — primary desktop UI ("PC"). A single large `FXApp extends React.Component`.
- `m.html` — mobile UI, function components, similar but independently implemented.
- `classic.html` — legacy/alternate UI, also independently implemented.

All three load React/ReactDOM/Babel-standalone from CDN and write JSX directly inside a
`<script type="text/babel">` block — transpiled in-browser, no build step. Each then loads
`engine.js` (plain `<script>`, runs before the babel block so its functions are global) and
`sync.js` (Supabase cloud sync), in that order:
```html
<script src="engine.js?v=YYYYMMDDx"></script>
<script src="sync.js?v=YYYYMMDDx"></script>
```

**Critical consequence**: `engine.js` holds the shared scoring/data logic (pure functions, no
React, no DOM), but UI features — including the trading journal, alerts, and most rendering —
are duplicated independently across all three HTML files. There is no shared
component/mutation layer. When changing a feature that exists in more than one frontend
(check by grepping for the feature name across `*.html`), update each copy separately and
keep their behavior consistent; they tend to drift (e.g. win-rate formulas differed between
`index.html` and `m.html` until reconciled).

### Cache-busting versions

Every HTML file pins `engine.js?v=...` (and `sync.js?v=...`) to a version string
(`YYYYMMDD` + a letter suffix for same-day changes, e.g. `20260627e`). **Any edit to
`engine.js` or `sync.js` requires bumping this suffix in all three HTML files**, or GitHub
Pages / browsers may serve a stale cached copy.

### `engine.js` — the scoring engine

A large file of standalone functions (no classes, no React) covering:
- **Data fetch + caching**: COT (`fetchCOTAuto`, `fetchCOTViaAPI`, `fetchActionCOTHistory`),
  retail sentiment (`fetchRetailSentiment`, OANDA order-book parsing), economic calendar
  (`fetchCalendar`, `fetchFFEvents`/ForexFactory scraping, FMP/Finnhub adapters), FX prices
  (`fetchActionPrices`).
- **Persistence**: thin `localStorage` read/write wrappers (`loadCOTHistory`/`saveCOTSnapshot`,
  `loadRetailHistory`, `loadScoreHistory`, `loadJournal`, `getAllPositions`, etc.) — these are
  generic getters/setters; outcome-specific or UI-specific logic is NOT here, it lives in each
  HTML file.
- **Scoring**: `scoreCurrency`, `calcConvictionScore`, `getCOTScore`, `getSentimentScore`,
  `getCBPolicyScore`, `calcCBDI`, `getDynamicWeights`, `rankPairs`, `buildForecastV5` — these
  combine calendar/COT/sentiment/CB-policy signals into per-currency and per-pair scores.
- `STANDARD_PAIRS` (top of file) defines the tradable pair universe; most functions take a
  currency code or a pair object from this list.

### Server-side data pipeline (GitHub Actions crons)

`scripts/fetch-{cot,calendar,prices,retail}.js` are dependency-free Node scripts mirroring the
client-side fetch logic in `engine.js`. They run from `.github/workflows/`: `data-refresh.yml`
(15-minute grid started by `workflow_dispatch`; calendar, VIX, oil, retail, prices, AI radar and
a fast COT step), `cot.yml` (daily COT), plus manual-only `prices.yml`, `retail.yml` and
`calendar-backfill.yml`. There is no `calendar.yml`; the calendar step in `data-refresh.yml` is
currently switched off (`if: false`, ForexFactory blocks it) and the calendar is filled manually.
Each run fetches fresh data, writes it to `data/*.json`, and commits only
if the file changed (`[skip ci]` commit message). The frontends then merge `data/*.json` into
the user's local history on load (e.g. `fetchActionCOTHistory` merges `data/cot_hist.json` into
`cot_hist` in `localStorage`) — this is what lets COT/calendar/price/retail history self-heal
even if a user hasn't opened the app in a while, without any manual import step.

### MT5 Trading deník (`Trading Denik/`)

Automatický deník obchodů z MT5 (jen čtení). Python konektor → Supabase edge funkce `mt5-ingest` → tabulky `mt5_*` (RLS) →
sekce „MT5 deník“ v záložce Trading deník (`Trading Denik/mt5-journal-ui.js`, načítá ji `index.html` i `m.html`) a kontext
AI Coache (`mt5Journal`). Statistiky v `Trading Denik/journal-stats.js` (definice v hlavičce). Stav Analyzeru v čase plní
`scripts/snapshot-analyzer-state.js` (krok v data-refresh.yml) + edge funkce `analyzer-state-capture`. Podrobnosti:
`Trading Denik/README.md`. Zdrojáky edge funkcí jsou verzovaná kopie; nasazují se ručně do Supabase.

**Úkol 1 (výzkum Reverzálu + Cowork zóny):** když uživatel řekne „vrátíme se k Úkolu 1“, přečti `research/reversal/STAV.md` a naváž na něj. Výzkum nesmí měnit produkční kód.

**Úkol „Deník MT5“:** když uživatel řekne „vrátíme se k Deníku MT5“, přečti `Trading Denik/STAV.md` (hotovo, otevřené body, zásady) a naváž na něj.

### Cloud sync (`sync.js`)

Optional Supabase-backed sync, loaded by all three frontends. Merge policy: history-shaped
`localStorage` keys (calendar history, COT history, trading journal) are always merged
(union), never overwritten; scalar keys (API keys, settings) are local-wins. See the
`KEYS_SCALAR`/`KEYS_ARR`/`KEYS_OBJ`/`TRANSIENT` lists at the top of `sync.js` before adding a
new `localStorage` key that should (or must not) sync.

### `radar.html` / `ai-market-radar.html`

A separate, standalone tool (AI-driven FX news radar/squawk box) that does **not** load
`engine.js` — independent app, vanilla JS, no React/Babel, calls OpenRouter directly for news
analysis. `ai-market-radar.html` is just a redirect stub to `radar.html`.

### Deployment

Static GitHub Pages site served from `main`. Typical change flow used in this repo: develop on
a feature branch, validate (`node --check engine.js` + Babel JSX check on touched HTML files),
bump the cache-busting version suffix, then PR into `main`.

## Docs

`docs/ECONOMIC_CALENDAR_ARCHITECTURE.md` has the design rationale for the economic-calendar
data layer (provider independence, the `calData` 15-month-history vs `upcoming` 14-day-forecast
split, ForexFactory/FMP/Finnhub adapter normalization) — read it before touching calendar
fetch/merge logic.

## Stálé pravomoci (schváleno Petrem 2026-12-03)

Petr schválil, že hlavní relace (Claude) rozhoduje o dalších agentech a rozdává práci agentům. CEO agent (`.claude/agents/ceo.md`) jen navrhuje a ověřuje, nic nezapisuje; vykonává hlavní relace.

**Automaticky, bez ptaní, pak jen oznámit (co jsem udělal, proč, jak to vrátit)**, pokud je splněno VŠE: (a) jde o banalitu, nebo o urgentní věc, kterou je jasně nutné řešit hned, (b) odpověď by Petr jistě byla „ano“, (c) je to malé a vratné.
- Příklady: opakované spuštění spadlého workflow, oprava překlepu/dokumentace, doplnění `docs/ceo/OTEVRENE_BODY.md`, nový nebo upravený READ-ONLY agent, zvýšení `?v=`, doplnění ověřených dat (hodnoty, které dodal Petr), obnovení fungujícího stavu při výpadku.
- Oznámení: stručně česky ve formátu **Co / Proč / Jak vrátit**.

**Vždy se předem zeptat (i když by to vypadalo jasně):**
- změny výpočtu skóre, scoringu a enginu, pravidel alertů, UI/vzhledu,
- migrace nebo změny struktury databáze, jakékoli mazání, přepisování uživatelských dat (jen slučovat),
- tajné údaje (klíče, tokeny, hesla) kdekoli mimo GitHub secrets, placené účty a platby, licence/podmínky zdrojů dat,
- zprávy navenek (e-mail, Telegram jiným lidem), zapnutí/vypnutí funkcí pro uživatele,
- agent, který něco ZAPISUJE mimo `.claude/agents/` a `docs/ceo/`, nebo plánovaný úkol s dopadem navenek,
- cokoli nejasného nebo nevratného.

**Trvající zákazy (platí vždy):** nic nemazat a nejet od znova; MT5 jen čtení; žádné hesla ani tokeny ve frontendu ani v logech; neobcházet blokace zdrojů (např. ForexFactory 403) ani jejich podmínky; neslibovat ziskovost (kalibrace: profit factor pod 1); reálné obchodní příkazy nikdy.

## Zkratky (Petr píše jedno slovo, Claude provede celý postup)

| Napíše | Co se provede |
|---|---|
| **`výsledky`** | Doplnění chybějících výsledků kalendáře: `node scripts/missing-actuals.js --fresh` vypíše události bez actual → agent `vysledky` je dohledá (úřední zdroje, jinak 2 nezávislé zdroje; žádné ForexFactory; od 7. 12. i forecast a revidované previous, `node scripts/missing-fields.js --fresh`, zápis `scripts/fill-calendar-forecasts.js`; Surprise si aplikace dopočítá sama) → hodnoty s vysokou jistotou zapíšu `scripts/fill-calendar-actuals.js` (suchý běh, pak `--apply`), PR do `main` → oznámení Co/Proč/Jak vrátit; nejisté hodnoty nezapisuji, jen je ukážu. |
| **`analýza GBPNZD`** (jakýkoli z 28 FX párů) | Agent `analyza`: rozbor páru před obchodem (skóre, vývoj skóre, sezóna měsíce, retail, COT, reversal RP+ER, risk, kalendář; co sedí/nesedí). Není to signál. |
| **`rano`** | Ranní analýza (agent `rano`). Automaticky také každý pracovní den 7:17 Praha s push notifikací. |
| **`zdraví`** | Jednorázová kontrola zdraví systému (agent `zdravi`): čerstvost dat, workflow, kalendář, Supabase, MT5 konektor. |
| **`obchody`** | Rozbor MT5 deníku vs. stav Analyzeru při vstupu (agent `obchody`). Večer automaticky v 21:47 Praha. |
| **`kalendář`** | Kontrola stahování kalendáře (agent `kalendar`). |
| **`kontrola`** | Před nasazením: syntaxe, JSX, `?v=` (agent `kontrola`). |
| **`shoda`** | Shoda funkcí mezi `index.html`, `m.html`, `classic.html` (agent `shoda`). |
| **`score`** | Hlídač rychlé změny skóre páru, suchý běh (agent `score`). |
| **`cot`** | Profesionální zpráva o změnách COT (agent `cot`, skript `scripts/cot-report.js`): co se změnilo, velký pohyb a proč, zajímavé páry. Od 16. 12. 2026 CFTC zveřejňuje 2x týdně (po→st, st→pá). Jen čte, není to signál. |
| **`ceo`** | Týdenní zpráva: zdraví, rozhodnutí od Petra, priority, rizika (agent `ceo`). |

### Automatické výsledky (plán z 4. 12. 2026, schválil Petr)
Každý večer (ne–čt 20:15 Praha) naplánuje hlavní relace na následující den kontroly: `node scripts/release-schedule.js --fresh --json` rozdělí události na kontroly **15 min po zveřejnění každé High události** a tři dávky Medium/Low (do 12:00, 12:00–16:00, po 16:00 UTC); pro každou se přes `send_later` naplánuje probuzení, které provede postup zkratky `výsledky`. Nejisté hodnoty se nezapisují; při nenalezení jedno opakování za 20 min. Funguje jen, dokud existuje hlavní relace a dokud se kalendář nestahuje automaticky (časy vydání jsou z posledního stažení).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
- Rozsah grafu v tomto projektu: pokrývá `engine.js`, `sync.js` a `scripts/`. **`index.html`, `m.html` a `classic.html` (JSX v `<script type="text/babel">`) v grafu NEJSOU** — pro UI a frontend použij běžné vyhledávání (Grep/Read). Co je mimo graf, určuje `.graphifyignore`.
- Příkaz `graphify` se instaluje setup skriptem prostředí (`pip install graphifyy`). Pokud v relaci chybí, hooky jsou neškodné (`command -v graphify … || true`) a graf se prostě nepoužije.

## UI/UX Pro Max (designový skill)
Projektový skill `.claude/skills/ui-ux-pro-max/` (zdroj: github.com/nextlevelbuilder/ui-ux-pro-max-skill, MIT). Použij ho při návrhu nebo revizi vzhledu. Změny vzhledu/UI se přesto vždy předem konzultují s Petrem a dělají se zvlášť v `index.html`, `m.html` i `classic.html`.
