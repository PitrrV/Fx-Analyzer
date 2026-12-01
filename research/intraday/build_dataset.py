#!/usr/bin/env python3
"""Intraday audit — sestavení datasetu (JEN VÝZKUM, nemění produkční kód ani data).

Spojí:
  - denní skóre měn + složky: data/calibration_replay.json (dailyScores, replay enginu 2024-05-27..2026-08-03)
    + data/engine_hist.json (živé snímky od 2026-08-04),
  - H4 OHLC 28 párů: data/research/ohlc/<PAIR>.json (2024-11-15..2026-11-13).
Pravidlo bez look-ahead: skóre dne X (obchodní den, data <= X) určuje bias pro NÁSLEDUJÍCÍ obchodní den.
Výstup: tabulka (pár, den obchodu) s bias/diff/složkami a intraday výnosy v jednotkách ATR.
"""
import json, datetime as dt, collections, math, sys
import numpy as np, pandas as pd
ROOT = "/home/user/Fx-Analyzer/"
PAIRS = "EURUSD USDJPY GBPUSD AUDUSD USDCAD USDCHF NZDUSD EURGBP EURCHF EURAUD EURCAD EURJPY EURNZD GBPCHF GBPJPY GBPAUD GBPCAD GBPNZD AUDJPY AUDCAD AUDCHF AUDNZD NZDJPY NZDCAD NZDCHF CADJPY CADCHF CHFJPY".split()
COMPS = ["fund_data", "policy", "yield", "cot", "sent", "season", "oil", "risk"]

def load_scores():
    rep = json.load(open(ROOT + "data/calibration_replay.json"))["dailyScores"]
    S = {}
    for r in rep:
        if dt.date.fromisoformat(r["d"]).weekday() < 5:
            S[r["d"]] = {c: {"score": r["sc"][c], "comp": r["comp"][c]} for c in r["sc"]}
    eh = json.load(open(ROOT + "data/engine_hist.json"))["days"]
    for d, v in eh.items():
        if dt.date.fromisoformat(d).weekday() < 5 and d > "2026-08-03":
            S[d] = {c: {"score": v["cur"][c]["score"], "comp": v["cur"][c]["comp"]} for c in v["cur"]}
    return S

def load_bars(pair):
    h = json.load(open(ROOT + f"data/research/ohlc/{pair}.json"))["h4"]
    days = collections.defaultdict(dict)
    for t, o, hi, lo, c in zip(h["t"], h["o"], h["h"], h["l"], h["c"]):
        x = dt.datetime.fromtimestamp(t, dt.timezone.utc)
        days[x.strftime("%Y-%m-%d")][x.hour] = (o, hi, lo, c)
    return days

def main():
    S = load_scores()
    sdays = sorted(S)
    rows = []
    for pair in PAIRS:
        b, q = pair[:3], pair[3:]
        bars = load_bars(pair)
        tdays = sorted(d for d in bars if dt.date.fromisoformat(d).weekday() < 5 and 8 in bars[d] and 12 in bars[d] and 16 in bars[d])
        rng = {}
        for d in tdays:
            bs = bars[d]; o = bs[min(bs)][0]
            rng[d] = (max(v[1] for v in bs.values()) - min(v[2] for v in bs.values())) / o
        for i, d in enumerate(tdays):
            if i < 15: continue
            prev = [x for x in sdays if x < d]
            if not prev: continue
            sd = prev[-1]
            if (dt.date.fromisoformat(d) - dt.date.fromisoformat(sd)).days > 4: continue
            sc = S[sd]
            if b not in sc or q not in sc: continue
            atr = float(np.mean([rng[x] for x in tdays[i-14:i]]))
            bs = bars[d]; hrs = sorted(bs)
            o0 = bs[hrs[0]][0]; last = bs[hrs[-1]][3]
            r = {"pair": pair, "date": d, "bias_date": sd, "atr": atr,
                 "diff": sc[b]["score"] - sc[q]["score"],
                 "retA": math.log(bs[16][3] / bs[8][0]) / atr,   # 08:00 -> 20:00
                 "retB": math.log(last / o0) / atr,              # 00:00 -> konec dne
                 "retC": math.log(bs[16][3] / bs[12][0]) / atr,   # 12:00 -> 20:00
                 "retAsia": math.log(bs[4][3] / bs[0][0]) / atr if 0 in bs and 4 in bs else np.nan}
            for k in COMPS:
                r["c_" + k] = sc[b]["comp"].get(k, 0) - sc[q]["comp"].get(k, 0)
            # 5denní změna diffu (rychlost)
            j = sdays.index(sd)
            if j >= 5:
                s0 = S[sdays[j-5]]
                r["d5"] = r["diff"] - (s0[b]["score"] - s0[q]["score"])
            # simulace s SL/TP na H4 barech (vstup open 08:00, konec 20:00)
            r["bars"] = [bs[h] for h in (8, 12, 16, 20) if h in bs]
            rows.append(r)
    df = pd.DataFrame(rows)
    df.to_pickle("/tmp/claude-0/-home-user-Fx-Analyzer/440e4259-dd80-5e23-aa64-0f20b5a7c2a6/scratchpad/ds.pkl")
    print(len(df), df.date.min(), df.date.max(), df.pair.nunique(), df.date.nunique())
if __name__ == "__main__":
    main()
