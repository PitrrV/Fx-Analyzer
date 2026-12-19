#!/usr/bin/env python3
"""Zpětný test kategorií signálů — krok 1+2: surová data.
Vstup: snímky analyzer_state.json z gitu (stav, jak ho Analyzer ukazoval ~05:46 UTC = 07:00 Praha), H1 OHLC (data/research/ohlc_h1),
D1 OHLC (data/research/ohlc), kalendář (data/calendar_hist.json).  Výstup: raw.csv.
Žádný lookahead: skóre/bias/reversal jsou ze snímku daného dne, RP/ER/momentum/ATR jen z cen do předchozího dne + vstupní cena (open H1 baru 06:00 UTC).
"""
import json, os, sys, glob, datetime as dt
import numpy as np, pandas as pd
SNAP = sys.argv[1]            # složka se snímky YYYY-MM-DD.json
REPO = sys.argv[2]            # kořen repa
OUT = sys.argv[3]
JPY = lambda p: p.endswith("JPY")
def load_h1(p):
    j = json.load(open(f"{REPO}/data/research/ohlc_h1/{p}.json"))["h1"]
    return pd.DataFrame({"t": j["t"], "o": j["o"], "h": j["h"], "l": j["l"], "c": j["c"]}).set_index("t")
def load_d1(p):
    j = json.load(open(f"{REPO}/data/research/ohlc/{p}.json"))["d1"]
    df = pd.DataFrame({"t": j["t"], "o": j["o"], "h": j["h"], "l": j["l"], "c": j["c"]})
    df["day"] = pd.to_datetime(df.t, unit="s").dt.strftime("%Y-%m-%d"); return df.set_index("day")
cal = json.load(open(f"{REPO}/data/calendar_hist.json"))["events"]
high = {}
for e in cal:
    if e.get("impact") == "High": high.setdefault((e["date"][:10], e["country"]), []).append(e["date"])
def ts(day, hh): return int(dt.datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=dt.timezone.utc).timestamp()) + hh * 3600
days = sorted(os.path.basename(f)[:-5] for f in glob.glob(SNAP + "/*.json"))
snaps = {d: json.load(open(f"{SNAP}/{d}.json")) for d in days}
pairs = [p["pair"] for p in snaps[days[0]]["pairs"]]
H1 = {p: load_h1(p) for p in pairs}; D1 = {p: load_d1(p) for p in pairs}
def trading_days_after(p, day, n):  # n-tý následující den s H1 barem 06:00 UTC
    h = H1[p]; out = []; d = dt.datetime.strptime(day, "%Y-%m-%d")
    for k in range(1, 15):
        dd = (d + dt.timedelta(days=k)).strftime("%Y-%m-%d")
        if ts(dd, 6) in h.index: out.append(dd)
        if len(out) == n: return out[-1]
    return None
rows = []
for di, day in enumerate(days):
    s = snaps[day]; prev = snaps[days[di - 1]] if di else None
    pv = {x["pair"]: x for x in prev["pairs"]} if prev else {}
    for x in s["pairs"]:
        p = x["pair"]; base, quote = p[:3], p[3:]; h = H1[p]; e0 = ts(day, 6)
        if e0 not in h.index: continue
        entry = h.loc[e0, "o"]; sgn = 1 if x["dir"] == "BUY" else -1
        pip = 0.01 if JPY(p) else 0.0001; spread = (2.0 if JPY(p) else 1.5) * pip
        d1 = D1[p]; hist = d1[d1.index < day].tail(25)       # jen dny před vstupem
        if len(hist) < 15: continue
        cl = hist.c.values; atr = float(np.mean(np.maximum.reduce([hist.h.values[-14:] - hist.l.values[-14:], abs(hist.h.values[-14:] - cl[-15:-1]), abs(hist.l.values[-14:] - cl[-15:-1])])))
        w = np.append(cl[-10:], entry); rp = (entry - w.min()) / ((w.max() - w.min()) or 1) * 100
        er = abs(w[-1] - w[0]) / (np.sum(np.abs(np.diff(w))) or 1)
        mom5 = (cl[-1] / cl[-6] - 1) * 100
        rv = s["reversal"].get(p); rtype = rv["type"] if rv else "none"
        age = (dt.datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=dt.timezone.utc) - dt.datetime.fromisoformat(rv["since"].replace("Z", "+00:00")).replace(hour=0, minute=0, second=0)).days if rv else None
        cur = s["cur"]; rt = (s["retail"]["pairs"] or {}).get(p) or {}
        ev = [c for c in (base, quote) if any(e0 <= int(dt.datetime.fromisoformat(t.replace("Z", "+00:00")).timestamp()) <= ts(day, 22) for t in high.get((day, c), []))]
        row = dict(date=day, pair=p, bias=x["dir"], score=x["diff"], category="SILNÝ" if abs(x["diff"]) >= 3 else "SWEETSPOT" if abs(x["diff"]) >= 2 else "SLABÝ",
                   conviction=x.get("conviction"), edge=("aligned" if (rtype == "LONG" and sgn == 1) or (rtype == "SHORT" and sgn == -1) else "opposite" if rtype != "none" else "none"), edge_type=rtype, edge_age_d=age,
                   rp_pos_10d=round(rp, 1), er=round(er, 2), mom5d_pct=round(mom5, 2), mom_confirms="POTVRZUJE" if np.sign(mom5) == sgn else "NEPOTVRZUJE",
                   base_score=cur[base]["score"], quote_score=cur[quote]["score"], base_cot_pct=cur[base].get("cot_pct"), quote_cot_pct=cur[quote].get("cot_pct"),
                   retail_long=rt.get("l"), retail_short=rt.get("s"), high_event_today=",".join(ev) if ev else "", flip_1d=int(bool(pv) and p in pv and pv[p]["dir"] != x["dir"]),
                   vix=(s.get("vix") or {}).get("value"), entry=entry, atr_d1=atr, atr_pips=atr / pip)
        def ret(px): return (sgn * (px - entry) - spread) / pip
        def bars(a, b): return h[(h.index >= a) & (h.index < b)]
        def finish(tag, exit_ts, exit_px):
            seg = bars(e0, exit_ts)
            if exit_px is None or len(seg) == 0: return
            fav = sgn * ((seg.h.max() if sgn == 1 else seg.l.min()) - entry) / pip; adv = sgn * ((seg.l.min() if sgn == 1 else seg.h.max()) - entry) / pip
            row[f"{tag}_pips"] = round(ret(exit_px), 2); row[f"{tag}_atr"] = round(ret(exit_px) * pip / atr, 3); row[f"{tag}_mfe_pips"] = round(fav, 2); row[f"{tag}_mae_pips"] = round(adv, 2)
            row[f"{tag}_mfe_atr"] = round(fav * pip / atr, 3); row[f"{tag}_mae_atr"] = round(adv * pip / atr, 3)
        t4 = e0 + 4 * 3600; teod = ts(day, 22)
        if t4 in h.index: finish("h4", t4, h.loc[t4, "o"])
        if (teod - 3600) in h.index: finish("eod", teod, h.loc[teod - 3600, "c"])
        for n in (1, 3, 5):
            nd = trading_days_after(p, day, n)
            if nd: finish(f"d{n}", ts(nd, 6), h.loc[ts(nd, 6), "o"])
        rows.append(row)
df = pd.DataFrame(rows); df.to_csv(OUT, index=False); print(len(df), "řádků", df.date.nunique(), "dní"); print(df.filter(like="_pips").notna().sum())
