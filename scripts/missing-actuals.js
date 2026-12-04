#!/usr/bin/env node
// Vypíše události z data/calendar.json, které už měly vyjít, ale nemají actual (kandidáti pro agenta `vysledky`).
// Použití: node scripts/missing-actuals.js [--fresh] [--days=3] [--json]
//   --fresh čte z origin/main (po `git fetch -q origin main`); --days = jak daleko do minulosti (výchozí 3 dny)
// Bere jen události s neprázdným forecast nebo previous (projevy a "Speaks" bez čísel se vynechají) u 8 hlavních měn.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const a = process.argv.slice(2), FRESH = a.includes("--fresh"), JSON_OUT = a.includes("--json");
const days = +((a.find((x) => x.startsWith("--days=")) || "--days=3").slice(7)) || 3;
const ROOT = path.join(__dirname, "..");
const txt = FRESH ? execFileSync("git", ["show", "origin/main:data/calendar.json"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString() : fs.readFileSync(path.join(ROOT, "data/calendar.json"), "utf8");
const cal = JSON.parse(txt), now = Date.now();
const CCY = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"];
const rows = cal.events.filter((e) => { const t = Date.parse(e.date); return CCY.includes(e.country) && !e.actual && (e.forecast || e.previous) && t <= now - 20 * 60e3 && t >= now - days * 864e5; }).sort((x, y) => x.date.localeCompare(y.date))
  .map((e) => ({ country: e.country, title: e.title, date: e.date.slice(0, 10), time: e.date.slice(11, 16), impact: e.impact, forecast: e.forecast || "", previous: e.previous || "" }));
if (JSON_OUT) console.log(JSON.stringify(rows, null, 2));
else { console.log(`Chybí actual: ${rows.length} (posledních ${days} dní; data z ${cal.updated})`); rows.forEach((r) => console.log(`${r.date} ${r.time} ${r.country} ${r.impact.padEnd(6)} | ${r.title} | fc ${r.forecast || "—"} prev ${r.previous || "—"}`)); }
