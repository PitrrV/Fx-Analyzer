// Hlídač RYCHLOSTI skóre párů (jen čtení dat, volitelně Telegram).
//
// Rychlost páru = změna jeho skóre (diff = skóre základní měny − skóre kotační měny,
// stejně jako `diff` v analyzer_state.json) za 5 obchodních dní, z data/engine_hist.json.
// Alert, pokud je pár zároveň:
//   - statisticky odlehlý: |z| >= 2, kde z je průřezové z-skóre jeho Δ mezi všemi
//     páry z STANDARD_PAIRS v daný den (tj. "mění se výrazně rychleji než ostatní"),
//   - a věcně významný: |Δ| >= 1,5 bodu.
// Vyhodnocuje se VŽDY jen poslední obchodní den (po–pá) v engine_hist.
//
// POZNÁMKA K DEFINICI: z-skóre je průřezové (přes páry v jeden den). Páry nejsou
// nezávislé (28 párů je odvozeno z 8 měn), takže |z| >= 2 je heuristický filtr, ne test
// významnosti. Výzkum na 99 dnech (listopad 2026) efekt statisticky nepotvrdil.
//
// Použití:
//   node scripts/speed-alerts.js --dry   # jen vypíše, nic neposílá
//   node scripts/speed-alerts.js         # pošle Telegram (SCORE_TELEGRAM_BOT_TOKEN/CHAT_ID)
// Skript NIC nezapisuje do repa (žádný stavový soubor) — opakované spuštění téhož dne
// pošle alert znovu.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DRY = process.argv.includes("--dry");
const LOOKBACK = 5;       // obchodních dní
const MIN_Z = 2;
const MIN_ABS_DELTA = 1.5;

const PAIRS = [
  ["EURUSD","EUR","USD"],["USDJPY","USD","JPY"],["GBPUSD","GBP","USD"],["AUDUSD","AUD","USD"],
  ["USDCAD","USD","CAD"],["USDCHF","USD","CHF"],["NZDUSD","NZD","USD"],["EURGBP","EUR","GBP"],
  ["EURCHF","EUR","CHF"],["EURAUD","EUR","AUD"],["EURCAD","EUR","CAD"],["EURJPY","EUR","JPY"],
  ["EURNZD","EUR","NZD"],["GBPCHF","GBP","CHF"],["GBPJPY","GBP","JPY"],["GBPAUD","GBP","AUD"],
  ["GBPCAD","GBP","CAD"],["GBPNZD","GBP","NZD"],["AUDJPY","AUD","JPY"],["AUDCAD","AUD","CAD"],
  ["AUDCHF","AUD","CHF"],["AUDNZD","AUD","NZD"],["NZDJPY","NZD","JPY"],["NZDCAD","NZD","CAD"],
  ["NZDCHF","NZD","CHF"],["CADJPY","CAD","JPY"],["CADCHF","CAD","CHF"],["CHFJPY","CHF","JPY"],
];

const isWeekday = (d) => { const w = new Date(d + "T00:00:00Z").getUTCDay(); return w >= 1 && w <= 5; };
const f = (x, n = 2) => (x >= 0 ? "+" : "") + x.toFixed(n).replace(".", ",");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function load() {
  const e = JSON.parse(fs.readFileSync(path.join(ROOT, "data/engine_hist.json"), "utf8"));
  const days = Object.keys(e.days).filter(isWeekday).sort();
  if (days.length <= LOOKBACK) throw new Error("Málo obchodních dnů v engine_hist.json");
  return { E: e.days, days };
}

function evaluate() {
  const { E, days } = load();
  const t1 = days[days.length - 1];
  const t0 = days[days.length - 1 - LOOKBACK];
  const now = E[t1], then = E[t0];
  const rows = [];
  for (const [pair, b, q] of PAIRS) {
    const sn = (now.cur[b] && now.cur[b].score), sq = (now.cur[q] && now.cur[q].score);
    const on = (then.cur[b] && then.cur[b].score), oq = (then.cur[q] && then.cur[q].score);
    if ([sn, sq, on, oq].some((v) => typeof v !== "number")) continue;
    const diffNow = sn - sq, diffThen = on - oq;
    const delta = diffNow - diffThen;
    const pxNow = now.px && now.px[pair], pxThen = then.px && then.px[pair];
    let priceAgrees = null, pxChg = null;
    if (typeof pxNow === "number" && typeof pxThen === "number" && pxThen) {
      pxChg = (pxNow / pxThen - 1) * 100;
      priceAgrees = Math.sign(pxChg) === Math.sign(delta);
    }
    rows.push({ pair, b, q, diffNow, diffThen, delta, pxChg, priceAgrees });
  }
  const n = rows.length;
  const mean = rows.reduce((a, r) => a + r.delta, 0) / n;
  const sd = Math.sqrt(rows.reduce((a, r) => a + (r.delta - mean) ** 2, 0) / n) || 1;
  rows.forEach((r) => { r.z = (r.delta - mean) / sd; });

  const drivers = (cur) => {
    const comps = new Set([...Object.keys((now.cur[cur] || {}).comp || {}), ...Object.keys((then.cur[cur] || {}).comp || {})]);
    const out = [];
    comps.forEach((k) => {
      const a = ((now.cur[cur] || {}).comp || {})[k], b = ((then.cur[cur] || {}).comp || {})[k];
      const va = typeof a === "object" && a ? a.value : a, vb = typeof b === "object" && b ? b.value : b;
      if (typeof va === "number" && typeof vb === "number" && Math.abs(va - vb) >= 0.05) out.push([k, va - vb]);
    });
    return out.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 3);
  };

  const alerts = rows
    .filter((r) => Math.abs(r.z) >= MIN_Z && Math.abs(r.delta) >= MIN_ABS_DELTA)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .map((r) => {
      const dBase = now.cur[r.b].score - then.cur[r.b].score, dQuote = now.cur[r.q].score - then.cur[r.q].score;
      const lead = Math.abs(dBase) >= Math.abs(dQuote) ? r.b : r.q;
      return Object.assign(r, { dir: r.delta > 0 ? "BUY" : "SELL", dBase, dQuote, lead, drv: drivers(lead) });
    });
  return { t0, t1, mean, sd, n, alerts, rows };
}

function format(res) {
  const lines = [`Rychlost skóre — ${res.t1} (změna za ${LOOKBACK} obch. dní od ${res.t0})`];
  for (const a of res.alerts) {
    const px = a.priceAgrees === null ? "cena: n/a"
      : (a.priceAgrees ? "cena už souhlasí" : "cena zatím nesouhlasí") + ` (${f(a.pxChg)} %)`;
    const drv = a.drv.length ? a.drv.map(([k, v]) => `${k} ${f(v)}`).join(", ") : "bez výrazné složky";
    lines.push(`${a.pair} ${a.dir}: skóre ${f(a.diffThen)} → ${f(a.diffNow)} (Δ ${f(a.delta)}, z ${f(a.z, 1)}), ${px}. Táhne ${a.lead} (${f(a.lead === a.b ? a.dBase : a.dQuote)}): ${drv}.`);
  }
  lines.push("Informační filtr, ne obchodní signál (efekt statisticky nepotvrzen).");
  return lines.join("\n");
}

async function sendTelegram(text) {
  const token = (process.env.SCORE_TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.SCORE_TELEGRAM_CHAT_ID || "").trim();
  if (!token || !chatId) { console.log("Chybí SCORE_TELEGRAM_BOT_TOKEN/SCORE_TELEGRAM_CHAT_ID — nic neposláno."); return; }
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: esc(text), parse_mode: "HTML", disable_web_page_preview: true }),
  });
  console.log(r.ok ? "Telegram odeslán." : "Telegram chyba " + r.status);
}

(async () => {
  const res = evaluate();
  console.log(`Obchodní den ${res.t1} vs ${res.t0}; ${res.n} párů, průměrné Δ ${f(res.mean)}, sd ${res.sd.toFixed(2).replace(".", ",")}.`);
  if (!res.alerts.length) {
    console.log(`Žádný nový alert (práh |z| ≥ ${MIN_Z} a |Δ| ≥ ${MIN_ABS_DELTA}).`);
    const top = res.rows.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3);
    console.log("Nejrychlejší: " + top.map((r) => `${r.pair} Δ${f(r.delta)} z${f(r.z, 1)}`).join("; "));
    return;
  }
  const text = format(res);
  console.log(text);
  if (!DRY) await sendTelegram(text);
  else console.log("(--dry: nic neodesláno)");
})().catch((e) => { console.error("Chyba:", e.message); process.exit(1); });
