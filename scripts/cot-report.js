#!/usr/bin/env node
// COT přehled pro agenta „cot“ (jen čtení): změny pozic nejnovějšího záznamu proti předchozímu a proti ~4 týdnům zpět,
// percentily za 52 týdnů, nejsilnější pohyby a kandidáti na páry. Funguje i při zveřejňování 2x týdně (po–st):
// záznamy se porovnávají podle DATA, ne podle počtu „týdnů“ (do 16. 12. 2026 byly jen úterky).
// Použití: node scripts/cot-report.js [--fresh] [--json]   (--fresh = git fetch + čtení z origin/main)
const { execSync } = require("child_process");
const fs = require("fs");
const a = process.argv.slice(2), has = (x) => a.includes(x);
function read(f) {
  if (has("--fresh")) { try { execSync("git fetch -q origin main", { stdio: "ignore" }); return execSync("git show origin/main:data/" + f, { maxBuffer: 1 << 28 }).toString(); } catch (e) {} }
  return fs.readFileSync("data/" + f, "utf8");
}
const C = ["EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD", "USD"];
const hist = JSON.parse(read("cot_hist.json")), keys = Object.keys(hist.weeks).sort();
const last = keys[keys.length - 1], prev = keys[keys.length - 2];
const day = (d) => Date.parse(d + "T00:00:00Z");
const ago = (days) => { const t = day(last) - days * 86400e3; let best = null; for (const k of keys) if (day(k) <= t) best = k; return best; };
const k4 = ago(28);
const pct = (arr, v) => Math.round((100 * arr.filter((x) => x <= v).length) / arr.length);
const win52 = keys.filter((k) => day(k) >= day(last) - 365 * 86400e3);
const row = (k, c) => hist.weeks[k] && hist.weeks[k].raw && hist.weeks[k].raw[c];
const out = { updated: hist.updated, last, prev, gapDays: (day(last) - day(prev)) / 86400e3, base4w: k4, entriesLast14d: keys.filter((k) => day(k) > day(last) - 14 * 86400e3), cur: {} };
for (const c of C) {
  const r = row(last, c), p = row(prev, c), q = k4 && row(k4, c);
  if (!r) continue;
  const lv = win52.map((k) => row(k, c)).filter(Boolean).map((x) => x.levNet), as = win52.map((k) => row(k, c)).filter(Boolean).map((x) => x.assetNet);
  out.cur[c] = {
    lev: r.levNet, levD: p ? r.levNet - p.levNet : null, levD4: q ? r.levNet - q.levNet : null, levPct: pct(lv, r.levNet),
    asset: r.assetNet, assetD: p ? r.assetNet - p.assetNet : null, assetD4: q ? r.assetNet - q.assetNet : null, assetPct: pct(as, r.assetNet),
    levRatio: +(r.levRatio * 100).toFixed(0), assetRatio: +(r.assetRatio * 100).toFixed(0),
    score: hist.weeks[last].scores[c], scoreD: p ? +(hist.weeks[last].scores[c] - hist.weeks[prev].scores[c]).toFixed(1) : null,
    extreme: r.extreme && r.extreme.level, flow: r.flow,
    flipLev: p && Math.sign(p.levNet) !== Math.sign(r.levNet) ? (r.levNet > 0 ? "short→long" : "long→short") : null,
    flipAsset: p && Math.sign(p.assetNet) !== Math.sign(r.assetNet) ? (r.assetNet > 0 ? "short→long" : "long→short") : null,
  };
}
// největší pohyby (v % rozsahu 52 t. daného ukazatele, ať jsou měny srovnatelné)
const moves = [];
for (const c of C) {
  for (const [who, key] of [["lev. fondy", "levNet"], ["asset manažeři", "assetNet"]]) {
    const vals = win52.map((k) => row(k, c)).filter(Boolean).map((x) => x[key]); const rng = Math.max(...vals) - Math.min(...vals) || 1;
    const p = row(prev, c), r = row(last, c); if (!p || !r) continue;
    moves.push({ c, who, d: r[key] - p[key], dPctRange: +((100 * (r[key] - p[key])) / rng).toFixed(0) });
  }
}
out.topMoves = moves.sort((x, y) => Math.abs(y.dPctRange) - Math.abs(x.dPctRange)).slice(0, 6);
// kandidáti na páry: rozdíl COT skóre (základní − kotační), +shoda směru lev. fondů a asset manažerů
const pairs = [];
// páry ve standardním pořadí měn přímo z engine.js (STANDARD_PAIRS), ne abecedně
const eng = fs.readFileSync("engine.js", "utf8"), blk = eng.slice(eng.indexOf("const STANDARD_PAIRS=["), eng.indexOf("];", eng.indexOf("const STANDARD_PAIRS=[")));
for (const m of blk.matchAll(/base:"([A-Z]{3})",quote:"([A-Z]{3})"/g)) {
  const b = m[1], q = m[2], cb = out.cur[b], cq = out.cur[q]; if (!cb || !cq) continue;
  const d = +(cb.score - cq.score).toFixed(1);
  pairs.push({ pair: b + q, cotDiff: d, dir: d > 0 ? "BUY" : "SELL", scoreMove: +((cb.scoreD || 0) - (cq.scoreD || 0)).toFixed(1), crowded: [cb.extreme, cq.extreme].filter((e) => e === "EXTREME" || e === "HIGH").length });
}
out.pairs = pairs.sort((x, y) => Math.abs(y.cotDiff) - Math.abs(x.cotDiff)).slice(0, 8);
out.pairsMoved = pairs.slice().sort((x, y) => Math.abs(y.scoreMove) - Math.abs(x.scoreMove)).slice(0, 5);
try { // zlato
  const g = JSON.parse(read("gold_cot.json")).hist, gk = Object.keys(g).sort(), gl = g[gk[gk.length - 1]], gp = g[gk[gk.length - 2]];
  const mm = gk.slice(-52).map((k) => g[k].mMoneyNet);
  out.gold = { date: gk[gk.length - 1], prevDate: gk[gk.length - 2], mm: gl.mMoneyNet, mmD: gl.mMoneyNet - gp.mMoneyNet, mmPct: pct(mm, gl.mMoneyNet), prodMerc: gl.prodMercNet, oi: gl.openInterest, oiD: gl.openInterest - gp.openInterest };
} catch (e) {}
if (has("--json")) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`COT: nejnovější ${last}, předchozí ${prev} (odstup ${out.gapDays} d), základ pro 4t ${k4}; stažení ${hist.updated}`);
  console.log(`Záznamy za posledních 14 dní: ${out.entriesLast14d.join(", ")}`);
  console.log("\nMěna | fondy net (Δ, Δ4t, pct52) | asset net (Δ, Δ4t, pct52) | skóre (Δ) | extrém | obrat");
  for (const c of C) { const x = out.cur[c]; if (x) console.log(`${c} | ${x.lev} (${x.levD}, ${x.levD4}, p${x.levPct}) | ${x.asset} (${x.assetD}, ${x.assetD4}, p${x.assetPct}) | ${x.score} (${x.scoreD}) | ${x.extreme} | fondy ${x.flipLev || "—"}, asset ${x.flipAsset || "—"}`); }
  console.log("\nNejvětší pohyby (v % 52t rozsahu):"); for (const m of out.topMoves) console.log(`  ${m.c} ${m.who}: ${m.d} (${m.dPctRange}% rozsahu)`);
  console.log("\nPáry s největším COT rozdílem skóre:"); for (const p of out.pairs) console.log(`  ${p.pair} ${p.dir} diff ${p.cotDiff} (změna ${p.scoreMove}, přeplněných stran ${p.crowded})`);
  console.log("\nPáry, kterým se COT rozdíl změnil nejvíc:"); for (const p of out.pairsMoved) console.log(`  ${p.pair} ${p.dir} diff ${p.cotDiff} (změna ${p.scoreMove})`);
  if (out.gold) console.log(`\nZlato ${out.gold.date}: Managed Money ${out.gold.mm} (Δ ${out.gold.mmD}, p${out.gold.mmPct}), komerční ${out.gold.prodMerc}, OI ${out.gold.oi} (Δ ${out.gold.oiD})`);
}
