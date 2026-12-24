// Kontrola druhé sady oprav (D1, D10, D11, D14, D15, D16, D18, D19, S1, S2). Nic neposílá, data/ v repozitáři nemění.
// Spuštění z kořene repozitáře: node research/opravy_2026-12-24/test2.js <engine.js před druhou sadou>
const fs = require("fs"), os = require("os"), path = require("path");
const J = (p) => JSON.parse(fs.readFileSync(p, "utf8")), DAY = 86400000;
let bad = 0;
const ok = (c, t, x) => { if (!c) bad++; console.log((c ? "OK    " : "CHYBA ") + t + (x === undefined ? "" : " | " + x)); };
const COT = J("data/cot_hist.json"), CAL = J("data/calendar_hist.json").events;

function load(engine, weeks, store = {}) {
  const T = Date.parse(J("data/analyzer_state.json").asof), RD = Date;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: (i) => Object.keys(store)[i], get length() { return Object.keys(store).length; } };
  store.cot_hist = JSON.stringify(weeks || COT.weeks);
  store.oil_wti_v1 = JSON.stringify({ data: J("data/oil.json"), ts: T });
  const src = fs.readFileSync(engine, "utf8");
  const names = [...new Set([...src.matchAll(/^(?:async )?function ([A-Za-z_$][\w$]*)|^(?:const|let|var) ([A-Za-z_$][\w$]*)=/gm)].map((m) => m[1] || m[2]))];
  const E = new Function("window", "localStorage", "Date", "fetch", "console", src + "\n;return {" + names.join(",") + ",set:(p,v)=>{_PRICES=p;_VIX_LATEST=v;}};")({}, ls, FD, async () => { throw new Error("bez sítě"); }, { log() {}, warn() {}, error() {} });
  E.set(J("data/prices.json"), J("data/vix.json")); E.T = T; return E;
}
function run(E) {
  const ev = CAL.map(E.mapFFEvent); E.autoUpdateFromCalendar(ev); E.applyAutoRiskSentiment();
  const cal = E.capEventsWindow(ev, E.FUND_HIST_WINDOW_WEEKS), s = {}, sent = J("data/retail_hist.json").points.at(-1).ccy;
  for (const c of E.CURRENCIES) s[c] = E.scoreCurrency(cal, c, E.getLatestCOTScores(), sent);
  const up = E.deriveUpcomingFromEvents(ev), pairs = E.rankPairs(s, {}), t0 = process.hrtime.bigint();
  const f = pairs.map((p) => E.buildForecastV5(p, s, cal, up));
  return { ev, cal, s, up, pairs, f, ms: Number(process.hrtime.bigint() - t0) / 1e6 };
}
const old = process.argv[2]; if (!old) { console.error("Chybí cesta k původnímu engine.js"); process.exit(2); }
const A = load(old), B = load("engine.js"), a = run(A), b = run(B);
const sc = (E, r) => E.CURRENCIES.map((c) => c + " " + r.s[c].score.toFixed(2)).join(" ");
console.log("INFO  skóre před: " + sc(A, a) + "\nINFO  skóre po:   " + sc(B, b));
ok(sc(A, a) === sc(B, b), "Skóre všech 8 měn beze změny");
ok(a.pairs.every((p) => b.pairs.find((q) => q.pair === p.pair).dir === p.dir), "Směr všech 28 párů beze změny");
const M = new Map(b.pairs.map((p) => [p.pair, p]));
console.log("INFO  hvězdy: " + (a.pairs.filter((p) => M.get(p.pair).conviction !== p.conviction).map((p) => p.pair + " " + p.conviction + ">" + M.get(p.pair).conviction).join(", ") || "beze změny"));
const fb = new Map(b.pairs.map((p, i) => [p.pair, b.f[i]])), fd = a.pairs.map((p, i) => [p.pair, a.f[i], fb.get(p.pair)]).filter(([, x, y]) => x.dir !== y.dir || x.prob !== y.prob);
console.log("INFO  výhled: " + (fd.map(([p, x, y]) => p + " " + x.dir + x.prob + ">" + y.dir + y.prob).join(", ") || "beze změny"));
ok(fd.every(([p]) => p.includes("JPY")), "D11 výhled se mění nejvýš u párů s JPY");

// D10
const mk = (dir, bp, qp) => B.calcConvictionScore({ pair: "NZDUSD", base: "NZD", quote: "USD", dir, diff: 1.5 }, { NZD: { cot_pct: bp }, USD: { cot_pct: qp } }, {}).reasons.some((r) => r.startsWith("COT "));
ok(!mk("SELL", 50, 92) && !mk("BUY", 50, 8) && mk("SELL", 50, 60) && mk("SELL", 50, 8), "D10 přeplněnost se kontroluje u obou měn");

// D11
const jr = (w) => -Math.max(-3, Math.min(3, w.raw.JPY.assetRatio * 6)), last = Object.keys(COT.weeks).sort().at(-1), from = new Date(Date.parse(last) - 728 * DAY).toISOString().slice(0, 10);
const js = Object.keys(COT.weeks).sort().filter((k) => k > from && COT.weeks[k].raw && COT.weeks[k].raw.JPY).map((k) => +jr(COT.weeks[k]).toFixed(1));
const exp = Math.round(js.slice(0, -1).filter((x) => x <= js.at(-1)).length / (js.length - 1) * 100);
ok(Math.abs(B.getCOTPercentile("JPY") - exp) <= 1, "D11 percentil JPY ze stejné řady jako skóre", A.getCOTPercentile("JPY") + " > " + B.getCOTPercentile("JPY"));
ok(B.CURRENCIES.filter((c) => c !== "JPY").every((c) => Math.abs(B.getCOTPercentile(c) - A.getCOTPercentile(c)) <= 1), "D11 ostatní měny beze změny");

// D16: dva roky s dvěma reporty týdně
const two = {}; for (let i = 0; i < 320; i++) { const d = new Date(Date.parse("2026-12-21") - Math.floor(i / 2) * 7 * DAY - (i % 2 ? 5 * DAY : 0)); two[d.toISOString().slice(0, 10)] = { scores: { USD: i / 100 } }; }
const w = B._cotWindowKeys ? B._cotWindowKeys(Object.keys(two)) : Object.keys(two).sort().slice(-104), span = (Date.parse(w.at(-1)) - Date.parse(w[0])) / DAY;
ok(span > 700 && span < 728 && w.length > 200, "D16 okno drží dva roky i při dvou reportech týdně", w.length + " reportů, " + span + " dní");

// D14
const one = [{ event: "Unemployment Claims", country: "USD", time: new Date(B.T - 3600000).toISOString(), actual: "181K", estimate: "195K", impact: "high" }];
const st = B.getShortTermFundScore("USD", one, 1);
ok(st.score === 2.5, "D14 jedna zpráva dá 2,5 místo 10", st.score);
let lab = 0, n = 0; const P = [["EURUSD", "EUR", "USD"], ["GBPJPY", "GBP", "JPY"], ["AUDNZD", "AUD", "NZD"], ["USDCAD", "USD", "CAD"]];
for (const [pair, base, quote] of P) for (let d = 1; d <= 120; d++) { const x = a.cal.filter((e) => { const t = Date.parse(e.time); return t <= B.T && t > B.T - d * DAY; }); const g = (E, r) => { const c = E.detectFundamentalConflict({ pair, base, quote }, r.s, x, [], d); return c.hasData + "|" + c.stDir + "|" + c.conflict; }; n++; if (g(A, a) !== g(B, b)) lab++; }
ok(lab === 0, "D14 štítky konfliktu beze změny", n + " porovnání");

// D15
const ev = (o) => ({ event: "Unemployment Claims", country: "USD", time: "2026-12-17T13:30:00.000Z", actual: "181K", estimate: "195K", prev: "190K", impact: "medium", ...o });
const u = B.unionCalHistory([ev({ estimate: "175K", prev: "1K" })], [ev()])[0];
ok(u.estimate === "195K" && u.prev === "190K" && u.actual === "181K", "D15 server má přednost i u odhadu a předchozí hodnoty");
ok(B.unionCalHistory([ev()], [ev({ estimate: "", prev: "" })])[0].estimate === "195K", "D15 prázdná hodnota serveru nic nesmaže");
const L = load("engine.js", null, { [B.FF_HIST_KEY]: JSON.stringify([ev({ estimate: "175K" })]) });
const m1 = L.mergeFFHistory([ev({ actual: "" })], { pruneMissing: true }).find((e) => e.event === "Unemployment Claims");
ok(m1.estimate === "195K" && m1.actual === "181K", "D15 čerstvý kalendář opraví starou místní kopii, prázdné pole nic nesmaže");
const key = B.ffHistKey(ev()), L2 = load("engine.js", null, { v5_manual_actual: JSON.stringify({ [key]: { value: "200K", ts: 1 } }) });
ok(L2.applyManualActuals(L2.unionCalHistory([ev({ actual: "" })], [ev({ actual: "" })]))[0].actual === "200K", "D15 ručně zadaný výsledek dál platí");

// D19
ok(a.up.length === 0 || b.up.every((e) => B.CURRENCIES.every((c) => JSON.stringify(A.getEventHistoryTrend(e.event, c, a.cal, e.country)) === JSON.stringify(B.getEventHistoryTrend(e.event, c, b.cal, e.country)))), "D19 trend událostí stejný jako dřív", b.up.length + " událostí");
console.log("INFO  výhled 28 párů: " + a.ms.toFixed(0) + " ms > " + b.ms.toFixed(0) + " ms");

// S1, S2
const cl = (x, y) => B.eventDirection({ event: "Unemployment Claims", actual: x, estimate: y });
ok(cl("1.02M", "998K") === -1 && cl("998K", "1.02M") === 1 && cl("1,020K", "998K") === -1, "S2 K, M a tisícové čárky ve stejné jednotce");
ok(CAL.map(B.mapFFEvent).every((e) => A.eventDirection(e) === B.eventDirection(e) && Math.abs(A.surpriseStrength(e) - B.surpriseStrength(e)) < 1e-9), "S2 na skutečných datech žádný rozdíl", CAL.length + " událostí");
const bo = [{ event: "BOJ Policy Rate", country: "JPY", time: new Date(B.T - 3600000).toISOString(), actual: "<1.50%", estimate: "<1.25%" }];
ok(B.getShortTermFundScore("JPY", bo, 1).count === 1, "S1 hodnota se znakem < se nevyřadí");

// D18
const sy = fs.readFileSync("sync.js", "utf8"), arr = (n) => JSON.parse(sy.match(new RegExp("const " + n + "=(\\[[^\\]]*\\])"))[1]), SEC = ["fh", "av", "fmp", "or_key", "openai_key", "oanda_token"];
ok(SEC.every((k) => !arr("KEYS_SCALAR").includes(k) && arr("TRANSIENT").includes(k)), "D18 klíče se nesynchronizují a z cloudu se nevrací");

// D1: skutečný fetch-calendar.js nad kopií dat, podvržená odpověď, žádná síť
(async () => {
  const NOW = Date.parse("2026-12-28T12:00:00Z"), D = fs.mkdtempSync(path.join(os.tmpdir(), "fx2-")); fs.mkdirSync(D + "/data");
  const X = (e) => e.title === "CB Consumer Confidence" && e.date.startsWith("2026-12-22"), N = (e) => e.title === "Ruční bez protějšku";
  const ff = J("data/calendar.json").events.map((e) => { const o = { ...e }; delete o.src; return o; }), right = { ...ff.find(X) };
  for (const f of ["calendar.json", "calendar_hist.json"]) { const d = J("data/" + f), e = d.events.find(X); e.actual = "29.2"; e.src = "manual"; d.events.push({ title: "Ruční bez protějšku", country: "GBP", date: "2026-12-18T07:00:00.000Z", impact: "Medium", actual: "0.9%", forecast: "0.1%", previous: "", src: "manual" }); d.events.sort((p, q) => (p.date < q.date ? -1 : 1)); fs.writeFileSync(D + "/data/" + f, JSON.stringify(d)); }
  for (let d = 26; d < 45; d++) for (let i = 0; i < 20; i++) ff.push({ title: "Test " + i, country: "USD", date: new Date(Date.UTC(2026, 11, d, 10, i)).toISOString(), impact: "Low", actual: "", forecast: "1", previous: "1" });
  const MO = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], RD = Date;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const fetch = async (u) => { const m = /week=([a-z]{3})(\d+)\.(\d+)/.exec(u), t = Date.UTC(+m[3], MO.indexOf(m[1]), +m[2]), s = t - new Date(t).getUTCDay() * DAY; const e = ff.filter((x) => { const q = Date.parse(x.date); return q >= s && q < s + 7 * DAY; }).map((x) => ({ name: x.title, currency: x.country, dateline: Date.parse(x.date) / 1000, impactName: x.impact, actual: x.actual, forecast: x.forecast, previous: x.previous })); return { status: 200, text: async () => "x days: " + JSON.stringify([{ dateline: 0, events: e }]) + " y" }; };
  const log = [], src = fs.readFileSync("scripts/fetch-calendar.js", "utf8"), cwd = process.cwd(); process.chdir(D);
  new Function("require", "Date", "fetch", "setTimeout", "console", "process", src)(require, FD, fetch, (f) => setImmediate(f), { log: (...a) => log.push(a.join(" ")), error: (...a) => log.push("ERR " + a.join(" ")) }, { exit: (c) => { throw new Error("exit " + c); } });
  await new Promise((r) => setTimeout(r, 4000)); process.chdir(cwd);
  const h = JSON.parse(fs.readFileSync(D + "/data/calendar_hist.json", "utf8")).events, x = h.find(X);
  ok(x.actual === right.actual && !x.src, "D1 chybná ruční hodnota se po obnově opraví i v historii", "29.2 > " + x.actual);
  ok(h.some(N) && log.some((l) => l.includes("Ruční bez protějšku")), "D1 ruční událost bez protějšku se jen vypíše, nesmaže");
  fs.rmSync(D, { recursive: true, force: true });
  console.log(bad ? "\nNEPROŠLO: " + bad : "\nVše prošlo."); process.exit(bad ? 1 : 0);
})();
