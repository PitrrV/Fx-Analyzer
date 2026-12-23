# Agenti Analyzeru (pro Jarvise)

*Stav k 2026-12-23. Strojově čitelná verze: `docs/agents/agents.json`. Definice agentů: `.claude/agents/`.*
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
| **cot** | `cot`, `cot zpráva` | Zpráva o změnách COT (CFTC od 16. 12. 2026 2× týdně: st pondělní, pá středeční pozice, 21:30 Praha): kdo se pohnul, velký pohyb a proč, přeplněné strany, zajímavé páry a čemu se vyhnout | – | ne |
| **kontrola-analyzeru** | `Kontrola Analyzeru`, `je vše doplněno` | Úplnost kalendáře/fundamentů od výpadku FF (co chybí, co to ovlivní ve skóre) + zdraví pipeline za 14 dní | – | ne |
| **ceo** | `ceo` | Týdenní zpráva: zdraví, rozhodnutí, priority, rizika | – | ne |

Archiv: `data` (sloučen do `zdravi`) v `.claude/agents-archiv/`.

## Pomocné skripty
`scripts/pair-brief.js` (analýza páru) · `scripts/missing-actuals.js` (chybějící výsledky) · `scripts/fill-calendar-actuals.js` (zápis výsledků, suchý běh jako výchozí) · `scripts/release-schedule.js` (plán kontrol po zveřejnění) · `scripts/speed-alerts.js` (rychlost skóre).

## Rutiny (plánované úkoly)
Ranní přehled (po–pá 7:17 Praha, push) · Hlídač kalendáře (po–pá 07:07–19:07 UTC po 2 h) · Večerní rozbor obchodů (po–pá 21:47 Praha) · Večerní plán kontrol výsledků (ne–čt 20:15 Praha) · Měsíční RP+ER kontrola (1. v měsíci). Rutiny „v hlavní relaci“ fungují jen, dokud relace existuje.


## Jak agenta vyvolat (pro Jarvise)
V chatu Claude Code napiš **jen spouštěcí slovo** (např. `cot`, `analýza USDCAD`, `ceo`) nebo zadání: „Spusť agenta `<název>` … počkej na výsledek a přines mi ho celý.“ Agent běží v popředí, výsledek se vrátí do chatu a dá se na něj navázat otázkami („proč CAD?“, „co dál?“). Agent nic nezapisuje; zápisy (kalendář, dokumentace) dělá hlavní relace po schválení podle `CLAUDE.md`.

Vzor zadání: *„Spusť agenta `cot`. Kontext: dnes je <datum>, poslední zveřejnění COT bylo <kdy>. Počkej na výsledek a pošli mi ho do chatu, potom se budu doptávat.“*
