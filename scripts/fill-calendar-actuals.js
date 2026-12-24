#!/usr/bin/env node
// Ruční doplnění chybějících "actual" hodnot do data/calendar.json a data/calendar_hist.json,
// když kalendář nejde stáhnout (výpadek ForexFactory, viz data/calendar_status.json).
// DOČASNÁ NÁPLAST: po obnově stahování hodnoty přepíše běžný cron správnými daty.
//
// Vstup: JSON soubor s polem  [{ "country": "USD", "title": "ISM Services PMI", "date": "2026-12-03", "actual": "52.6" }, ...]
//   (date = den události v UTC jako v kalendáři; hodnota ve stejném formátu jako ostatní: "76K", "3.3M", "2.0%", "1.54B", "51.5")
// Použití:
//   node scripts/fill-calendar-actuals.js vstup.json            # SUCHÝ BĚH: jen ukáže, co by se změnilo
//   node scripts/fill-calendar-actuals.js vstup.json --apply    # zapíše
// Pojistky: událost musí existovat PŘESNĚ jednou (country + title + den ±0), dosavadní actual musí být prázdný
// (přepsat existující hodnotu jde jen s --force), formát JSON zůstává kompaktní, mění se jen pole actual + withActual.
const fs = require("fs");
const args = process.argv.slice(2);
const apply = args.includes("--apply"), force = args.includes("--force");
const file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Použití: node scripts/fill-calendar-actuals.js vstup.json [--apply] [--force]"); process.exit(2); }
const input = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(input)) { console.error("Vstup musí být pole objektů."); process.exit(2); }
const bad = input.filter((x) => !x || !x.country || !x.title || !/^\d{4}-\d{2}-\d{2}$/.test(x.date || "") || typeof x.actual !== "string" || !x.actual.trim());
if (bad.length) { console.error("Neplatné položky:", JSON.stringify(bad)); process.exit(2); }
let problems = 0, changed = 0;
const out = {};
for (const f of ["data/calendar.json", "data/calendar_hist.json"]) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")); let n = 0;
  for (const x of input) {
    const m = d.events.filter((e) => e.country === x.country && e.title === x.title && (e.date || "").slice(0, 10) === x.date);
    if (m.length !== 1) { if (f === "data/calendar.json") { console.log(`✗ ${x.country} ${x.title} ${x.date}: nalezeno ${m.length} událostí — přeskočeno`); problems++; } continue; }
    const e = m[0], val = x.actual.trim();
    if (e.actual && e.actual !== val && !force) { if (f === "data/calendar.json") { console.log(`✗ ${x.country} ${x.title} ${x.date}: už má actual "${e.actual}" (nový "${val}") — bez --force nepřepisuji`); problems++; } continue; }
    if (e.actual === val) continue;
    if (f === "data/calendar.json") console.log(`✓ ${x.country} ${x.title} ${x.date}: "${e.actual || ""}" → "${val}"  (forecast ${e.forecast || "—"}, previous ${e.previous || "—"})`);
    e.actual = val; e.src = "manual"; n++;
  }
  if ("withActual" in d) d.withActual = d.events.filter((e) => e.actual).length;
  out[f] = { d, n }; changed += n;
}
console.log(apply ? "" : "\n(SUCHÝ BĚH — nic nezapsáno; přidej --apply)");
if (apply) {
  for (const [f, { d, n }] of Object.entries(out)) if (n) fs.writeFileSync(f, JSON.stringify(d));
  console.log(`Zapsáno: ${changed} změn (calendar.json ${out["data/calendar.json"].n}, calendar_hist.json ${out["data/calendar_hist.json"].n}).`);
}
process.exit(problems ? 1 : 0);
