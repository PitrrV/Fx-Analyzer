# Graph Report - Fx-Analyzer  (2026-12-24)

## Corpus Check
- 125 files · ~174,726 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 1802 nodes · 2452 edges · 98 communities (84 shown, 14 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 98 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2a6e5a10`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- engine.js
- pandas
- fetch-radar.js
- scoreCurrency
- fetch-retail.js
- backtest-fundhistory.js
- probe-retail.yml
- pair-brief.js
- backtest-cot.js
- backtest-impact.js
- snapshot-engine.js
- speed-alerts.js
- backtest-replay.js
- `engine.js` — the scoring engine
- backtest-rper.js
- backtest-rper-ultimate.js
- fetch-seasonality-daily.js
- backtest-pct-window.js
- fetch-research-data.js
- research-fetch-ohlc.js
- backtest-rper-continuation.js
- backtest-rper-entry-model.js
- backtest-rper-intraday.js
- backtest-rper-mae.js
- backtest-rper-yahoo-daily.js
- snapshot-analyzer-state.js
- fetch-prices.js
- buildPairDossier
- mergeFFHistory
- steps
- validate-calendar-hist.js
- steps
- counter-audit-costs.js
- release-schedule.js
- simulate-proposed-score.js
- counter-audit-oos-split.js
- data-refresh.yml
- Architecture
- fetchCOTViaAPI
- sync.js
- fetchRetailSentiment
- `engine.js` — the scoring engine
- steps
- backfill-calendar.js
- fetch-calendar.js
- steps
- steps
- steps
- scoreCurrency
- missing-actuals.js
- fetch-cot.js
- mark-manual-calendar.js
- manifest.json
- backtest-seasonality.js
- fill-calendar-forecasts.js
- smart-alerts.js
- _pxFrom
- calendar-backfill.yml
- missing-fields.js
- attribute-replay-all-currencies.js
- bias-alerts.js
- steps
- audit-retail-integrity.js
- fill-calendar-actuals.js
- ref_path
- attribute-replay-components.js
- fix-engine-hist-sentiment.js
- probe-myfxbook-allorigins.js
- max_weeks
- env
- fetch-gold-price.js
- fetch-oil.js
- cot-report.js
- fetch-vix.js
- obchody.md
- vysledky.md
- ref_fs
- probe-myfxbook-proxied.js
- analyza.md
- ceo.md
- rano.md
- kalendar.md
- zdravi.md
- steps
- add-calendar-events.js
- probe-myfxbook-session.js
- probe-myfxbook-cookie.js
- cot.md
- probe-myfxbook-keepalive.js
- probe-retail-coverage.js
- kontrola-analyzeru.md
- _cotLatestWeek
- fetch-us100-price.js

## God Nodes (most connected - your core abstractions)
1. ``engine.js` — the scoring engine` - 23 edges
2. `scoreCurrency()` - 18 edges
3. `parseEventTime()` - 16 edges
4. `fetchActionCOTHistory()` - 14 edges
5. `loadCOTHistory()` - 13 edges
6. `fetchCOTHistoryYears()` - 11 edges
7. `buildForecastV5()` - 11 edges
8. `scoreGold()` - 10 edges
9. `main()` - 10 edges
10. `steps` - 10 edges

## Surprising Connections (you probably didn't know these)
- `Server-side data pipeline (GitHub Actions crons)` --references--> `fetchActionCOTHistory()`  [INFERRED]
  CLAUDE.md → engine.js
- ``engine.js` — the scoring engine` --references--> `loadScoreHistory()`  [INFERRED]
  CLAUDE.md → engine.js
- ``engine.js` — the scoring engine` --references--> `fetchRetailSentiment()`  [INFERRED]
  CLAUDE.md → engine.js
- ``engine.js` — the scoring engine` --references--> `fetchCOTViaAPI()`  [INFERRED]
  CLAUDE.md → engine.js
- ``engine.js` — the scoring engine` --references--> `fetchCOTAuto()`  [INFERRED]
  CLAUDE.md → engine.js

## Import Cycles
- None detected.

## Communities (98 total, 14 thin omitted)

### Community 0 - "engine.js"
Cohesion: 0.02
Nodes (58): BAND_THRESHOLDS, CB_POLICY_DATA, CENTRAL_BANK_RATES, _compactRetailPoints(), computeSplashMode(), computeWindowAvgPath(), computeWindowSeasonality(), COT_DEFAULT (+50 more)

### Community 1 - "pandas"
Cohesion: 0.05
Nodes (32): fade_signal(), load_daily_prices(), main(), agg(), boot_ci(), range_position_and_er(), rolling_percentile(), main() (+24 more)

### Community 2 - "fetch-radar.js"
Cohesion: 0.06
Nodes (53): addDays(), analyzeBatch(), buildCluster(), buildDeskFromNews(), callGemini(), CATEGORIES, CB_FEEDS, clMerge() (+45 more)

### Community 3 - "scoreCurrency"
Cohesion: 0.09
Nodes (33): applyManualActuals(), autoDetectCBPolicy(), autoUpdateFromCalendar(), buildCoachEventContext(), buildEventWatch(), capEventsWindow(), deriveUpcomingFromEvents(), detectFundamentalConflict() (+25 more)

### Community 4 - "fetch-retail.js"
Cohesion: 0.05
Nodes (34): runs-on, steps, concurrency, cancel-in-progress, group, MYFXBOOK_EMAIL, MYFXBOOK_PASSWORD, jobs (+26 more)

### Community 5 - "backtest-fundhistory.js"
Cohesion: 0.05
Nodes (36): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+28 more)

### Community 6 - "probe-retail.yml"
Cohesion: 0.20
Nodes (7): jobs, probe, name, on, workflow_dispatch, runs-on, UA

### Community 7 - "pair-brief.js"
Cohesion: 0.05
Nodes (31): args, B, bS, calStatus, COMPS, { execFileSync }, F, FRESH (+23 more)

### Community 8 - "backtest-cot.js"
Cohesion: 0.06
Nodes (35): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+27 more)

### Community 9 - "backtest-impact.js"
Cohesion: 0.05
Nodes (31): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+23 more)

### Community 10 - "snapshot-engine.js"
Cohesion: 0.05
Nodes (35): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+27 more)

### Community 11 - "speed-alerts.js"
Cohesion: 0.07
Nodes (34): SCORE_TELEGRAM_BOT_TOKEN, SCORE_TELEGRAM_CHAT_ID, jobs, test, name, on, workflow_dispatch, permissions (+26 more)

### Community 12 - "backtest-replay.js"
Cohesion: 0.06
Nodes (31): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+23 more)

### Community 13 - "`engine.js` — the scoring engine"
Cohesion: 0.11
Nodes (28): `engine.js` — the scoring engine, _cachedParse(), calcCBDI(), _cotPctSeries(), _cotUsedScores(), cotWeekKey(), _cotWindowKeys(), dropShiftedCOT() (+20 more)

### Community 14 - "backtest-rper.js"
Cohesion: 0.07
Nodes (26): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+18 more)

### Community 15 - "backtest-rper-ultimate.js"
Cohesion: 0.07
Nodes (28): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+20 more)

### Community 16 - "fetch-seasonality-daily.js"
Cohesion: 0.08
Nodes (29): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+21 more)

### Community 17 - "backtest-pct-window.js"
Cohesion: 0.07
Nodes (24): jobs, test, name, on, workflow_dispatch, permissions, contents, run (+16 more)

### Community 18 - "fetch-research-data.js"
Cohesion: 0.07
Nodes (27): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+19 more)

### Community 19 - "research-fetch-ohlc.js"
Cohesion: 0.07
Nodes (29): runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group, jobs, build (+21 more)

### Community 20 - "backtest-rper-continuation.js"
Cohesion: 0.07
Nodes (25): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+17 more)

### Community 21 - "backtest-rper-entry-model.js"
Cohesion: 0.08
Nodes (25): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+17 more)

### Community 22 - "backtest-rper-intraday.js"
Cohesion: 0.07
Nodes (23): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+15 more)

### Community 23 - "backtest-rper-mae.js"
Cohesion: 0.07
Nodes (23): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+15 more)

### Community 24 - "backtest-rper-yahoo-daily.js"
Cohesion: 0.08
Nodes (24): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+16 more)

### Community 25 - "snapshot-analyzer-state.js"
Cohesion: 0.07
Nodes (29): alerts, calEnd, calScoring, calStatus, cotHist, cotOut, cur, E (+21 more)

### Community 26 - "fetch-prices.js"
Cohesion: 0.09
Nodes (23): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+15 more)

### Community 27 - "buildPairDossier"
Cohesion: 0.23
Nodes (12): buildPairDossier(), calcConvictionScore(), calcPairCBDI(), getOilMomentumScore(), getOilStatus(), getRecentFlips(), isPairFlipped(), loadBiasState() (+4 more)

### Community 28 - "mergeFFHistory"
Cohesion: 0.14
Nodes (17): backfillFFWeeks(), etToUtcISO(), ffHistorySpanMonths(), ffImpactFromEl(), ffWeekParam(), getCanonicalSent(), getEngineDiagnostics(), importEconomicEvents() (+9 more)

### Community 29 - "steps"
Cohesion: 0.15
Nodes (13): runs-on, steps, jobs, build, continue-on-error, id, if, name (+5 more)

### Community 30 - "validate-calendar-hist.js"
Cohesion: 0.10
Nodes (19): bf, bfOnly, both, commits, diff, { execSync }, fs, hist (+11 more)

### Community 31 - "steps"
Cohesion: 0.10
Nodes (17): SCORE_TELEGRAM_BOT_TOKEN, SCORE_TELEGRAM_CHAT_ID, jobs, test, name, on, workflow_dispatch, permissions (+9 more)

### Community 32 - "counter-audit-costs.js"
Cohesion: 0.10
Nodes (13): cotSeriesFor(), CURRENCIES, expandingZ(), fs, HORIZONS, oldCotStd(), path, ROOT (+5 more)

### Community 33 - "release-schedule.js"
Cohesion: 0.10
Nodes (18): a, batches, byTime, cal, CCY, dayArg, dow, evs (+10 more)

### Community 34 - "simulate-proposed-score.js"
Cohesion: 0.10
Nodes (14): COT_CODE, cotSeriesFor(), CURRENCIES, expandingZ(), FCUR, fs, HORIZONS, oldCompStd() (+6 more)

### Community 35 - "counter-audit-oos-split.js"
Cohesion: 0.11
Nodes (12): cotSeriesFor(), CURRENCIES, expandingZ(), fs, HORIZONS, oldCotStdOn(), path, ROOT (+4 more)

### Community 36 - "data-refresh.yml"
Cohesion: 0.14
Nodes (10): concurrency, cancel-in-progress, group, name, on, workflow_dispatch, permissions, contents (+2 more)

### Community 37 - "Architecture"
Cohesion: 0.11
Nodes (16): Architecture, Automatické výsledky (plán z 4. 12. 2026, schválil Petr), Cache-busting versions, Cloud sync (`sync.js`), Commands, Deployment, Docs, graphify (+8 more)

### Community 38 - "fetchCOTViaAPI"
Cohesion: 0.11
Nodes (29): cftcNum(), cotExtremeFromRatio(), cotNameIs(), cotNet(), cotNetScore(), cotRawLooksDegenerate(), deriveRetailFromCOTData(), fetchBlobAny() (+21 more)

### Community 39 - "sync.js"
Cohesion: 0.18
Nodes (10): applyLocal(), collectLocal(), mergeArr(), mergeObj(), pull(), push(), session(), smartMerge() (+2 more)

### Community 40 - "fetchRetailSentiment"
Cohesion: 0.12
Nodes (18): abortTimeout(), fetchActionCalendar(), fetchActionCalendarHist(), fetchActionCalendarStatus(), fetchFFEvents(), fetchFFEventsCached(), fetchFMPCalendar(), fetchJSONWithProxies() (+10 more)

### Community 41 - "`engine.js` — the scoring engine"
Cohesion: 0.16
Nodes (17): applyAutoRiskSentiment(), backfillScoreHistoryFromCOTHistory(), buildDailySeries(), buildGoldPair(), clamp(), computeAutoRiskSentiment(), computeRiskStrength(), getDynamicWeights() (+9 more)

### Community 42 - "steps"
Cohesion: 0.13
Nodes (12): jobs, probe, name, on, workflow_dispatch, runs-on, steps, name (+4 more)

### Community 43 - "backfill-calendar.js"
Cohesion: 0.15
Nodes (10): fs, impactOf(), MAX_WEEKS, MON, norm(), OUT, path, ROOT (+2 more)

### Community 44 - "fetch-calendar.js"
Cohesion: 0.18
Nodes (10): failLoud(), fs, impactOf(), MON, norm(), readStatus(), setStatus(), UA (+2 more)

### Community 45 - "steps"
Cohesion: 0.14
Nodes (12): jobs, probe, name, on, workflow_dispatch, runs-on, steps, name (+4 more)

### Community 46 - "steps"
Cohesion: 0.14
Nodes (12): jobs, probe, name, on, workflow_dispatch, runs-on, steps, name (+4 more)

### Community 47 - "steps"
Cohesion: 0.14
Nodes (12): jobs, probe, name, on, workflow_dispatch, runs-on, steps, name (+4 more)

### Community 48 - "scoreCurrency"
Cohesion: 0.15
Nodes (23): buildForecastV5(), eventDirection(), eventRelevance(), _evHistIndex(), _evNameNorm(), _evNum(), _evPair(), _evUnit() (+15 more)

### Community 49 - "missing-actuals.js"
Cohesion: 0.17
Nodes (11): a, cal, CCY, { execFileSync }, FRESH, fs, JSON_OUT, now (+3 more)

### Community 50 - "fetch-cot.js"
Cohesion: 0.06
Nodes (42): runs-on, steps, concurrency, cancel-in-progress, group, jobs, build, name (+34 more)

### Community 51 - "mark-manual-calendar.js"
Cohesion: 0.14
Nodes (9): apply, args, baseDir, baseSha, { execSync }, F, FILES, fs (+1 more)

### Community 52 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, scope, short_name (+2 more)

### Community 53 - "backtest-seasonality.js"
Cohesion: 0.20
Nodes (9): aggregate(), BANDS, CURRENCIES, fs, gridFor(), path, ROOT, SEASONALITY (+1 more)

### Community 54 - "fill-calendar-forecasts.js"
Cohesion: 0.20
Nodes (10): apply, args, bad, FIELDS, file, force, fs, input (+2 more)

### Community 55 - "smart-alerts.js"
Cohesion: 0.22
Nodes (6): computeLiveState(), fs, loadCalendarEventsRaw(), path, readJSON(), ROOT

### Community 56 - "_pxFrom"
Cohesion: 0.33
Nodes (10): _dropUnclosedToday(), getBiasConfirmation(), getEfficiencyRatio(), getLivePrices(), getPairPrice(), getPairPriceHistory(), getPriceMomentum(), getRangePosition() (+2 more)

### Community 57 - "calendar-backfill.yml"
Cohesion: 0.20
Nodes (9): runs-on, concurrency, cancel-in-progress, group, jobs, build, name, permissions (+1 more)

### Community 58 - "missing-fields.js"
Cohesion: 0.20
Nodes (7): a, c, { execSync }, from, horizonDays, now, out

### Community 59 - "attribute-replay-all-currencies.js"
Cohesion: 0.20
Nodes (7): COMPONENTS, CURRENCIES, fs, HORIZONS, path, ROOT, STANDARD_PAIRS

### Community 60 - "bias-alerts.js"
Cohesion: 0.24
Nodes (6): computeLive(), fs, path, readJSON(), ROOT, seasonalRadarSignal()

### Community 61 - "steps"
Cohesion: 0.22
Nodes (9): steps, MAX_WEEKS, env, name, run, uses, with, fetch-depth (+1 more)

### Community 62 - "audit-retail-integrity.js"
Cohesion: 0.22
Nodes (6): CUR, fs, path, ROOT, UA, VZORKY

### Community 63 - "fill-calendar-actuals.js"
Cohesion: 0.22
Nodes (8): apply, args, bad, file, force, fs, input, out

### Community 64 - "ref_path"
Cohesion: 0.25
Nodes (5): fs, HORIZONS, path, ROOT, STANDARD_PAIRS

### Community 65 - "attribute-replay-components.js"
Cohesion: 0.25
Nodes (6): COMPONENTS, fs, HORIZONS, path, ROOT, STANDARD_PAIRS

### Community 66 - "fix-engine-hist-sentiment.js"
Cohesion: 0.25
Nodes (6): EH, fs, path, pts, rh, ROOT

### Community 67 - "probe-myfxbook-allorigins.js"
Cohesion: 0.39
Nodes (7): extract(), fetchText(), pj(), sleep(), UA, VARIANTY, zkus()

### Community 68 - "max_weeks"
Cohesion: 0.29
Nodes (7): max_weeks, default, description, required, on, workflow_dispatch, inputs

### Community 69 - "env"
Cohesion: 0.22
Nodes (9): FINNHUB_KEY, GEMINI_KEY, MYFXBOOK_EMAIL, MYFXBOOK_PASSWORD, SCORE_TELEGRAM_BOT_TOKEN, SCORE_TELEGRAM_CHAT_ID, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (+1 more)

### Community 70 - "fetch-gold-price.js"
Cohesion: 0.40
Nodes (3): fromStooq(), fs, parseCSVRows()

### Community 71 - "fetch-oil.js"
Cohesion: 0.40
Nodes (3): fromStooq(), fs, parseCSVRows()

### Community 72 - "cot-report.js"
Cohesion: 0.12
Nodes (17): a, ago(), blk, C, day(), eng, { execSync }, fs (+9 more)

### Community 74 - "obchody.md"
Cohesion: 0.40
Nodes (4): Co porovnávat s Analyzerem (jen FX páry; zlato/US100 jen pokud jsou v `pairs`), Definice (stejné jako deník), Režim, Výstup (drž strukturu)

### Community 75 - "vysledky.md"
Cohesion: 0.40
Nodes (4): Forecast a previous (od 7. 12. 2026), Kde hledat podle typu události (rychlá mapa; hostitele povolené v prostředí: www.bls.gov, www.dol.gov, www.census.gov, www.ismworld.org, ir.eia.gov, www150.statcan.gc.ca; jinak WebSearch), Pravidla (tvrdá), Výstup (přesně tato struktura)

### Community 78 - "analyza.md"
Cohesion: 0.50
Nodes (3): Postup, Pravidla, Výstup (drž strukturu a délku, ideálně do ~25 řádků)

### Community 79 - "ceo.md"
Cohesion: 0.50
Nodes (3): Jak přemýšlíš (zásady), Postup (vždy), Výstup (drž strukturu, max ~1 stránka)

### Community 80 - "rano.md"
Cohesion: 0.50
Nodes (3): 1. Načti čerstvá data (ne z lokálního checkoutu!), 2. Výstup (drž tuto strukturu, celkem ~1 stránka), 3. Pravidla poctivosti

### Community 88 - "steps"
Cohesion: 0.20
Nodes (10): MYFXBOOK_EMAIL, MYFXBOOK_PASSWORD, steps, continue-on-error, env, name, run, uses (+2 more)

### Community 89 - "add-calendar-events.js"
Cohesion: 0.20
Nodes (9): apply, args, bad, CUR, file, fs, IMP, input (+1 more)

### Community 92 - "cot.md"
Cohesion: 0.40
Nodes (4): 1. Data (vždy nejdřív), 2. Co do zprávy, 3. Pravidla poctivosti, Výstup

### Community 93 - "probe-myfxbook-keepalive.js"
Cohesion: 0.40
Nodes (3): agent, https, UA

### Community 95 - "kontrola-analyzeru.md"
Cohesion: 0.50
Nodes (3): A. Úplnost kalendáře a fundamentů (od výpadku, výchozí od 2026-12-02), B. Zdraví pipeline za posledních 14 dní, Výstup

### Community 96 - "_cotLatestWeek"
Cohesion: 0.29
Nodes (8): cotDateKey(), _cotLatestWeek(), getCalendarCoverage(), getCOTLongShort(), getCOTScore(), getDataFreshness(), getLatestCOTScores(), loadCOTMeta()

## Knowledge Gaps
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `jobs` connect `steps` to `data-refresh.yml`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Are the 22 inferred relationships involving ``engine.js` — the scoring engine` (e.g. with `buildForecastV5()` and `calcCBDI()`) actually correct?**
  _``engine.js` — the scoring engine` has 22 INFERRED edges - model-reasoned connections that need verification._
- **Should `engine.js` be split into smaller, more focused modules?**
  _Cohesion score 0.021794871794871794 - nodes in this community are weakly interconnected._
- **Why does `steps` connect `steps` to `env`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `pandas` be split into smaller, more focused modules?**
  _Cohesion score 0.052100840336134456 - nodes in this community are weakly interconnected._
- **Should `fetch-radar.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05658381808566896 - nodes in this community are weakly interconnected._
- **Should `scoreCurrency` be split into smaller, more focused modules?**
  _Cohesion score 0.08522727272727272 - nodes in this community are weakly interconnected._