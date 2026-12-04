# Agenti Analyzeru (pro Jarvise)

*Stav k 2026-12-04. Strojově čitelná verze: `docs/agents/agents.json`. Definice agentů: `.claude/agents/`.*
Všichni agenti jsou **jen čtecí**. Zápis (například výsledků kalendáře) dělá hlavní relace podle sekce „Stálé pravomoci“ v `CLAUDE.md`. Nic z toho není finanční poradenství: Analyzer je přehled kontextu, kalibrace ukazuje profit factor pod 1.

| Název | Spouštěcí slova | Co dělá | Vstup | Automaticky |
|---|---|---|---|---|
| **rano** | `rano` | Ranní přehled: pořadí měn, páry, COT, retail, sezónnost, risk režim, kalendář dne, co sedí | – | po–pá 7:17 Praha (push) |
| **analyza** | `analýza <PÁR>` | Rozbor páru před obchodem: směr, vývoj skóre, sezóna měsíce, retail, COT, reversal RP+ER, risk, kalendář 48 h | pár z 28 FX | ne |
| **zdravi** | `zdraví` | Denní zdraví: data, workflow, kalendář, Supabase, MT5 konektor | – | součást rana |
| **kalendar** | `kalendář` | Hlídá stahování kalendáře (ForexFactory 403), Fundamet-app, Supabase | – | po–pá po 2 h |
| **vysledky** | `výsledky` | Dohledá chybějící výsledky událostí (úřední zdroje, jinak 2 nezávislé; nikdy ForexFactory) | události + čas vydání | 15 min po zveřejnění |
| **obchody** | `obchody` | Rozbor MT5 deníku vs. stav Analyzeru při vstupu | období | po–pá 21:47 Praha |
| **score** | `score` | Ruční náhled hlídače rychlé změny skóre (ostrý běží ve workflow) | – | ne |
| **kontrola** | `kontrola` | Před nasazením: syntaxe, JSX, `?v=` | změněné soubory | ne |
| **shoda** | `shoda` | Shoda funkcí mezi `index.html`, `m.html`, `classic.html` | funkce/diff | ne |
| **ceo** | `ceo` | Týdenní zpráva: zdraví, rozhodnutí, priority, rizika | – | ne |

Archiv: `data` (sloučen do `zdravi`) v `.claude/agents-archiv/`.

## Pomocné skripty
`scripts/pair-brief.js` (analýza páru) · `scripts/missing-actuals.js` (chybějící výsledky) · `scripts/fill-calendar-actuals.js` (zápis výsledků, suchý běh jako výchozí) · `scripts/release-schedule.js` (plán kontrol po zveřejnění) · `scripts/speed-alerts.js` (rychlost skóre).

## Rutiny (plánované úkoly)
Ranní přehled (po–pá 7:17 Praha, push) · Hlídač kalendáře (po–pá 07:07–19:07 UTC po 2 h) · Večerní rozbor obchodů (po–pá 21:47 Praha) · Večerní plán kontrol výsledků (ne–čt 20:15 Praha) · Měsíční RP+ER kontrola (1. v měsíci). Rutiny „v hlavní relaci“ fungují jen, dokud relace existuje.
