// Telegram alerty na DISKRÉTNÍ, kvalitativní události — nahrazuje dřívější
// scripts/score-alerts.js (alert na |Δ diff| >= 1.0 OD POSLEDNÍHO ALERTU).
// Ten měl reálný problém: baseline "poslední odeslaná hodnota" mohla být
// klidně 16+ dní stará (pár se dlouho nehnul), takže pomalý plíživý drift
// vypadal ve zprávě stejně dramaticky jako čerstvý 36h pohyb — uživatel to
// označil za nepřehledné/nepoužitelné (2026-09-18).
//
// Nový přístup — dvě věci, které appka už stejně počítá pro UI, jen se
// zatím neposílaly na Telegram:
//   1) OTOČENÍ BIASU (BUY↔SELL flip) — stejná detekce jako panel "⚡ Otočení
//      biasu" v appce (engine.js: updateBiasFlips/getRecentFlips). Diskrétní
//      binární událost, ne kontinuální číslo — buď se bias otočil, nebo ne.
//   2) RP+ER EXHAUSTION signál — stejná karta jako v detailu páru/zlata/
//      US100 ("RP + ER — exhaustion signál"). Alertuje se na NÁBĚŽNOU HRANU
//      (signál se právě objevil), ne opakovaně každých 15 min, dokud trvá —
//      a od 2026-10-11 i na SESTUPNOU HRANU (signál zmizel/RP opustil zónu,
//      ve které vznikl = appka ho přestane ukazovat): uživatel chtěl vědět i
//      KDY a JAK signál skončil, ne jen že nový vznikl (appka to dřív jen
//      potichu přestala ukazovat, bez zprávy). Stav teď navíc nese cenu PŘI
//      vzniku signálu (onsetPrice), aby alert o konci mohl rovnou ukázat
//      výsledek (cena teď vs. tehdy) — stejná metodika/práh jako appka a
//      scripts/backtest-rper*.js (MIN_MOVE_PCT=0.05%, pod tím "šum").
//
// Stav = data/bias_alert_state.json — VÝHRADNĚ tohoto skriptu, nezávislé na
// "bias_state" v localStorage prohlížeče (to řídí per-zařízení UI panel);
// tenhle soubor je jen serverová paměť "co už bylo odesláno".
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const readJSON = (p, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8")); }
  catch (e) { return fallback; }
};

function computeLive(prevBiasState) {
  const store = {};
  const localStorageStub = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };

  const cotHist = readJSON("data/cot_hist.json", { weeks: {} });
  store["cot_hist"] = JSON.stringify(cotHist.weeks || {});
  try { const oil = readJSON("data/oil.json", null); if (oil) store["oil_wti_v1"] = JSON.stringify({ data: oil, ts: Date.now() }); } catch (e) {}
  let retailLatest = null;
  try { const rh = readJSON("data/retail_hist.json", null); if (rh && Array.isArray(rh.points) && rh.points.length) retailLatest = rh.points[rh.points.length - 1]; } catch (e) {}
  const prices = readJSON("data/prices.json", null);
  const vix = readJSON("data/vix.json", null);

  // Zlato/US100 — jen POSLEDNÍ záznam/okno stačí (scoreGold/scoreUS100 čtou
  // vždy jen nejnovější datum), žádná potřeba akumulované historie napříč
  // běhy jako u FX cot_hist.
  store["gold_cot_hist"] = JSON.stringify(readJSON("data/gold_cot.json", { hist: {} }).hist || {});
  store["gold_retail_hist"] = JSON.stringify(readJSON("data/gold_retail.json", { points: [] }).points || []);
  const goldPrice = readJSON("data/gold_price.json", null); if (goldPrice) store["gold_price"] = JSON.stringify(goldPrice);
  store["us100_cot_hist"] = JSON.stringify(readJSON("data/us100_cot.json", { hist: {} }).hist || {});
  store["us100_retail_hist"] = JSON.stringify(readJSON("data/us100_retail.json", { points: [] }).points || []);
  store["us100_macro"] = JSON.stringify(readJSON("data/us100_macro.json", {}));
  const us100Price = readJSON("data/us100_price.json", null); if (us100Price) store["us100_price"] = JSON.stringify(us100Price);

  // Flip-detekce potřebuje svůj předchozí stav (viz hlavička souboru).
  store["bias_state"] = JSON.stringify(prevBiasState || {});

  const engineSrc = fs.readFileSync(path.join(ROOT, "engine.js"), "utf8");
  const exportsList = [
    "CURRENCIES", "STANDARD_PAIRS", "FUND_HIST_WINDOW_WEEKS",
    "mapFFEvent", "capEventsWindow", "scoreCurrency", "rankPairs",
    "getLatestCOTScores", "loadCOT", "loadSentiment",
    "autoUpdateFromCalendar", "applyAutoRiskSentiment",
    "buildGoldPair", "scoreGold", "scoreUS100",
    "updateBiasFlips", "getRecentFlips", "deriveUpcomingFromEvents",
    "getRangePosition", "getEfficiencyRatio", "getPairPrice",
    "getGoldRangePosition", "getGoldEfficiencyRatio",
    "getUS100RangePosition", "getUS100EfficiencyRatio",
    "loadGoldPrice", "loadUS100Price",
    "computeWindowAvgPath",
  ].join(",");
  const factory = new Function(
    "window", "localStorage", "__prices", "__vix",
    engineSrc + "\n;if(__prices){_PRICES=__prices;}\nif(__vix){_VIX_LATEST=__vix;}\nreturn {" + exportsList + "};"
  );
  const E = factory({}, localStorageStub, prices, vix);

  // Eventy pro flipy a upcoming: stejně jako appka (refreshData() v index.html) se do
  // deriveUpcomingFromEvents a getRecentFlips předávají MAPOVANÉ eventy (výstup mapFFEvent,
  // pole event/time/estimate), ne syrové z JSON (title/date) — se syrovými se příčina
  // otočení nikdy nenajde (parseEventTime(undefined) = NaN).
  const calHist = readJSON("data/calendar_hist.json", null);
  const rawEvents = (calHist && Array.isArray(calHist.events) && calHist.events.length) ? calHist.events : (readJSON("data/calendar.json", { events: [] }).events || []);
  const events = rawEvents.map(E.mapFFEvent);
  try { E.autoUpdateFromCalendar(events); } catch (e) {}
  try { E.applyAutoRiskSentiment(); } catch (e) {}
  const calScoring = E.capEventsWindow(events, E.FUND_HIST_WINDOW_WEEKS);
  const cotScores = E.getLatestCOTScores() || E.loadCOT();
  const sent = (retailLatest && retailLatest.ccy) || E.loadSentiment();

  const sc = {};
  for (const c of E.CURRENCIES) sc[c] = E.scoreCurrency(calScoring, c, cotScores, sent);

  // score_hist seed pro scoreGold()/scoreUS100() (USD-inverzní komponenta) —
  // server nemá persistovanou "score_hist" napříč běhy jako prohlížeč, ale
  // potřebuje jen DNEŠNÍ číslo, ne historii, takže stačí dosadit čerstvě
  // spočtené skóre pod dnešní datum.
  const today = new Date().toISOString().slice(0, 10);
  const shSeed = {}; E.CURRENCIES.forEach((c) => { shSeed[c] = sc[c].score; });
  store["score_hist"] = JSON.stringify({ [today]: shSeed });

  let ranked = E.rankPairs(sc, {});
  let goldScoreObj = null;
  try { goldScoreObj = E.scoreGold(); } catch (e) {}
  if (goldScoreObj) ranked = ranked.concat([E.buildGoldPair(goldScoreObj)]);

  let us100ScoreObj = null;
  try { us100ScoreObj = E.scoreUS100(); } catch (e) {}

  const up = E.deriveUpcomingFromEvents(events);

  return { E, ranked, sc, events, up, goldScoreObj, us100ScoreObj };
}

// Port getRPERSignal() z index.html (FXApp metoda) do samostatné funkce —
// STEJNÁ logika/prahy/PF tabulka, jen bez React/self. Viz komentář u
// getRPERSignal v index.html — dřívější fundamentální blokování (souhlas se
// směrem chase → signál se vůbec nepošle) bylo zrušeno (2026-10-02): čestné
// přeměření na 72denním okně ukázalo, že filtr kvalitu aktuálně ZHORŠUJE
// (70.1 %/PF1.28 bez filtru vs 63.2 %/PF1.03 s filtrem) a schovával reálně
// profitabilní signály (CADCHF LONG 22.9, +0.49 %, nikdy neposláno). fundBucket
// zůstává jako informační kontext v samotné zprávě, nic už neblokuje.
function rpErSignal(E, p, sbScore, sqScore) {
  let rp = null, er = null;
  try {
    if (p.isGold) { rp = E.getGoldRangePosition(10); er = E.getGoldEfficiencyRatio(10); }
    else if (p.isUS100) { rp = E.getUS100RangePosition(10); er = E.getUS100EfficiencyRatio(10); }
    else { rp = E.getRangePosition(p.pair, 10); er = E.getEfficiencyRatio(p.pair, 10); }
  } catch (e) {}
  if (!rp || !er) return null;
  const diff = (sbScore || 0) - (sqScore || 0), NEUTRAL = 0.3;
  const bandPF = (type, e) => {
    const bands = type === "SHORT" ? [[0.5, 0.65, 1.19], [0.65, 0.8, 1.37], [0.8, 1.01, 2.45]] : [[0.2, 0.35, 1.66], [0.35, 0.5, 1.39], [0.5, 0.65, 1.64]];
    const b = bands.find(([lo, hi]) => e >= lo && e < hi) || bands[bands.length - 1];
    return b[2];
  };
  if (rp.rp >= 0.8 && er.er > 0.5) {
    return { type: "SHORT", rp: rp.rp, er: er.er, diff, pf: bandPF("SHORT", er.er), fundBucket: diff > NEUTRAL ? "proti" : diff < -NEUTRAL ? "souhlas" : "neutral" };
  }
  if (rp.rp <= 0.2 && er.er >= 0.2 && er.er < 0.65) {
    return { type: "LONG", rp: rp.rp, er: er.er, diff, pf: bandPF("LONG", er.er), fundBucket: diff < -NEUTRAL ? "proti" : diff > NEUTRAL ? "souhlas" : "neutral" };
  }
  return null;
}

// Port loadSeasonalRadar()/radarRow z index.html — STEJNÝ algoritmus a prahy
// (±30 obch. dní kolem dneška, ER≥0.6, |pohyb|≥1 %, dnešek uvnitř švihu + 5denní
// grace), jen čte server/data/fx_daily/{PAIR}.json místo browser fetch. Appka
// dřív tenhle radar nikde neukládala/nealertovala — uživatel musel kliknout
// "Spočítat" ručně, takže i dávno platný sezónní pattern appka nikdy sama
// neohlásila (zjištěno v auditu 2026-10-05, uživatel: "appka tu křivku zná
// dávno dopředu, měla by o tom hlásit sama, ne čekat na ruční klik").
function seasonalRadarSignal(E, pair) {
  const daily = readJSON("data/fx_daily/" + pair + ".json", null);
  if (!daily || !Array.isArray(daily.dates) || daily.dates.length < 200) return null;
  const path = E.computeWindowAvgPath(daily, 1, 1, 12, 31, 20);
  if (!path || !path.avg || path.avg.length < 60) return null;
  const K = 30, now = new Date();
  const avg = path.avg, dates = path.dates;
  let todayIdx = -1, bestDist = Infinity;
  for (let i = 0; i < dates.length; i++) {
    const d = new Date(dates[i]); if (isNaN(d)) continue;
    const dist = Math.abs((d.getMonth() + 1) - (now.getMonth() + 1)) * 31 + Math.abs(d.getDate() - now.getDate());
    if (dist < bestDist) { bestDist = dist; todayIdx = i; }
  }
  if (todayIdx < 0) return null;
  const lo = Math.max(0, todayIdx - K), hi = Math.min(avg.length - 1, todayIdx + K);
  let minIdx = lo, maxIdx = lo;
  for (let i = lo; i <= hi; i++) { if (avg[i] < avg[minIdx]) minIdx = i; if (avg[i] > avg[maxIdx]) maxIdx = i; }
  if (minIdx === maxIdx) return null;
  const s = Math.min(minIdx, maxIdx), e = Math.max(minIdx, maxIdx);
  const net = +(avg[e] - avg[s]).toFixed(2);
  let sumAbs = 0; for (let i = s + 1; i <= e; i++) sumAbs += Math.abs(avg[i] - avg[i - 1]);
  const er = sumAbs ? +(Math.abs(net) / sumAbs).toFixed(3) : 0;
  const containsToday = todayIdx >= s && todayIdx <= e + 5;
  if (!containsToday || er < 0.6 || Math.abs(net) < 1.0) return null;
  return { dir: minIdx < maxIdx ? "LONG" : "SHORT", er, net, from: dates[s], to: dates[e] };
}

function escapeTgHtml(s) { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
async function sendTelegramMessage(token, chatId, text) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
    if (!r.ok) { console.log("Telegram send fail", r.status, await r.text()); return false; }
    return true;
  } catch (e) { console.log("Telegram send error", e.message); return false; }
}

(async () => {
  const state = readJSON("data/bias_alert_state.json", { biasState: {}, rpEr: {}, seasonal: {} });
  const prevBiasState = state.biasState || {};
  const { E, ranked, sc, events, up, goldScoreObj, us100ScoreObj } = computeLive(prevBiasState);

  // ── 1) OTOČENÍ BIASU ────────────────────────────────────────────────────
  const newBiasState = E.updateBiasFlips(ranked);
  const FLIP_COOLDOWN_MS = 24 * 3600000, nowMs = Date.now();
  const flipSent = Object.assign({}, state.flipSent);
  const flippedPairs = Object.keys(newBiasState).filter((pair) => {
    const now = newBiasState[pair], prev = prevBiasState[pair], sent = flipSent[pair];
    if (!now || !now.flippedAt) return false;
    if (sent && nowMs - sent.at < FLIP_COOLDOWN_MS) return false;
    if (sent) return now.dir !== sent.dir && now.flippedAt > sent.at;
    return !prev || prev.flippedAt !== now.flippedAt;
  });
  // getRecentFlips dá zdarma "driver" (která měna/event flip nejspíš způsobil)
  // — okno 2h stačí s rezervou na to, co jsme právě detekovali jako nové výš.
  const recentFlips = flippedPairs.length ? E.getRecentFlips(ranked, events, up, 72) : [];
  const flipMoves = flippedPairs.map((pair) => recentFlips.find((f) => f.pair === pair)).filter(Boolean);
  flipMoves.forEach((f) => { flipSent[f.pair] = { dir: f.to, at: nowMs }; });

  // ── 2) RP+ER EXHAUSTION (náběžná hrana) ─────────────────────────────────
  // rpEr ukládá {type,since} místo prostého typu — "since" appka čte
  // (fetchActionBiasAlertState/getRPERSince v engine.js), aby mohla ukázat
  // "trvá už X dní". Starý formát (prostý string) se bere jako "typ bez
  // known since" — při prvním běhu po týhle změně se "since" nastaví na teď,
  // i když signál mohl běžet už dřív (jednorázová mez, dřív se to netrackovalo).
  const prevRpEr = state.rpEr || {};
  const prevType = (pair) => { const r = prevRpEr[pair]; return r && typeof r === "object" ? r.type : (r || null); };
  const prevSince = (pair) => { const r = prevRpEr[pair]; return r && typeof r === "object" ? r.since : null; };
  const prevOnsetPrice = (pair) => { const r = prevRpEr[pair]; return r && typeof r === "object" && typeof r.onsetPrice === "number" ? r.onsetPrice : null; };
  const nowIso = new Date().toISOString();
  // Cena PRO alert kontext — stejný live snapshot appka ukazuje v kartě
  // (data/prices.json rates / gold_price.current / us100_price.current), ne
  // historická denní uzávěrka — "teď" má smysl jen pro live porovnání se
  // "since" cenou, ne pro přesnou kalibraci (na to je scripts/backtest-rper*).
  const livePriceFor = (p) => {
    try {
      if (p.isGold) { const g = E.loadGoldPrice(); return g && typeof g.current === "number" ? g.current : null; }
      if (p.isUS100) { const u = E.loadUS100Price(); return u && typeof u.current === "number" ? u.current : null; }
      return E.getPairPrice(p.pair);
    } catch (e) { return null; }
  };
  const RPER_MIN_MOVE_PCT = 0.05; // stejný práh jako backtest/appka — pod tím je "beze změny/šum", ne výsledek
  const resolveOutcome = (type, onsetPrice, nowPrice) => {
    if (onsetPrice == null || nowPrice == null || !isFinite(onsetPrice) || !isFinite(nowPrice) || onsetPrice === 0) return null;
    const pctChange = ((nowPrice - onsetPrice) / onsetPrice) * 100;
    const predictedDown = type === "SHORT";
    const moved = Math.abs(pctChange) > RPER_MIN_MOVE_PCT;
    const correct = moved && ((predictedDown && pctChange < 0) || (!predictedDown && pctChange > 0));
    return { pctChange: +pctChange.toFixed(3), outcome: !moved ? "CHOP" : correct ? "CORRECT" : "WRONG" };
  };
  const newRpEr = {};
  const rpErMoves = [];
  // VYČERPÁNÍ signálu (sestupná hrana) — RP opustil zónu, ve které vznikl
  // (appka si to stejně musí přepočítat, ale appka to nikde neoznamuje — jen
  // si signál z karty/sidebaru potichu "ztratí"). Uživatel chtěl vědět, KDY
  // konkrétní signál skončil a JAK dopadl (ne jen že nový vznikl), ať ví, k
  // čemu se vztahuje (stejný pár/typ jako v otevírací zprávě).
  const rpErResolved = [];
  const trackRpEr = (p, sig) => {
    const pType = prevType(p.pair);
    const livePrice = livePriceFor(p);
    if (sig) {
      const carryOnset = sig.type === pType ? prevOnsetPrice(p.pair) : null;
      newRpEr[p.pair] = { type: sig.type, since: (sig.type === pType && prevSince(p.pair)) || nowIso, onsetPrice: carryOnset != null ? carryOnset : livePrice };
      if (sig.type !== pType) rpErMoves.push({ pair: p.pair, ...sig });
    } else {
      newRpEr[p.pair] = null;
    }
    if (pType && (!sig || sig.type !== pType)) {
      const result = resolveOutcome(pType, prevOnsetPrice(p.pair), livePrice);
      rpErResolved.push({ pair: p.pair, type: pType, since: prevSince(p.pair), result });
    }
  };
  for (const p of ranked) {
    const sbScore = p.isGold ? goldScoreObj.score : sc[p.base].score;
    const sqScore = p.isGold ? sc.USD.score : sc[p.quote].score;
    trackRpEr(p, rpErSignal(E, p, sbScore, sqScore));
  }
  if (us100ScoreObj) {
    const us100Pair = { pair: "US100", isUS100: true };
    trackRpEr(us100Pair, rpErSignal(E, us100Pair, us100ScoreObj.score, 0));
  }

  // ── 3) SEZÓNNÍ RADAR (náběžná hrana) ────────────────────────────────────
  // Stejné "since" carry-forward jako RP+ER výš — appka tenhle radar dřív
  // uměla jen ručně na vyžádání (viz hlavička seasonalRadarSignal). Jen FX
  // (STANDARD_PAIRS) — zlato/US100 nemají data/fx_daily/*.json.
  const prevSeason = state.seasonal || {};
  const prevSeasonDir = (pair) => { const r = prevSeason[pair]; return r ? r.dir : null; };
  const prevSeasonSince = (pair) => { const r = prevSeason[pair]; return r ? r.since : null; };
  const newSeason = {};
  const seasonMoves = [];
  for (const p of E.STANDARD_PAIRS) {
    const sig = seasonalRadarSignal(E, p.pair);
    const pDir = prevSeasonDir(p.pair);
    newSeason[p.pair] = sig ? { dir: sig.dir, since: (sig.dir === pDir && prevSeasonSince(p.pair)) || nowIso, er: sig.er, net: sig.net, from: sig.from, to: sig.to } : null;
    if (sig && sig.dir !== pDir) seasonMoves.push({ pair: p.pair, ...sig });
  }

  const dLbl = (s) => { const d = new Date(s); return isNaN(d) ? "?" : (d.getUTCDate() + "." + (d.getUTCMonth() + 1) + "."); };
  const token = (process.env.SCORE_TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.SCORE_TELEGRAM_CHAT_ID || "").trim();
  const fmtNum = (n) => { const r = +n.toFixed(2); return (r >= 0 ? "+" : "") + r; };

  const blocks = [];
  for (const f of flipMoves) {
    const driverTxt = f.driver ? ` · driver: ${escapeTgHtml(f.driver)}` : "";
    blocks.push(`⚡ <b>${escapeTgHtml(f.pair)}</b> — otočení biasu\n${escapeTgHtml(f.from || "?")} → <b>${escapeTgHtml(f.to)}</b>${driverTxt}`);
  }
  for (const m of rpErMoves) {
    const icon = m.type === "SHORT" ? "🔴" : "🟢";
    const bucketTxt = m.fundBucket === "proti" ? " (nesouhlasí)" : m.fundBucket === "souhlas" ? " (souhlasí)" : " (neutrál)";
    blocks.push(`${icon} <b>${escapeTgHtml(m.pair)}</b> — nový Edge Reversal signál (${m.type})\n`
      + `RP ${Math.round(m.rp * 100)}% · ER ${m.er.toFixed(2)} · historicky PF ${m.pf.toFixed(2)} · fundament ${fmtNum(m.diff)}${bucketTxt}`);
  }
  // VYČERPÁNÍ — záměrně hned za "nový signál" blokem výš (ne až za sezónním
  // radarem), ať jsou obě RP+ER zprávy v jedné skupině pohromadě — uživatel
  // chtěl, aby bylo hned vidět, ke kterému páru/typu se "konec" váže.
  for (const m of rpErResolved) {
    const days = (() => { if (!m.since) return null; const d = Math.round((Date.now() - new Date(m.since).getTime()) / 86400000); return Math.max(0, d); })();
    const durTxt = days == null ? "neznámo jak dlouho" : days < 1 ? "trval pod 1 den" : days === 1 ? "trval 1 den" : days < 5 ? `trval ${days} dny` : `trval ${days} dní`;
    const r = m.result;
    const icon = !r ? "⏹" : r.outcome === "CORRECT" ? "✅" : r.outcome === "WRONG" ? "❌" : "〰️";
    const resultTxt = !r ? "bez dat o ceně" : r.outcome === "CHOP" ? "beze změny (šum)" : fmtNum(r.pctChange) + "%";
    blocks.push(`${icon} <b>${escapeTgHtml(m.pair)}</b> — Edge Reversal signál skončil (byl ${m.type})\n`
      + `${durTxt} · výsledek ${resultTxt}`);
  }
  for (const m of seasonMoves) {
    const icon = m.dir === "LONG" ? "🟢" : "🔴";
    blocks.push(`🎯 <b>${escapeTgHtml(m.pair)}</b> — sezónní radar (${m.dir}) ${icon}\n`
      + `čistota ${Math.round(m.er * 100)}% · pohyb ${(m.net > 0 ? "+" : "") + m.net}% · historicky ${dLbl(m.from)}–${dLbl(m.to)}`);
  }

  if (blocks.length && token && chatId) {
    const header = blocks.length > 1 ? `🔔 <b>${blocks.length} nová událost(i):</b>\n\n` : "";
    const chunks = []; let cur = header;
    for (const b of blocks) {
      if (cur.length + b.length + 2 > 3800 && cur !== header) { chunks.push(cur); cur = ""; }
      cur += (cur && cur !== header ? "\n\n" : "") + b;
    }
    if (cur) chunks.push(cur);
    for (const chunk of chunks) {
      if (!(await sendTelegramMessage(token, chatId, chunk))) {
        console.log("Odeslání selhalo, stav neukládám. Zkusí se znovu v dalším běhu.");
        return;
      }
    }
    console.log("Odesláno " + blocks.length + " událost(i) na Telegram v " + chunks.length + " zpráv(ách).");
  } else if (blocks.length) {
    console.log(blocks.length + " událost(i), ale chybí SCORE_TELEGRAM_BOT_TOKEN/SCORE_TELEGRAM_CHAT_ID — nic neposláno.");
  } else {
    console.log("Žádné otočení biasu, nový/vyčerpaný Edge Reversal signál ani nový sezónní švih od minulého běhu.");
  }

  fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "data", "bias_alert_state.json"), JSON.stringify({ biasState: newBiasState, rpEr: newRpEr, seasonal: newSeason, flipSent }));
})().catch((e) => { console.error("FATAL", e.message); process.exit(1); });
