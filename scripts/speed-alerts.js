// Hlídač RYCHLÉ ZMĚNY SKÓRE PÁRŮ → Telegram. INFORMAČNÍ FILTR, ne obchodní signál
// (výzkum na 99 dnech dat z listopadu 2026 efekt statisticky nepotvrdil, p ≈ 0,15).
//
// Zdroj: data/engine_hist.json (days[YYYY-MM-DD] = { cur:{MĚNA:{score,comp}}, px:{PÁR:cena} };
// dnešní záznam přepisuje scripts/snapshot-engine.js každých 15 min). Používají se jen dny Po–Pá (UTC).
//
//  - skóre páru = skóre základní měny − skóre kotované měny (první 3 písmena − poslední 3),
//  - rychlost = změna skóre páru za 5 obchodních dní; z-skóre této změny napříč všemi 28 páry,
//  - alert: |z| >= 2,0 a zároveň |změna| >= 1,5 bodu,
//  - cena "souhlasí": za 5 dní se pohnula stejným směrem jako skóre o >= 0,5 denní σ
//    (σ ze všech dostupných denních log výnosů do vyhodnocovaného dne, × √5), jinak "nesouhlasí",
//  - co změnu táhlo: dvě největší změny složek rozdílu base−quote; zda hlavně jedna měna (> 70 % změny);
//    zda tržní tah (risk + oil > 60 % součtu |Δ složek|) nebo datový (cot, fund_data, policy, yield),
//  - dedupe: stejný pár + stejný směr dřív než za 5 obchodních dní ne (data/speed_alert_state.json,
//    zapisuje se jen po ÚSPĚŠNÉM odeslání), max 3 alerty ve zprávě podle |z|.
//
// Použití:
//   node scripts/speed-alerts.js                 # vyhodnotí dnešek, odešle Telegram, zapíše stav
//   node scripts/speed-alerts.js --dry           # jen vypíše zprávu (žádné odeslání, žádný zápis)
//   node scripts/speed-alerts.js --date=YYYY-MM-DD   # historický den; vždy jen výpis (nic se neposílá ani nezapisuje)
//   node scripts/speed-alerts.js --test         # pošle na Telegram ZKUŠEBNÍ zprávu (skutečný signál z historie, označený TEST);
//                                               # nic nezapisuje; bez tokenu/chatu nebo při chybě odeslání skončí chybou (exit 1)
// Telegram: SCORE_TELEGRAM_BOT_TOKEN + SCORE_TELEGRAM_CHAT_ID (jako bias-alerts.js). Pokud chybí,
// skript jen vypíše výsledek a nic nezapisuje.
// Export: detect(hist, { date, last }) pro testování.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LOOKBACK = 5;
const MIN_Z = 2.0;
const MIN_DELTA = 1.5;
const AGREE_SIGMA = 0.5;
const SINGLE_CCY_SHARE = 0.7;
const MARKET_SHARE = 0.6;
const MAX_PER_MSG = 3;
const COMPS = ["fund_data", "policy", "yield", "cot", "sent", "season", "oil", "risk"];
const MARKET = ["risk", "oil"];
const DATA = ["cot", "fund_data", "policy", "yield"];
const PAIRS = [
  "EURUSD","USDJPY","GBPUSD","AUDUSD","USDCAD","USDCHF","NZDUSD","EURGBP","EURCHF","EURAUD",
  "EURCAD","EURJPY","EURNZD","GBPCHF","GBPJPY","GBPAUD","GBPCAD","GBPNZD","AUDJPY","AUDCAD",
  "AUDCHF","AUDNZD","NZDJPY","NZDCAD","NZDCHF","CADJPY","CADCHF","CHFJPY",
];

const readJSON = (p, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8")); }
  catch (e) { return fallback; }
};
const isWeekday = (d) => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w >= 1 && w <= 5; };
const escapeTgHtml = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (n, d = 2) => { const r = +n.toFixed(d); return (r >= 0 ? "+" : "") + String(r).replace(".", ","); };

// Počet obchodních dní (Po–Pá) mezi dvěma daty (a < b), a vyloučeno, b zahrnuto.
function tradingDaysBetween(a, b) {
  let n = 0;
  const d = new Date(a + "T00:00:00Z"), end = new Date(b + "T00:00:00Z");
  while (d < end) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() >= 1 && d.getUTCDay() <= 5) n++; }
  return n;
}

function tradingDays(hist) {
  return Object.keys((hist && hist.days) || {}).filter(isWeekday).sort();
}

// Denní σ log výnosů páru ze všech obchodních dní do `upTo` (včetně) — bez pohledu do budoucnosti.
function dailySigma(hist, days, pair, upTo) {
  const rets = [];
  let prev = null;
  for (const d of days) {
    if (d > upTo) break;
    const px = hist.days[d].px && hist.days[d].px[pair];
    if (typeof px === "number" && px > 0) {
      if (prev != null) rets.push(Math.log(px / prev));
      prev = px;
    }
  }
  if (rets.length < 20) return null;
  const m = rets.reduce((a, b) => a + b, 0) / rets.length;
  return Math.sqrt(rets.reduce((a, b) => a + (b - m) ** 2, 0) / (rets.length - 1));
}

function detect(hist, opts = {}) {
  const days = tradingDays(hist);
  const date = opts.date;
  const i = days.indexOf(date);
  if (i < 0) return { date, skipped: "Den " + date + " není v engine_hist.json mezi obchodními dny (Po–Pá).", alerts: [], candidates: [] };
  if (i < LOOKBACK) return { date, skipped: "Málo historie (potřeba " + LOOKBACK + " předchozích obchodních dní).", alerts: [], candidates: [] };
  const t0 = days[i - LOOKBACK];
  if (tradingDaysBetween(t0, date) > LOOKBACK + 2) return { date, skipped: "V historii je díra (" + t0 + " → " + date + ").", alerts: [], candidates: [] };
  const now = hist.days[date], then = hist.days[t0];
  const score = (rec, c) => (rec.cur && rec.cur[c] && typeof rec.cur[c].score === "number") ? rec.cur[c].score : null;

  const rows = [];
  for (const pair of PAIRS) {
    const b = pair.slice(0, 3), q = pair.slice(3);
    const nb = score(now, b), nq = score(now, q), ob = score(then, b), oq = score(then, q);
    if ([nb, nq, ob, oq].some((v) => v == null)) continue;
    rows.push({ pair, b, q, before: ob - oq, after: nb - nq, delta: (nb - nq) - (ob - oq), dB: nb - ob, dQ: nq - oq });
  }
  if (rows.length < 10) return { date, skipped: "Málo párů s kompletními daty.", alerts: [], candidates: [] };
  const mean = rows.reduce((a, r) => a + r.delta, 0) / rows.length;
  const sd = Math.sqrt(rows.reduce((a, r) => a + (r.delta - mean) ** 2, 0) / rows.length) || 1e-9;
  rows.forEach((r) => { r.z = (r.delta - mean) / sd; });

  const cands = [];
  for (const r of rows) {
    if (Math.abs(r.z) < MIN_Z || Math.abs(r.delta) < MIN_DELTA) continue;
    r.dir = r.delta > 0 ? "BUY" : "SELL";

    // Cena
    const pn = now.px && now.px[r.pair], po = then.px && then.px[r.pair];
    const sigD = dailySigma(hist, days, r.pair, date);
    r.pxPct = null; r.pxSigma = null; r.agrees = null;
    if (typeof pn === "number" && typeof po === "number" && po > 0 && sigD) {
      const lr = Math.log(pn / po);
      r.pxPct = (pn / po - 1) * 100;
      r.pxSigma = lr / (sigD * Math.sqrt(LOOKBACK));
      r.agrees = Math.sign(lr) === Math.sign(r.delta) && Math.abs(r.pxSigma) >= AGREE_SIGMA;
    }

    // Složky rozdílu base − quote
    const cmp = (rec, k) => {
      const cb = rec.cur[r.b] && rec.cur[r.b].comp, cq = rec.cur[r.q] && rec.cur[r.q].comp;
      const vb = cb && typeof cb[k] === "number" ? cb[k] : 0, vq = cq && typeof cq[k] === "number" ? cq[k] : 0;
      return vb - vq;
    };
    const dc = COMPS.map((k) => ({ k, d: cmp(now, k) - cmp(then, k) }));
    const totAbs = dc.reduce((a, x) => a + Math.abs(x.d), 0) || 1e-9;
    r.top = dc.slice().sort((a, b2) => Math.abs(b2.d) - Math.abs(a.d)).slice(0, 2);
    const ccyTot = Math.abs(r.dB) + Math.abs(r.dQ) || 1e-9;
    const bShare = Math.abs(r.dB) / ccyTot;
    r.ccy = bShare >= SINGLE_CCY_SHARE ? { c: r.b, share: bShare, d: r.dB }
      : (1 - bShare) >= SINGLE_CCY_SHARE ? { c: r.q, share: 1 - bShare, d: r.dQ } : null;
    r.mktShare = dc.filter((x) => MARKET.includes(x.k)).reduce((a, x) => a + Math.abs(x.d), 0) / totAbs;
    r.dataShare = dc.filter((x) => DATA.includes(x.k)).reduce((a, x) => a + Math.abs(x.d), 0) / totAbs;
    r.kind = r.mktShare > MARKET_SHARE ? "tržní tah" : r.dataShare > MARKET_SHARE ? "datový tah" : "smíšený tah";
    cands.push(r);
  }
  cands.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));

  const last = opts.last || {};
  const alerts = cands.filter((r) => {
    const prev = last[r.pair];
    return !(prev && prev.dir === r.dir && tradingDaysBetween(prev.date, date) < LOOKBACK);
  }).slice(0, MAX_PER_MSG);
  return { date, from: t0, mean, sd, n: rows.length, candidates: cands, alerts };
}

function formatMessage(res, opts = {}) {
  const e = escapeTgHtml;
  const blocks = res.alerts.map((r) => {
    const px = r.pxSigma == null ? "cena: nedostupná"
      : `cena ${fmt(r.pxPct)} % (${fmt(r.pxSigma, 1)} σ) — ${r.agrees ? "souhlasí" : "nesouhlasí"}`;
    const advice = r.agrees === true
      ? "NEHONIT, čekat na pullback do zóny (v datech často vyčerpání)."
      : r.agrees === false
        ? "Sledovat vstup až po sweepu/struktuře ve směru skóre (v datech mírné pokračování 3–5 dní)."
        : "Cena nedostupná — bez doporučení ke vstupu.";
    const comps = r.top.map((x) => `${e(x.k)} ${fmt(x.d)}`).join(", ");
    const ccy = r.ccy ? `hlavně ${e(r.ccy.c)} (${Math.round(r.ccy.share * 100)} % změny)` : "obě měny";
    return `<b>${e(r.pair)} ${e(r.dir)}</b>\nskóre ${fmt(r.before)} → ${fmt(r.after)} (Δ ${fmt(r.delta)}, z ${fmt(r.z, 1)})\n`
      + `${px}\n${e(advice)}\nTah: ${e(r.kind)} (trh ${Math.round(r.mktShare * 100)} %, data ${Math.round(r.dataShare * 100)} %), ${ccy}; složky: ${comps}`;
  });
  const head = opts.test
    ? `⚡ <b>TEST — ukázka zprávy hlídače rychlosti skóre</b>\n(skutečný signál z historie, ${e(res.date)}; není to aktuální alert)`
    : `⚡ <b>Rychlá změna skóre</b> — ${e(res.date)} (za ${LOOKBACK} obch. dní)`;
  return head + "\n\n" + blocks.join("\n\n") + "\n\n<i>Hypotéza/filtr, ne obchodní signál.</i>";
}

async function sendTelegram(token, chatId, text) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    if (!r.ok) { console.log("Telegram send fail", r.status); return false; }
    return true;
  } catch (e) { console.log("Telegram send error", e.message); return false; }
}

async function main() {
  const args = process.argv.slice(2);
  const dry = args.includes("--dry");
  const dateArg = (args.find((a) => a.startsWith("--date=")) || "").slice(7);
  const hist = readJSON("data/engine_hist.json", null);
  if (!hist || !hist.days) { console.log("Chybí data/engine_hist.json."); return; }

  if (args.includes("--test")) {
    const sample = detect(hist, { date: "2026-10-29" });
    if (sample.skipped || !sample.alerts.length) { console.log("Zkušební vzorek není v historii k dispozici."); process.exit(1); }
    const tTok = (process.env.SCORE_TELEGRAM_BOT_TOKEN || "").trim();
    const tChat = (process.env.SCORE_TELEGRAM_CHAT_ID || "").trim();
    if (!tTok || !tChat) { console.log("Chybí SCORE_TELEGRAM_BOT_TOKEN/SCORE_TELEGRAM_CHAT_ID — zkušební zpráva neodeslána."); process.exit(1); }
    const ok = await sendTelegram(tTok, tChat, formatMessage({ date: sample.date, alerts: sample.alerts.slice(0, 1) }, { test: true }));
    console.log(ok ? "Zkušební zpráva odeslána na Telegram." : "Zkušební zpráva se nepodařila odeslat.");
    if (!ok) process.exit(1);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const date = dateArg || today;
  if (!dateArg && !isWeekday(today)) { console.log("Víkend (" + today + ") — ceny jsou stale, nic nevyhodnocuji."); return; }
  if (dateArg && !/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) { console.log("Neplatné --date, očekávám YYYY-MM-DD."); return; }

  const state = readJSON("data/speed_alert_state.json", { last: {} });
  const res = detect(hist, { date, last: state.last || {} });
  if (res.skipped) { console.log(res.skipped); return; }
  console.log(`Den ${res.date} vs ${res.from}: ${res.n} párů, kandidátů ${res.candidates.length}, po dedupe ${res.alerts.length}.`);
  if (!res.alerts.length) { console.log("Žádný nový alert."); return; }

  const text = formatMessage(res);
  const token = (process.env.SCORE_TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.SCORE_TELEGRAM_CHAT_ID || "").trim();
  if (dry || dateArg || !token || !chatId) {
    console.log(text.replace(/<[^>]+>/g, ""));
    console.log(dry || dateArg ? "(jen výpis — nic neodesláno, stav nezapsán)" : "Chybí SCORE_TELEGRAM_BOT_TOKEN/SCORE_TELEGRAM_CHAT_ID — nic neposláno, stav nezapsán.");
    return;
  }
  if (await sendTelegram(token, chatId, text)) {
    const last = Object.assign({}, state.last);
    res.alerts.forEach((r) => { last[r.pair] = { dir: r.dir, date: res.date }; });
    fs.writeFileSync(path.join(ROOT, "data", "speed_alert_state.json"), JSON.stringify({ last }));
    console.log("Odesláno " + res.alerts.length + " alert(ů).");
  }
}

module.exports = { detect, formatMessage, tradingDaysBetween };
if (require.main === module) main().catch((e) => { console.error("FATAL", e.message); process.exit(1); });
