# Intraday audit — výzkumné skripty (nemění produkční kód ani data)

Pořadí: `build_dataset.py` (sestaví dataset do scratchpadu) → `analyze1.py` (směr, pásma, konfluence, složky, Asie) → `analyze2.py` (potvrzení H4 barem, volatilita × kalendář, sezení, horizont, VIX) → `analyze3.py` (rychlost, pary + BH, yield stabilita, náklady) → `analyze4_events.py` (překvapení v kalendáři vs. H4 pohyb).
Výsledky a interpretace: `docs/intraday-audit/AT_TRADING_INTRADAY_AUDIT.md`.
Cesta k datasetu (`/tmp/.../scratchpad/ds.pkl`) je napevno v skriptech — před spuštěním jinde upravit.
