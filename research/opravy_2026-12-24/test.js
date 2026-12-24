// Kontrola oprav K1, K2b, K3, D12, D13. Jen čte, nic nezapisuje, nic neposílá.
// Spuštění z kořene repozitáře: node research/opravy_2026-12-24/test.js [cesta k původnímu engine.js]
const fs = require("fs");
const J = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const DAY = 86400000;
let bad = 0;
const ok = (c, t, x) => { if (!c) bad++; console.log((c ? "OK    " : "CHYBA ") + t + (x === undefined ? "" : " | " + x)); };
function load(o = {}) {
  const T = Date.parse(o.now || J("data/analyzer_state.json").asof), RD = Date;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
  const store = o.store || {};
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; }, key: (i) => Object.keys(store)[i], get length() { return Object.keys(store).length; } };
  const cot = o.cot || J("data/cot_hist.json");
  if (!store.cot_hist) store.cot_hist = JSON.stringify(cot.weeks);
  store.oil_wti_v1 = JSON.stringify({ data: J("data/oil.json"), ts: T });
  const fetch = async (u) => { const p = String(u).split("?")[0]; const d = p === "data/cot_hist.json" ? cot : J(p); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(d)) }; };
  const src = fs.readFileSync(o.engine || "engine.js", "utf8") + (o.sync ? "\n" + fs.readFileSync("sync.js", "utf8").replace("window.Sync={", "window.__merge=smartMerge; window.Sync={") : "");
  const names = [...new Set([...src.matchAll(/^(?:async )?function ([A-Za-z_$][\w$]*)|^(?:const|let|var) ([A-Za-z_$][\w$]*)=/gm)].map((m) => m[1] || m[2]))];
  const win = {}, quiet = { log() {}, warn() {}, error() {} };
  const E = new Function("window", "localStorage", "Date", "fetch", "console", src + "\n;return {" + names.join(",") + ",set:(p,v)=>{_PRICES=p;_VIX_LATEST=v;}};")(win, ls, FD, fetch, quiet);
  E.set(J("data/prices.json"), J("data/vix.json"));
  E.store = store; E.win = win;
  return E;
}
function score(E) {
  const ev = J("data/calendar_hist.json").events.map(E.mapFFEvent);
  E.autoUpdateFromCalendar(ev); E.applyAutoRiskSentiment();
  const cal = E.capEventsWindow(ev, E.FUND_HIST_WINDOW_WEEKS), s = {};
  const sent = J("data/retail_hist.json").points.at(-1).ccy;
  for (const c of E.CURRENCIES) s[c] = E.scoreCurrency(cal, c, E.getLatestCOTScores(), sent);
  return { s, cal, up: E.deriveUpcomingFromEvents(ev), pairs: E.rankPairs(s, {}) };
}
const keys = (E) => Object.keys(JSON.parse(E.store.cot_hist)).sort();
const nums = (E, r) => E.CURRENCIES.map((c) => r.s[c].score.toFixed(2)).join(" ");
(async () => {
  const old = process.argv[2], full = J("data/cot_hist.json");
  const cut = { ...full, weeks: Object.fromEntries(Object.entries(full.weeks).filter(([k]) => k <= "2026-12-16")) };
  // K1
  const srv = load({ cot: cut }), rs = score(srv);
  ok(keys(srv).at(-1) === "2026-12-16", "K1 server bere středeční report", keys(srv).slice(-3).join(" "));
  const shifted = { ...cut.weeks }; shifted["2026-12-15"] = { ...shifted["2026-12-14"], src: "server" }; delete shifted["2026-12-14"];
  const cli = load({ cot: cut, store: { cot_hist: JSON.stringify(shifted) } });
  await cli.fetchActionCOTHistory();
  ok(!keys(cli).includes("2026-12-15") && keys(cli).includes("2026-12-14"), "K1 prohlížeč zahodil posunutou kopii", keys(cli).slice(-3).join(" "));
  ok(nums(srv, rs) === nums(cli, score(cli)), "K1 server = prohlížeč", nums(srv, rs));
  const sy = load({ sync: true }), w = { scores: {}, src: "server" };
  const m = sy.win.__merge({ _obj: { cot_hist: { "2026-12-14": w, "2026-12-16": w } } }, { _obj: { cot_hist: { "2026-12-08": w, "2026-12-15": w } } });
  ok(Object.keys(m._obj.cot_hist).sort().join() === "2026-12-08,2026-12-14,2026-12-16", "K1 cloud nevrátil posunutou kopii", Object.keys(m._obj.cot_hist).sort().join(" "));
  ok(!srv.isValidCOTWeekKey("2026-12-19") && !srv.isValidCOTWeekKey("2026-12-02") && srv.cotWeekKey("2025-11-10") === "2025-11-11", "K1 víkend a stará historie beze změny");
  const fr = (now) => { const E = load({ now, cot: cut }); return E.getDataFreshness().find((x) => x.label === "COT").level; };
  ok(fr("2026-12-23T19:00:00Z") === "ok" && fr("2026-12-23T22:00:00Z") === "warn", "K1 čerstvost před a po středečním reportu", fr("2026-12-23T19:00:00Z") + " / " + fr("2026-12-23T22:00:00Z"));
  // K2b
  const evs = J("data/calendar.json").events, end = Math.max(...evs.map((e) => Date.parse(e.date)).filter(Number.isFinite));
  const at = async (t, engine) => { const E = load({ now: new Date(t).toISOString(), engine }); await E.fetchActionCalendar(); const r = score(E); return { E, r, f: r.pairs.map((p) => E.buildForecastV5(p, r.s, r.cal, r.up)) }; };
  const after = await at(end + 3 * DAY), k = after.E.getDataFreshness().find((x) => x.label === "Kalendář");
  ok(k.level === "bad", "K2b po konci kalendáře červená", k.note);
  ok(after.f.every((f) => f.newsLabel === "⚠ kalendář neúplný" && f.hoursToNews === 999 && !/Žádné klíčové/.test(f.desc)), "K2b výhled hlásí neznámo", after.f[0].desc);
  const early = await at(end - 13 * DAY);
  ok(early.f.every((f) => f.calKnown), "K2b s daty dopředu bez falešného upozornění");
  // K3
  const src = fs.readFileSync("scripts/fetch-vix.js", "utf8"), body = src.slice(src.indexOf("function classifyRegime"));
  const cls = new Function(body.slice(0, body.search(/\r?\n\}/) + 3) + ";return classifyRegime")();
  const reg = (v, prev, base) => cls([base || v, v, v, v, v, v].map((value) => ({ value })), prev).regime;
  ok(reg(14.9, "NEUTRAL") === "NEUTRAL" && reg(14.4, "NEUTRAL") === "RISK_ON" && reg(15.4, "RISK_ON") === "RISK_ON" && reg(15.6, "RISK_ON") === "NEUTRAL", "K3 vstup pod 14,5, výstup od 15,5");
  ok(reg(20.1, "NEUTRAL") === "RISK_OFF" && reg(19.9, "RISK_OFF") === "NEUTRAL" && reg(15.2, "RISK_ON", 13) === "RISK_OFF", "K3 hranice 20 a pětidenní změna beze změny");
  // Srovnání s původním enginem na dnešních datech
  if (old) {
    const a = load({ engine: old }), b = load(), x = nums(a, score(a)), y = nums(b, score(b));
    console.log("INFO  skóre před: " + x + "\nINFO  skóre po:   " + y);
    const o = await at(end + 3 * DAY, old);
    ok(o.f.every((f, i) => f.prob === after.f[i].prob), "K2b procenta výhledu se nezměnila");
  }
  console.log(bad ? "\nNEPROŠLO: " + bad : "\nVše prošlo.");
  process.exit(bad ? 1 : 0);
})();
