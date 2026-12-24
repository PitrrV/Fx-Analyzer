#!/usr/bin/env node
// Ruční DOPLNĚNÍ CHYBĚJÍCÍCH UDÁLOSTÍ do data/calendar.json a data/calendar_hist.json, když kalendář nejde stáhnout (výpadek ForexFactory)
// a poslední automatické stažení (2. 12.) ještě neobsahovalo události pozdějšího týdne. Sesterský skript k fill-calendar-actuals.js / fill-calendar-forecasts.js.
// DOČASNÁ NÁPLAST: po obnově stahování kalendář přepíše běžný cron.
// Vstup: [{ "country": "USD", "title": "Core PCE Price Index m/m", "date": "2026-12-23T13:30:00.000Z", "impact": "High", "forecast": "0.2%", "previous": "0.3%" }, ...]
//   date = čas události v UTC (ISO, s Z); impact = High | Medium | Low; forecast/previous nepovinné.
// Použití: node scripts/add-calendar-events.js vstup.json [--apply]      (bez --apply je to suchý běh)
// Pojistky: událost se stejným country+title+date už nesmí existovat (přeskočí se), actual se nezakládá, pole zůstanou seřazená podle data, formát je kompaktní.
const fs = require("fs");
const args = process.argv.slice(2), apply = args.includes("--apply"), file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Použití: node scripts/add-calendar-events.js vstup.json [--apply]"); process.exit(2); }
const input = JSON.parse(fs.readFileSync(file, "utf8"));
const IMP = ["High", "Medium", "Low"], CUR = ["USD", "EUR", "GBP", "JPY", "CHF", "CAD", "AUD", "NZD"];
const bad = input.filter((x) => !x || !CUR.includes(x.country) || !x.title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x.date || "") || !IMP.includes(x.impact));
if (bad.length) { console.error("Neplatné položky:", JSON.stringify(bad)); process.exit(2); }
let added = 0, skipped = 0; const out = {};
for (const f of ["data/calendar.json", "data/calendar_hist.json"]) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")); let n = 0;
  for (const x of input) {
    if (d.events.some((e) => e.country === x.country && e.title === x.title && e.date === x.date)) { if (f === "data/calendar.json") { console.log(`– ${x.country} ${x.title} ${x.date}: už existuje — přeskočeno`); skipped++; } continue; }
    d.events.push({ title: x.title, country: x.country, date: x.date, impact: x.impact, actual: "", forecast: x.forecast || "", previous: x.previous || "", src: "manual" }); n++;
    if (f === "data/calendar.json") console.log(`+ ${x.date.slice(0, 16)} ${x.country} ${x.impact.padEnd(6)}| ${x.title} | fc ${x.forecast || "—"} prev ${x.previous || "—"}`);
  }
  if (n) d.events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if ("count" in d) d.count = d.events.length; if ("eventsTotal" in d) d.eventsTotal = d.events.length;
  out[f] = { d, n }; added += n;
}
console.log(apply ? "" : "\n(SUCHÝ BĚH — nic nezapsáno; přidej --apply)");
if (apply) { for (const [f, { d, n }] of Object.entries(out)) if (n) fs.writeFileSync(f, JSON.stringify(d)); console.log(`Přidáno: ${added} událostí (calendar.json ${out["data/calendar.json"].n}, calendar_hist.json ${out["data/calendar_hist.json"].n}), přeskočeno ${skipped}.`); }
