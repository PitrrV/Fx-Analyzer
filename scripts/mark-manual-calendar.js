#!/usr/bin/env node
// Zpětné označení ručně doplněných záznamů kalendáře polem src:"manual" (D1/D2 z auditu 24. 12. 2026).
// Dnešní data/calendar.json a data/calendar_hist.json se porovnají s verzí z POSLEDNÍHO AUTOMATICKÉHO stažení
// (2. 12. 2026, commit „chore: update calendar“ s updated 2026-12-02T12:15:41Z). Záznamu, který je v dnešní verzi
// přidaný nebo má jinou hodnotu actual/forecast/previous, se doplní src:"manual". Až se stahování obnoví, hodnota
// ze zdroje takový záznam v calendar_hist.json přepíše (viz fetch-calendar.js). Nic jiného se nemění.
// Použití:
//   node scripts/mark-manual-calendar.js --base-dir=<složka s calendar.json a calendar_hist.json z 2. 12.> [--apply] [--list]
//   node scripts/mark-manual-calendar.js --base=<sha commitu> [--apply] [--list]   (čte přes git show, vyžaduje dostupný commit)
// Bez --apply jen vypíše počty (a s --list i seznam). NESPOUŠTĚT S --apply v repozitáři bez rozhodnutí Petra (mění data/).
const fs = require("fs"), { execSync } = require("child_process");
const args = process.argv.slice(2), has = (x) => args.includes(x), opt = (n) => (args.find((a) => a.startsWith("--" + n + "=")) || "").slice(n.length + 3);
const baseDir = opt("base-dir"), baseSha = opt("base"), apply = has("--apply"), list = has("--list");
if (!baseDir && !baseSha) { console.error("Zadej --base-dir=<složka> nebo --base=<sha>."); process.exit(2); }
const FILES = ["data/calendar.json", "data/calendar_hist.json"], F = ["actual", "forecast", "previous"];
const readBase = (f) => baseDir ? fs.readFileSync(baseDir + "/" + f.split("/").pop(), "utf8") : execSync(`git show ${baseSha}:${f}`, { maxBuffer: 1 << 28 }).toString();
const key = (e) => e.country + "|" + e.title + "|" + e.date;
let totalMarked = 0;
for (const f of FILES) {
  const cur = JSON.parse(fs.readFileSync(f, "utf8")), orig = JSON.stringify(cur), base = JSON.parse(readBase(f));
  const bm = new Map(base.events.map((e) => [key(e), e]));
  let added = 0, changedActual = 0, changedOther = 0, already = 0; const rows = [];
  for (const e of cur.events) {
    const b = bm.get(key(e));
    let why = null;
    if (!b) { why = "přidáno"; added++; }
    else if (F.some((k) => (b[k] || "") !== (e[k] || ""))) { why = F.filter((k) => (b[k] || "") !== (e[k] || "")).join("+"); (b.actual || "") !== (e.actual || "") ? changedActual++ : changedOther++; }
    if (!why) continue;
    if (e.src === "manual") { already++; continue; }
    rows.push(`${e.date.slice(0, 16)} ${e.country} ${e.title} [${why}]`);
    if (apply) e.src = "manual";
  }
  const marked = rows.length; totalMarked += marked;
  // Kontrola: mimo pole src se nesmí změnit nic.
  const check = JSON.parse(JSON.stringify(cur)); check.events.forEach((e) => { if (e.src === "manual") delete e.src; });
  const origNoSrc = JSON.parse(orig); origNoSrc.events.forEach((e) => { if (e.src === "manual") delete e.src; });
  const same = JSON.stringify(check) === JSON.stringify(origNoSrc);
  console.log(`${f}: základ ${base.events.length} událostí (updated ${base.updated}), dnes ${cur.events.length}; k označení ${marked} (přidáno ${added}, změněný výsledek ${changedActual}, změněný odhad/předchozí ${changedOther}), už označeno ${already}; mimo src beze změny: ${same ? "ANO" : "NE — CHYBA"}`);
  if (list) rows.forEach((r) => console.log("  " + r));
  if (apply && marked) fs.writeFileSync(f, JSON.stringify(cur));
}
console.log(apply ? `Zapsáno: ${totalMarked} záznamů označeno src:"manual".` : "(SUCHÝ BĚH — nic nezapsáno; přidej --apply, ale jen po rozhodnutí Petra)");
