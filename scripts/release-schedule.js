#!/usr/bin/env node
// Plán "kdy se podívat na výsledky" pro daný den (UTC): kdy vyjdou fundamentální události a kdy po nich (+15 min)
// se má spustit postup `výsledky` (vyhledání výsledků a zápis do Analyzeru). Jen čte data/calendar.json.
//   node scripts/release-schedule.js [YYYY-MM-DD] [--fresh] [--json]      (výchozí den = zítřek UTC)
// Pravidla: každý čas vydání High události (NFP, CPI, rozhodnutí bank…) = vlastní kontrola za +15 min;
// Medium/Low s číslem (forecast nebo previous) se slučují do tří dávek (do 12:00, 12:00–16:00, po 16:00 UTC),
// každá se kontroluje 15 min po poslední události dávky. Projevy bez čísel se vynechávají. Víkend = prázdný plán.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const a = process.argv.slice(2), FRESH = a.includes("--fresh"), JSON_OUT = a.includes("--json");
const dayArg = a.find((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
const ROOT = path.join(__dirname, "..");
const day = dayArg || new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const dow = new Date(day + "T00:00:00Z").getUTCDay();
const read = (rel) => FRESH ? execFileSync("git", ["show", "origin/main:" + rel], { cwd: ROOT, maxBuffer: 1 << 28 }).toString() : fs.readFileSync(path.join(ROOT, rel), "utf8");
const cal = JSON.parse(read("data/calendar.json"));
let status = null; try { status = JSON.parse(read("data/calendar_status.json")); } catch (e) {}
const CCY = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"];
const evs = cal.events.filter((e) => e.date.slice(0, 10) === day && CCY.includes(e.country) && (e.forecast || e.previous) && ["High", "Medium", "Low"].includes(e.impact)).sort((x, y) => x.date.localeCompare(y.date));
const plus15 = (iso) => new Date(Date.parse(iso) + 15 * 60e3).toISOString();
const wakes = [];
const high = evs.filter((e) => e.impact === "High"), rest = evs.filter((e) => e.impact !== "High");
const byTime = {}; high.forEach((e) => { const t = e.date.slice(0, 16); (byTime[t] = byTime[t] || []).push(e); });
Object.keys(byTime).sort().forEach((t) => wakes.push({ kind: "High", releaseUTC: byTime[t][0].date, checkAtUTC: plus15(byTime[t][0].date), events: byTime[t].map((e) => `${e.country} ${e.title}`) }));
const batches = [["do 12:00", (h) => h < 12], ["12:00–16:00", (h) => h >= 12 && h < 16], ["po 16:00", (h) => h >= 16]];
for (const [name, f] of batches) {
  const b = rest.filter((e) => f(new Date(e.date).getUTCHours() + new Date(e.date).getUTCMinutes() / 60));
  if (b.length) wakes.push({ kind: "dávka " + name, releaseUTC: b[b.length - 1].date, checkAtUTC: plus15(b[b.length - 1].date), events: b.map((e) => `${e.country} ${e.title} (${e.impact})`) });
}
wakes.sort((x, y) => x.checkAtUTC.localeCompare(y.checkAtUTC));
const plan = { day, weekday: dow, weekend: dow === 0 || dow === 6, calendarUpdated: cal.updated, calendarStatusOk: !status || status.ok !== false, eventsTotal: evs.length, wakes: (dow === 0 || dow === 6) ? [] : wakes };
if (JSON_OUT) console.log(JSON.stringify(plan, null, 2));
else {
  console.log(`Plán kontrol výsledků pro ${day} (${plan.weekend ? "víkend: nic" : plan.eventsTotal + " událostí s číslem"}; kalendář z ${cal.updated}${plan.calendarStatusOk ? "" : "; POZOR: stahování nefunguje, časy jsou z doby posledního stažení"})`);
  plan.wakes.forEach((w) => console.log(`- ${w.checkAtUTC.slice(11, 16)} UTC (${w.kind}; vydání ${w.releaseUTC.slice(11, 16)}): ${w.events.slice(0, 6).join("; ")}${w.events.length > 6 ? "; … +" + (w.events.length - 6) : ""}`));
}
