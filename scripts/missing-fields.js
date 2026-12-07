#!/usr/bin/env node
// Výpis událostí z data/calendar.json, kterým chybí actual / forecast / previous (8 měn), od zadaného dne.
// Použití: node scripts/missing-fields.js [--from=2026-12-02] [--days=N] [--json] [--fresh]
//   --days=N: výhled N dní dopředu (výchozí 1,5 dne; pro nedělní přípravu týdne --days=7)
//   --fresh: před čtením udělá git fetch + čte origin/main:data/calendar.json
// Pravidla: actual chybí = událost už vyšla (>=20 min) a má forecast nebo previous;
//           forecast/previous chybí = jen Medium/High (u Low a projevů je prázdné pole běžné).
const { execSync } = require("child_process");
const a = process.argv.slice(2), has = (x) => a.includes(x);
const from = (a.find((x) => x.startsWith("--from=")) || "--from=2026-12-02").slice(7);
let raw;
if (has("--fresh")) { try { execSync("git fetch -q origin main", { stdio: "ignore" }); raw = execSync("git show origin/main:data/calendar.json", { maxBuffer: 1 << 28 }).toString(); } catch (e) {} }
if (!raw) raw = require("fs").readFileSync("data/calendar.json", "utf8");
const horizonDays = parseFloat((a.find((x) => x.startsWith("--days=")) || "--days=1.5").slice(7));
const c = JSON.parse(raw), C = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"], now = Date.now();
const SKIP = /speaks|testifies|press conference|minutes|accounts|holiday|statement|auction|bond|bill|note/i;
const out = [];
for (const e of c.events) {
  if (!C.includes(e.country) || (e.date || "").slice(0, 10) < from) continue;
  const t = Date.parse(e.date); if (t > now + horizonDays * 86400e3) continue; // jen vyšlé a nejbližší dny (výchozí 1,5)
  const miss = [];
  if (t < now - 20 * 60e3 && !e.actual && (e.forecast || e.previous)) miss.push("actual");
  if ((e.impact === "High" || e.impact === "Medium") && !SKIP.test(e.title)) { if (!e.forecast) miss.push("forecast"); if (!e.previous) miss.push("previous"); }
  if (miss.length) out.push({ date: e.date, country: e.country, impact: e.impact, title: e.title, forecast: e.forecast || "", previous: e.previous || "", actual: e.actual || "", missing: miss });
}
if (has("--json")) console.log(JSON.stringify(out, null, 1));
else { console.log(`Chybí pole: ${out.length} událostí od ${from} (data z ${c.updated})`); for (const o of out) console.log(`${o.date.slice(0, 16).replace("T", " ")} ${o.country} ${o.impact.padEnd(6)}| ${o.title} | fc ${o.forecast || "—"} prev ${o.previous || "—"} act ${o.actual || "—"} → chybí: ${o.missing.join(",")}`); }
