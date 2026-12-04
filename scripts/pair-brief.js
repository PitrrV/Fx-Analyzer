#!/usr/bin/env node
// Rychlý rozbor páru pro rozhodnutí o obchodu. DETERMINISTICKÉ FAKTY z dat Analyzeru (žádný LLM, nic se nezapisuje).
// Používá agent `analyza` ("analýza GBPNZD"). Nejde o signál ani poradenství — jen přehled, co sedí a co nesedí.
//
//   node scripts/pair-brief.js GBPNZD [--fresh] [--json]
//     --fresh  čte data z origin/main (po `git fetch -q origin main`), ne z lokálního checkoutu
//     --json   místo textu vypíše strukturovaná fakta (JSON)
//
// Zdroje: data/analyzer_state.json (skóre, složky, retail, COT, reversal), data/engine_hist.json (vývoj skóre),
// data/fx_daily/<PAR>.json (sezóna měsíce od roku 2003, RP/ER), data/retail_hist.json, data/cot_hist.json,
// data/backtest_rper.json, data/calendar.json + calendar_status.json, data/vix.json, SEASONALITY z engine.js.
// Definice RP+ER = jako getRPERSignal v index.html (RP/ER z 10 dní; SHORT: RP>=0,8 a ER>0,5; LONG: RP<=0,2 a ER 0,2–0,65).
const fs = require("fs");
const { execFileSync } = require("child_process");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);
const FRESH = args.includes("--fresh"), JSON_OUT = args.includes("--json");
const PAIRS = ["EURUSD","USDJPY","GBPUSD","AUDUSD","USDCAD","USDCHF","NZDUSD","EURGBP","EURCHF","EURAUD","EURCAD","EURJPY","EURNZD","GBPCHF","GBPJPY","GBPAUD","GBPCAD","GBPNZD","AUDJPY","AUDCAD","AUDCHF","AUDNZD","NZDJPY","NZDCAD","NZDCHF","CADJPY","CADCHF","CHFJPY"];
const raw = (args.find((a) => !a.startsWith("--")) || "").toUpperCase().replace(/[^A-Z]/g, "");
if (!PAIRS.includes(raw)) {
  console.error(`Neznámý nebo nepodporovaný pár "${raw}". Podporováno (28 FX párů): ${PAIRS.join(", ")}. (Zlato a US100 mají jiná data.)`);
  process.exit(2);
}
const PAIR = raw, B = PAIR.slice(0, 3), Q = PAIR.slice(3);

function read(rel, fallback) {
  try {
    const txt = FRESH ? execFileSync("git", ["show", "origin/main:" + rel], { cwd: ROOT, maxBuffer: 1 << 28 }).toString("utf8") : fs.readFileSync(path.join(ROOT, rel), "utf8");
    return JSON.parse(txt);
  } catch (e) { return fallback; }
}
function readText(rel) {
  try { return FRESH ? execFileSync("git", ["show", "origin/main:" + rel], { cwd: ROOT, maxBuffer: 1 << 28 }).toString("utf8") : fs.readFileSync(path.join(ROOT, rel), "utf8"); } catch (e) { return ""; }
}
const r2 = (x, d = 2) => (x == null || isNaN(x)) ? null : +(+x).toFixed(d);
const sgn = (x, eps = 0) => (x > eps ? 1 : x < -eps ? -1 : 0);
const now = new Date();

const state = read("data/analyzer_state.json", null);
if (!state) { console.error("Chybí data/analyzer_state.json"); process.exit(1); }
const out = { pair: PAIR, base: B, quote: Q, generatedAt: now.toISOString(), warnings: [] };
out.stateAsof = state.asof; out.stateAgeMin = Math.round((now - new Date(state.asof)) / 60000);
if (out.stateAgeMin > 90) out.warnings.push(`Stav Analyzeru je starý ${out.stateAgeMin} min (asof ${state.asof}).`);

// ── Kalendář / výpadek ───────────────────────────────────────────────
const calStatus = read("data/calendar_status.json", null);
if (calStatus && calStatus.ok === false) out.warnings.push(`Kalendář se NESTAHUJE od ${calStatus.since} (${calStatus.reason}); poslední automatická data ${calStatus.lastDataAt}. Fundamentální složka může postrádat nejnovější výsledky.`);

// ── Skóre a složky ───────────────────────────────────────────────────
const sb = state.cur[B], sq = state.cur[Q];
const COMPS = ["fund_data", "policy", "yield", "cot", "sent", "season", "oil", "risk"];
const cv = (c, k) => (sb && c === B ? sb : sq).comp && ((c === B ? sb : sq).comp[k] ? (c === B ? sb : sq).comp[k].value : 0);
const rec = (state.pairs || []).find((p) => p.pair === PAIR);
const diff = rec ? rec.diff * (rec.dir === "SELL" ? -1 : 1) : (sb.score - sq.score); // diff podepsaný: + = BUY
const dir = rec ? rec.dir : (diff >= 0 ? "BUY" : "SELL");
const D = dir === "BUY" ? 1 : -1;
const rank = Object.entries(state.cur).sort((a, b) => b[1].score - a[1].score).map((x) => x[0]);
out.score = {
  direction: dir, diffSigned: r2(sb.score - sq.score), diffAbs: r2(Math.abs(sb.score - sq.score)), conviction: rec ? rec.conviction : null,
  base: { score: sb.score, rank: rank.indexOf(B) + 1, cotPct: sb.cot_pct }, quote: { score: sq.score, rank: rank.indexOf(Q) + 1, cotPct: sq.cot_pct },
  components: COMPS.map((k) => ({ key: k, base: r2(cv(B, k)), quote: r2(cv(Q, k)), diff: r2(cv(B, k) - cv(Q, k)), vsDirection: sgn((cv(B, k) - cv(Q, k)) * D, 0.1) })),
};

// ── Vývoj skóre ──────────────────────────────────────────────────────
const eh = read("data/engine_hist.json", { days: {} }).days || {};
const wd = Object.keys(eh).filter((d) => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w >= 1 && w <= 5; }).sort();
const ehDiff = (d) => (eh[d] && eh[d].cur[B] && eh[d].cur[Q]) ? eh[d].cur[B].score - eh[d].cur[Q].score : null;
if (wd.length > 6) {
  const last = wd[wd.length - 1];
  const at = (n) => wd[wd.length - 1 - n];
  const series = {}; [0, 1, 2, 3, 5, 10, 20].forEach((n) => { const d = at(n); if (d) series["t-" + n] = { date: d, diff: r2(ehDiff(d)), base: r2(eh[d].cur[B].score), quote: r2(eh[d].cur[Q].score) }; });
  const last20 = wd.slice(-21).map(ehDiff).filter((x) => x != null);
  const comp5 = (c) => COMPS.map((k) => { const a = eh[last].cur[c].comp[k], b = eh[at(5)].cur[c].comp[k]; return [k, (a || 0) - (b || 0)]; });
  const drivers = COMPS.map((k, i) => ({ key: k, change5d: r2((comp5(B)[i][1]) - (comp5(Q)[i][1])) })).filter((x) => Math.abs(x.change5d) >= 0.05).sort((x, y) => Math.abs(y.change5d) - Math.abs(x.change5d)).slice(0, 3);
  out.development = {
    lastDay: last, series, diffChange1d: r2(ehDiff(last) - ehDiff(at(1))), diffChange5d: r2(ehDiff(last) - ehDiff(at(5))), diffChange20d: at(20) ? r2(ehDiff(last) - ehDiff(at(20))) : null,
    min20: r2(Math.min(...last20)), max20: r2(Math.max(...last20)), drivers5d: drivers,
    baseChange5d: r2(eh[last].cur[B].score - eh[at(5)].cur[B].score), quoteChange5d: r2(eh[last].cur[Q].score - eh[at(5)].cur[Q].score),
  };
}

// ── Sezónnost ────────────────────────────────────────────────────────
const month = now.getUTCMonth(); // 0–11
const MN = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
let engSeason = null;
try { const m = readText("engine.js").match(/const SEASONALITY=\{([\s\S]*?)\};/); if (m) engSeason = new Function("return {" + m[1] + "}")(); } catch (e) {}
const fx = read(`data/fx_daily/${PAIR}.json`, null);
out.seasonality = { month: MN[month], engineTable: engSeason ? { base: engSeason[B][month], quote: engSeason[Q][month], pairValue: engSeason[B][month] - engSeason[Q][month] } : null, radar: (state.seasonal_radar || {})[PAIR] || null };
if (fx && fx.dates) {
  const dates = fx.dates, cl = fx.closes;
  const idx = {}; dates.forEach((d, i) => { idx[d] = i; });
  const lastIdxLE = (iso) => { let lo = 0, hi = dates.length - 1, ans = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (dates[mid] <= iso) { ans = mid; lo = mid + 1; } else hi = mid - 1; } return ans; };
  const pad = (n) => String(n).padStart(2, "0");
  const lastClosedDate = dates[dates.length - 1] === now.toISOString().slice(0, 10) ? dates[dates.length - 2] : dates[dates.length - 1]; // dnešní nedokončený den vynech
  const lastCloseIdx = idx[lastClosedDate];
  const dom = +lastClosedDate.slice(8, 10); // den v měsíci posledního uzavřeného dne
  const curYear = +lastClosedDate.slice(0, 4), curMonth = +lastClosedDate.slice(5, 7) - 1;
  const rows = [];
  const firstYear = +dates[0].slice(0, 4);
  for (let y = firstYear; y <= curYear; y++) {
    if (y === curYear && month === curMonth) continue; // letošní běžící měsíc zvlášť
    const prevEndIso = month === 0 ? `${y - 1}-12-31` : `${y}-${pad(month)}-31`;
    const mEndIso = `${y}-${pad(month + 1)}-31`;
    const pi = lastIdxLE(prevEndIso), ei = lastIdxLE(mEndIso);
    if (pi < 0 || ei < 0 || dates[ei].slice(0, 7) !== `${y}-${pad(month + 1)}` || dates[pi].slice(0, 4) !== String(month === 0 ? y - 1 : y) || (dates[pi].slice(5, 7) !== (month === 0 ? "12" : pad(month)))) continue;
    const cp = (d) => { const i = lastIdxLE(`${y}-${pad(month + 1)}-${pad(d)}`); return (i > pi && dates[i].slice(0, 7) === `${y}-${pad(month + 1)}`) ? Math.log(cl[i] / cl[pi]) * 100 : null; };
    const mid = lastIdxLE(`${y}-${pad(month + 1)}-${pad(Math.min(dom, 28))}`);
    rows.push({ y, ret: Math.log(cl[ei] / cl[pi]) * 100, p5: cp(5), p10: cp(10), p15: cp(15), p20: cp(20), p25: cp(25), rest: (mid > pi && dates[mid].slice(0, 7) === `${y}-${pad(month + 1)}` && mid <= ei) ? Math.log(cl[ei] / cl[mid]) * 100 : null });
  }
  const stat = (arr) => { const a = arr.filter((x) => x != null); if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return { n: a.length, avg: r2(a.reduce((x, y) => x + y, 0) / a.length, 3), median: r2(s[Math.floor(s.length / 2)], 3), pctUp: Math.round(100 * a.filter((x) => x > 0).length / a.length), best: r2(s[s.length - 1]), worst: r2(s[0]) }; };
  const last10 = rows.filter((r) => r.y >= curYear - 10);
  // letošní měsíc doposud (MTD)
  const prevEnd = lastIdxLE(month === 0 ? `${curYear - 1}-12-31` : `${curYear}-${pad(month)}-31`);
  const mtd = (curMonth === month && prevEnd >= 0 && lastCloseIdx > prevEnd) ? Math.log(cl[lastCloseIdx] / cl[prevEnd]) * 100 : null;
  out.seasonality.history = {
    monthName: MN[month], years: rows.length, dayOfMonthNow: dom, allYears: stat(rows.map((r) => r.ret)), last10Years: stat(last10.map((r) => r.ret)),
    path: { "do 5.": stat(rows.map((r) => r.p5)), "do 10.": stat(rows.map((r) => r.p10)), "do 15.": stat(rows.map((r) => r.p15)), "do 20.": stat(rows.map((r) => r.p20)), "do 25.": stat(rows.map((r) => r.p25)), "celý měsíc": stat(rows.map((r) => r.ret)) },
    remainderFromNow: stat(rows.map((r) => r.rest)), monthToDatePct: r2(mtd, 2), pairCloseDate: lastClosedDate,
  };
  // ── Reversal: RP/ER z 10 dní (jako getRPERSignal) ───────────────────
  const win = cl.slice(lastCloseIdx - 10, lastCloseIdx + 1);
  const mn = Math.min(...win), mx = Math.max(...win), lastPx = cl[lastCloseIdx];
  let sumAbs = 0; for (let i = 1; i < win.length; i++) sumAbs += Math.abs(win[i] - win[i - 1]);
  const rp = mx > mn ? (lastPx - mn) / (mx - mn) : null, er = sumAbs > 0 ? Math.abs(win[win.length - 1] - win[0]) / sumAbs : null;
  let calc = null;
  if (rp != null && er != null) { if (rp >= 0.8 && er > 0.5) calc = "SHORT"; else if (rp <= 0.2 && er >= 0.2 && er < 0.65) calc = "LONG"; }
  const stSig = (state.reversal || {})[PAIR] || null;
  const bt = read("data/backtest_rper.json", null);
  out.reversal = {
    rp: r2(rp, 3), er: r2(er, 3), priceAsOf: lastClosedDate, lastClose: r2(lastPx, 5), range10d: { min: r2(mn, 5), max: r2(mx, 5) },
    activeInState: stSig, computedSignal: calc,
    rule: "SHORT: RP>=0,8 a ER>0,5 · LONG: RP<=0,2 a ER 0,2–0,65 (10 dní)",
    sincePriceMove: stSig && stSig.onsetPrice ? r2((lastPx / stSig.onsetPrice - 1) * 100, 2) : null,
    backtestPair: bt && bt.perInstrument ? bt.perInstrument[PAIR] || null : null, backtestAll: bt ? bt.overall : null,
  };
}

// ── Retail ───────────────────────────────────────────────────────────
const rt = (state.retail && state.retail.pairs && state.retail.pairs[PAIR]) || null;
const rh = read("data/retail_hist.json", { points: [] }).points || [];
if (rt) {
  const vals = rh.map((p) => ({ t: new Date(p.t), l: p.pairs && p.pairs[PAIR] ? p.pairs[PAIR].l : null })).filter((x) => x.l != null);
  const avg = (ms) => { const a = vals.filter((x) => now - x.t <= ms).map((x) => x.l); return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null; };
  const wk = vals.filter((x) => now - x.t <= 7 * 864e5).map((x) => x.l);
  out.retail = { long: rt.l, short: rt.s, side: rt.l >= 55 ? "LONG" : rt.s >= 55 ? "SHORT" : "vyrovnané", extreme: rt.l >= 70 || rt.s >= 70, avgLong24h: avg(864e5), avgLong7d: avg(7 * 864e5), avgLong30d: avg(30 * 864e5), range7d: wk.length ? [Math.min(...wk), Math.max(...wk)] : null, historyFrom: vals.length ? vals[0].t.toISOString().slice(0, 10) : null, note: "Retail data v historii jen od října 2026; kontrariánský vztah s cenou intraday nebyl prokázán." };
}

// ── COT ──────────────────────────────────────────────────────────────
const cotNow = (c) => state.cot && state.cot[c] ? { levNet: state.cot[c].lev_net, assetNet: state.cot[c].asset_net, flow: state.cot[c].flow, cotPct: state.cur[c].cot_pct } : null;
const weeks = read("data/cot_hist.json", { weeks: {} }).weeks || {};
const wk = Object.keys(weeks).sort().slice(-5);
const cotSeries = (c) => wk.map((w) => ({ week: w, levNet: weeks[w].raw && weeks[w].raw[c] ? weeks[w].raw[c].levNet : null, assetNet: weeks[w].raw && weeks[w].raw[c] ? weeks[w].raw[c].assetNet : null }));
const st = (v) => v == null ? "NEUTRAL" : v >= 67 ? "STRONG" : v <= 33 ? "WEAK" : "NEUTRAL";
const bS = st(sb.cot_pct), qS = st(sq.cot_pct);
let cotCtx = null;
if ((bS === "STRONG" && qS === "WEAK") || (bS === "WEAK" && qS === "STRONG")) {
  const baseUp = bS === "STRONG";
  cotCtx = { combo: "divergence", expects: baseUp ? "BUY" : "SELL", agreesWithDirection: (baseUp ? "BUY" : "SELL") === dir };
} else if (bS === "STRONG" && qS === "STRONG") cotCtx = { combo: "obě silné" }; else if (bS === "WEAK" && qS === "WEAK") cotCtx = { combo: "obě slabé" };
const lastW = wk[wk.length - 1];
out.cot = { reportWeek: lastW, base: cotNow(B), quote: cotNow(Q), baseState: bS, quoteState: qS, context: cotCtx, series: { [B]: cotSeries(B), [Q]: cotSeries(Q) },
  speculatorsVsAssetManagers: { [B]: state.cot[B] ? { spec: sgn(state.cot[B].lev_net), assets: sgn(state.cot[B].asset_net) } : null, [Q]: state.cot[Q] ? { spec: sgn(state.cot[Q].lev_net), assets: sgn(state.cot[Q].asset_net) } : null } };
const ageCotDays = lastW ? Math.round((now - new Date(lastW + "T00:00:00Z")) / 864e5) : null;
if (ageCotDays != null && ageCotDays > 10) out.warnings.push(`COT je z reportu ${lastW} (${ageCotDays} dní).`);

// ── Risk režim a kalendář ────────────────────────────────────────────
const vix = read("data/vix.json", null);
const OFF = { AUD: -1.0, GBP: -0.65, NZD: -1.0, CAD: -0.6, JPY: 1.2, CHF: 0.5 }, ON = { AUD: 0.8, GBP: 0.5, NZD: 0.7, CAD: 0.5, JPY: -0.5, CHF: -0.4 };
out.risk = vix ? { vix: +vix.vix, regime: vix.regime, vix5dChangePts: +vix.vix5dChange, riskComponentDiff: r2(cv(B, "risk") - cv(Q, "risk")), pairRiskSensitive: !!((OFF[B] || ON[B]) || (OFF[Q] || ON[Q])), reliefC3: (vix.regime === "RISK_OFF" && (+vix.vix - +vix.vix5dChange) > 0 && (+vix.vix5dChange / (+vix.vix - +vix.vix5dChange) * 100) < -10) } : null;
const cal = read("data/calendar.json", { events: [] }).events || [];
const horizon = now.getTime() + 48 * 3600e3;
out.calendar = { upcoming48h: cal.filter((e) => (e.country === B || e.country === Q) && ["High", "Medium"].includes(e.impact) && Date.parse(e.date) >= now.getTime() - 30 * 60e3 && Date.parse(e.date) <= horizon).map((e) => ({ when: e.date, currency: e.country, event: e.title, impact: e.impact, forecast: e.forecast, previous: e.previous })).sort((a, b) => a.when.localeCompare(b.when)).slice(0, 8), statusOk: !calStatus || calStatus.ok !== false };

// ── Co sedí / nesedí (pravidla explicitně, vůči směru Analyzeru) ─────
const F = [];
const add = (name, vs, detail) => F.push({ factor: name, vs: vs > 0 ? "sedí" : vs < 0 ? "nesedí" : "neutrální", detail });
add("Skóre páru (základ)", 1, `${dir} (diff ${out.score.diffAbs}, conviction ${out.score.conviction == null ? "?" : out.score.conviction}/5)`);
for (const c of out.score.components) { if (Math.abs(c.diff) >= 0.1) add("Složka " + c.key, c.vsDirection, `${B} ${c.base} vs ${Q} ${c.quote} (rozdíl ${c.diff})`); }
if (out.development) add("Vývoj skóre (5 dní)", sgn(out.development.diffChange5d * D, 0.2), `změna diffu za 5 dní ${out.development.diffChange5d >= 0 ? "+" : ""}${out.development.diffChange5d} (20 dní ${out.development.diffChange20d})`);
if (out.retail) { const crowd = out.retail.long >= 55 ? 1 : out.retail.short >= 55 ? -1 : 0; add("Retail (kontrarián)", crowd === 0 ? 0 : (crowd === D ? -1 : 1), `dav ${out.retail.long}% long / ${out.retail.short}% short${out.retail.extreme ? " (extrém)" : ""}; obchod ${crowd === D ? "S" : crowd === 0 ? "bez" : "PROTI"} davu`); }
if (cotCtx && cotCtx.combo === "divergence") add("COT (síla měn vs. vlastní historie)", cotCtx.agreesWithDirection ? 1 : -1, `${B} ${bS}, ${Q} ${qS} → COT čeká ${cotCtx.expects}`); else add("COT (síla měn vs. vlastní historie)", 0, `${B} ${bS}, ${Q} ${qS} (${cotCtx ? cotCtx.combo : "žádná divergence"})`);
if (out.seasonality.engineTable) add("Sezónnost (tabulka enginu)", sgn(out.seasonality.engineTable.pairValue * D), `${MN[month]}: ${B} ${out.seasonality.engineTable.base}, ${Q} ${out.seasonality.engineTable.quote}`);
if (out.seasonality.history && out.seasonality.history.allYears) { const h = out.seasonality.history.allYears; const s = h.avg * D; add("Sezóna páru (historie měsíce)", Math.abs(h.avg) < 0.15 || h.pctUp > 40 && h.pctUp < 60 ? 0 : sgn(s), `${out.seasonality.history.monthName}: v ${h.pctUp} % z ${h.n} let nahoru, průměr ${h.avg}% (posl. 10 let: ${out.seasonality.history.last10Years ? out.seasonality.history.last10Years.pctUp + " % nahoru" : "n/a"})`); }
if (out.reversal && out.reversal.rp != null) {
  const t = (out.reversal.activeInState && out.reversal.activeInState.type) || out.reversal.computedSignal;
  if (t) add("Reversal RP+ER", (t === dir || (t === "LONG" && dir === "BUY") || (t === "SHORT" && dir === "SELL")) ? 1 : -1, `signál ${t}${out.reversal.activeInState && out.reversal.activeInState.since ? " od " + out.reversal.activeInState.since.slice(0, 10) : ""}; RP ${out.reversal.rp}, ER ${out.reversal.er}`);
  else { const chase = (dir === "BUY" && out.reversal.rp >= 0.8) || (dir === "SELL" && out.reversal.rp <= 0.2); add("Cena v rozsahu (RP)", chase ? -1 : 0, `RP ${out.reversal.rp} (0 = dno 10denního rozsahu, 1 = vrchol), ER ${out.reversal.er}; ${chase ? "obchod by honil pohyb (cena už na kraji rozsahu)" : "bez signálu reversalu"}`); }
}
if (out.risk && out.risk.pairRiskSensitive && Math.abs(out.risk.riskComponentDiff) >= 0.1) add("Risk režim", sgn(out.risk.riskComponentDiff * D, 0.1), `VIX ${out.risk.vix} (${out.risk.regime}${out.risk.reliefC3 ? ", relief C3: korekce poloviční" : ""}); složka risk v páru ${out.risk.riskComponentDiff}`);
if (out.calendar.upcoming48h.length) add("Kalendář (48 h)", 0, out.calendar.upcoming48h.map((e) => `${e.currency} ${e.event} (${e.impact}) ${e.when.slice(5, 16).replace("T", " ")} UTC`).join("; "));
out.factors = F;
const FT = F.filter((f) => f.factor !== "Skóre páru (základ)"); // samotné skóre páru do počtu nepatří
out.tally = { agree: FT.filter((f) => f.vs === "sedí").length, against: FT.filter((f) => f.vs === "nesedí").length, neutral: FT.filter((f) => f.vs === "neutrální").length };
out.evidenceNote = "Skóre ani conviction nemají prokázanou prediktivní sílu pro intraday směr (audit 1. 12. 2026); retail a COT jsou kontext; pro swing je historicky profit factor skóre pod 1. Toto je přehled, ne signál.";

if (JSON_OUT) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

// ── Text ─────────────────────────────────────────────────────────────
const L = [];
L.push(`=== ${PAIR}: Analyzer favorizuje ${dir} | diff ${out.score.diffAbs} | conviction ${out.score.conviction == null ? "?" : out.score.conviction}/5 | stav ${out.stateAsof.slice(0, 16)}Z ===`);
out.warnings.forEach((w) => L.push("POZOR: " + w));
L.push(`Sedí ${out.tally.agree} · nesedí ${out.tally.against} · neutrální ${out.tally.neutral}`);
L.push("--- Co sedí / nesedí ---");
for (const f of F) L.push(`${f.vs === "sedí" ? "+" : f.vs === "nesedí" ? "-" : "·"} ${f.factor}: ${f.detail}`);
if (out.development) { const d = out.development; L.push(`--- Vývoj skóre --- diff: dnes ${d.series["t-0"].diff} · včera ${d.series["t-1"] ? d.series["t-1"].diff : "?"} · -5d ${d.series["t-5"] ? d.series["t-5"].diff : "?"} · -10d ${d.series["t-10"] ? d.series["t-10"].diff : "?"} · -20d ${d.series["t-20"] ? d.series["t-20"].diff : "?"} (min/max 20d ${d.min20}/${d.max20}); táhli: ${d.drivers5d.map((x) => x.key + " " + x.change5d).join(", ") || "bez výrazné složky"}; ${B} ${d.baseChange5d >= 0 ? "+" : ""}${d.baseChange5d}, ${Q} ${d.quoteChange5d >= 0 ? "+" : ""}${d.quoteChange5d} za 5 dní`); }
const sh = out.seasonality.history;
if (sh) L.push(`--- Sezóna ${sh.monthName} (od 1. do posledního dne, ${sh.years} let) --- v ${sh.allYears.pctUp} % let nahoru, průměr ${sh.allYears.avg}%, medián ${sh.allYears.median}%; cesta (průměr kumulativně): ${Object.entries(sh.path).map(([k, v]) => k + " " + (v ? v.avg + "%/" + v.pctUp + "%↑" : "n/a")).join(", ")}; letos zatím ${sh.monthToDatePct}%; od ${sh.dayOfMonthNow}. do konce měsíce historicky ${sh.remainderFromNow ? sh.remainderFromNow.avg + "% (" + sh.remainderFromNow.pctUp + " % let nahoru)" : "n/a"}`);
if (out.retail) L.push(`--- Retail --- ${out.retail.long}% long / ${out.retail.short}% short (24h průměr long ${out.retail.avgLong24h}%, 7d ${out.retail.avgLong7d}%, 30d ${out.retail.avgLong30d}%)`);
L.push(`--- COT (report ${out.cot.reportWeek}) --- ${B}: spekulanti ${out.cot.base.levNet}, asset ${out.cot.base.assetNet}, percentil ${out.cot.base.cotPct}; ${Q}: spekulanti ${out.cot.quote.levNet}, asset ${out.cot.quote.assetNet}, percentil ${out.cot.quote.cotPct}`);
if (out.reversal && out.reversal.rp != null) L.push(`--- Reversal --- RP ${out.reversal.rp}, ER ${out.reversal.er}; ${out.reversal.activeInState ? "aktivní signál " + out.reversal.activeInState.type + " od " + out.reversal.activeInState.since.slice(0, 10) + " (cena od vzniku " + out.reversal.sincePriceMove + "%)" : "žádný aktivní signál"}; backtest páru: ${out.reversal.backtestPair ? out.reversal.backtestPair.winRate + " % / PF " + out.reversal.backtestPair.pf + " (n=" + out.reversal.backtestPair.resolved + ")" : "n/a"}`);
L.push("--- " + out.evidenceNote);
console.log(L.join("\n"));
