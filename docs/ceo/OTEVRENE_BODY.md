# CEO Analyzeru – seznam otevřených bodů

*Stav k 2026-12-24 (bod 1 aktualizován; ostatní body k 2026-12-03). Stálé pravomoci (co dělat automaticky a co jen po souhlasu) jsou v `CLAUDE.md`, sekce „Stálé pravomoci“. Seznam vede CEO agent (`.claude/agents/ceo.md`) podle skutečného stavu; změny zapisuje hlavní relace jen po schválení Petra. Co se uzavře, přesouvá se do sekce „Hotovo“.*

## Čeká na rozhodnutí Petra
| # | Bod | Doporučení |
|---|---|---|
| 1 | **Kalendář: ForexFactory vrací 403 od 2. 12. ~13:00 UTC** (Fx-Analyzer i Fundamet-app). **Stahování je od 24. 12. 2026 zastavené** (krok ve `data-refresh.yml` má `if: false`, relay odstraněn z `fetch-calendar.js`; dřív ~1 700 marných dotazů denně). Kalendář se doplňuje ručně z výřezů Petra (`scripts/fill-calendar-*.js`, `add-calendar-events.js`); data končí 25. 12. 2026 v 05:00 UTC, appka to ukazuje červeným štítkem a „neznámo“ ve výhledu (K2a: výřezy po 25. 12. dodá Petr, ideálně do 8. 1. 2027). **O zdroji kalendáře je třeba rozhodnout do 12. 1. 2027** — pokud se stahování do té doby neobnoví, dny od 2. 12. se samy nedoplní (obnovené stahování sahá jen několik týdnů zpět) a bude nutný `scripts/backfill-calendar.js`. Ruční záznamy mají `src:"manual"`; po obnově je hodnota ze zdroje v `calendar_hist.json` přepíše. Návrhy: test FMP free klíče jako záložní zdroj, licencovaný zdroj. | Rozhodnout o zdroji do 12. 1. 2027; licencovaný zdroj před jakýmkoli komerčním provozem |
| 2 | **Classic verze:** archivovat? Jako jediná má „Backtest & Kalibrace“ | Pokud ji Petr nepoužívá, archivovat do `archive/` (nic nemazat) |
| 3 | **Philly Fed / regionální Fed do skóre** a oprava formulace „POTVRZENO“ u EURAUD | Čeká na Petrovo rozhodnutí (dopad na USD vysvětlen) |
| 4 | **Sbírat 5minutová data kolem událostí a retail s časem** pro poctivý test zpráv a retailu | Ano, po 3–6 měsících lze změřit, co jde chytit po zveřejnění |
| 5 | **Placená beta:** commercial audit říká „ne“, dokud nejsou licence a serverová vrstva | Neřešit do uzavření licencí dat |
| 6 | **Redesign vzhledu:** čeká na reference od Petra | – |
| 7 | **SMTP pro e-maily s kódy** (Resend ve zkušebním režimu) | Petr zatím nechce |

## Naplánované kontroly
- **Hlídač kalendáře** (`trig_017HQxF6m7FdrJu8chngNbZE`): pracovní dny 07:07–19:07 UTC po 2 h, hlásí do hlavní relace. Svázán s relací.
- **RP+ER fundamentální hloubková kontrola** (`trig_016fpT6fkwuZdRpjauNZaDTd`): měsíčně. 1. 12.: nález z října (top kvartil) se **nepotvrdil**; SHORT/LONG asymetrie trvá jen v 5měsíčním okně.
- **Revize risk režimu C3** (nasazeno 1. 12., PR #324): zpětně zkontrolovat za 2–3 týdny (kolem 15.–22. 12.).
- **Revize hlídače rychlosti skóre** (nasazen 1. 12.): po pár týdnech spočítat, kolik alertů se druhý den „vrátilo“.

## Technický dluh a rizika (neřešeno)
- Bezpečnost Supabase: 7× `SECURITY DEFINER` view, `pg_net` v public, vypnutá ochrana uniklých hesel, API klíče uživatelů v `app_state` (viz technický audit).
- Zdroje dat bez komerční licence: ForexFactory, Myfxbook, FXSSI, Yahoo, RSS zprávy radaru (viz licenční audit).
- GitHub Actions jako produkční scheduler a `continue-on-error`: výpadek se tváří jako úspěch.
- `radar_feed`: AI komentář hlásil chybu API 404 (neověřeno, neopraveno).
- Aktualizace konektoru MT5 na PC (`install_windows.ps1`) čeká na Petra.
- AI Coach: tón centrálních bank neřešen.
- Kalibrace dlouhodobě ukazuje profit factor < 1: Analyzer je přehled kontextu a filtr, ne signálová služba (marketing a komerce).

## Hotovo (výběr)
Commercial Readiness Audit (5 dokumentů, `docs/commercial-audit/`) · intraday audit (`docs/intraday-audit/`) · hlídač rychlosti skóre s Telegramem, test doručení OK · risk režim C3 · agenti: `kontrola`, `shoda`, `data`, `rano`, `score`, `kalendar` · ruční doplnění 13 událostí kalendáře · přístup pro druhého uživatele.
