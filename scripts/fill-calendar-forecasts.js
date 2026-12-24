#!/usr/bin/env node
// Ruční doplnění chybějícího "forecast" (očekávání) a/nebo "previous" (předchozí, i revidovaná hodnota) do data/calendar.json a data/calendar_hist.json,
// když kalendář nejde stáhnout (výpadek ForexFactory). Sesterský skript k fill-calendar-actuals.js.
// Vstup: [{ "country": "EUR", "title": "Sentix Investor Confidence", "date": "2026-12-07", "forecast": "1.9", "previous": "2.4" }, ...]
//   (každá položka musí mít aspoň jedno z polí forecast / previous)
// Použití: node scripts/fill-calendar-forecasts.js vstup.json [--apply] [--force]
// Pojistky: událost musí existovat PŘESNĚ jednou, dosavadní hodnota musí být prázdná (přepis, např. revize previous, jen s --force).
const fs = require("fs");
const args = process.argv.slice(2);
const apply = args.includes("--apply"), force = args.includes("--force");
const file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Použití: node scripts/fill-calendar-forecasts.js vstup.json [--apply] [--force]"); process.exit(2); }
const input = JSON.parse(fs.readFileSync(file, "utf8"));
if (!Array.isArray(input)) { console.error("Vstup musí být pole objektů."); process.exit(2); }
const FIELDS = ["forecast", "previous"];
const ok = (v) => typeof v === "string" && v.trim();
const bad = input.filter((x) => !x || !x.country || !x.title || !/^\d{4}-\d{2}-\d{2}$/.test(x.date || "") || !FIELDS.some((k) => ok(x[k])) || FIELDS.some((k) => x[k] != null && !ok(x[k])));
if (bad.length) { console.error("Neplatné položky:", JSON.stringify(bad)); process.exit(2); }
let problems = 0, changed = 0; const out = {};
for (const f of ["data/calendar.json", "data/calendar_hist.json"]) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")); let n = 0;
  for (const x of input) {
    const m = d.events.filter((e) => e.country === x.country && e.title === x.title && (e.date || "").slice(0, 10) === x.date);
    if (m.length !== 1) { if (f === "data/calendar.json") { console.log(`✗ ${x.country} ${x.title} ${x.date}: nalezeno ${m.length} událostí — přeskočeno`); problems++; } continue; }
    const e = m[0];
    for (const k of FIELDS) {
      if (!ok(x[k])) continue;
      const val = x[k].trim();
      if (e[k] && e[k] !== val && !force) { if (f === "data/calendar.json") { console.log(`✗ ${x.country} ${x.title} ${x.date}: už má ${k} "${e[k]}" (nový "${val}") — bez --force nepřepisuji`); problems++; } continue; }
      if (e[k] === val) continue;
      if (f === "data/calendar.json") console.log(`✓ ${x.country} ${x.title} ${x.date}: ${k} "${e[k] || ""}" → "${val}"  (actual ${e.actual || "—"})`);
      e[k] = val; e.src = "manual"; n++;
    }
  }
  out[f] = { d, n }; changed += n;
}
console.log(apply ? "" : "\n(SUCHÝ BĚH — nic nezapsáno; přidej --apply)");
if (apply) {
  for (const [f, { d, n }] of Object.entries(out)) if (n) fs.writeFileSync(f, JSON.stringify(d));
  console.log(`Zapsáno: ${changed} změn (calendar.json ${out["data/calendar.json"].n}, calendar_hist.json ${out["data/calendar_hist.json"].n}).`);
}
process.exit(problems ? 1 : 0);
