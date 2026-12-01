#!/usr/bin/env python3
"""Měsíční re-run: fundamentální diff při vzniku RP+ER signálu (JEN VÝZKUM, nic nemění).
Data: data/backtest_rper.json (episodes, nefiltrované) + data/engine_hist.json (fundamentální historie).
Logika scoreOnOrBefore = jako scripts/backtest-rper.js (tolerance 3 dny zpětně).
alignedDiff = diff (base−quote) pro LONG, −diff pro SHORT. winRate = correct/(correct+wrong), PF = Σ|pct| výher / Σ|pct| proher.
"""
import json, subprocess, datetime as dt, numpy as np, sys
def show(path): return json.loads(subprocess.check_output(["git","show","origin/main:"+path],cwd="/home/user/Fx-Analyzer"))
bt=show("data/backtest_rper.json"); eh=show("data/engine_hist.json")["days"]
fd=sorted(eh); TOL=3
def sc(cur,date):
    t=dt.date.fromisoformat(date); best=None; bd=9e9
    for d in fd:
        delta=(t-dt.date.fromisoformat(d)).days
        if 0<=delta<=TOL and delta<bd:
            r=eh[d]["cur"].get(cur); v=r and r.get("score")
            if isinstance(v,(int,float)): best=v; bd=delta
    return best
rows=[]
for pair,o in bt["episodes"].items():
    if len(pair)!=6 or not pair.isalpha() or pair in("XAUUSD","US100"): continue
    for e in o["episodes"]:
        if e.get("outcome") not in("CORRECT","WRONG","CHOP"): continue
        b,q=sc(pair[:3],e["onsetDate"]),sc(pair[3:],e["onsetDate"])
        if b is None or q is None: continue
        diff=b-q; al=diff if e["type"]=="LONG" else -diff
        pc=abs(e["pctChange"]); sr=pc if e["outcome"]=="CORRECT" else (-pc if e["outcome"]=="WRONG" else 0.0)
        rows.append(dict(pair=pair,type=e["type"],date=e["onsetDate"],al=al,ad=abs(diff),out=e["outcome"],pc=pc,sr=sr))
def summ(rs):
    c=[r for r in rs if r["out"]=="CORRECT"]; w=[r for r in rs if r["out"]=="WRONG"]
    dec=len(c)+len(w); gp=sum(r["pc"] for r in c); gl=sum(r["pc"] for r in w)
    return f"n={len(rs):3d} win={100*len(c)/dec:5.1f}% PF={(gp/gl if gl else float('nan')):.2f}" if dec else f"n={len(rs)}"
print("okno fundamentální historie:",fd[0],"→",fd[-1],"| běh backtestu:",bt["generated"][:16])
print("epizod (nefiltr., vyřešené, FX, s fundamentem):",len(rows),"|",summ(rows))
al=np.array([r["al"] for r in rows]); sr=np.array([r["sr"] for r in rows]); ad=np.array([r["ad"] for r in rows]); pc=np.array([r["pc"] for r in rows])
print(f"Pearson(alignedDiff, signovaný výsledek)={np.corrcoef(al,sr)[0,1]:+.3f} | Pearson(|diff|, velikost pohybu)={np.corrcoef(ad,pc)[0,1]:+.3f}")
def quart(key,label):
    v=np.array([r[key] for r in rows]); qs=np.quantile(v,[.25,.5,.75]); print(f"\n== Kvartily podle {label} (hranice {qs.round(2).tolist()}) ==")
    groups=[[],[],[],[]]
    for r in rows: groups[int(np.searchsorted(qs,r[key],side='right'))].append(r)
    for i,g in enumerate(groups): print(f" Q{i+1}: {summ(g)}  průměr {label}={np.mean([r[key] for r in g]):+.2f}  prům.velikost pohybu={np.mean([r['pc'] for r in g]):.2f} %")
    return groups
g=quart("al","alignedDiff")
top=g[3]; rest=[r for q in g[:3] for r in q]
rng=np.random.default_rng(1)
def wr(rs): 
    c=sum(r["out"]=="CORRECT" for r in rs); w=sum(r["out"]=="WRONG" for r in rs); return c/(c+w) if c+w else np.nan
diffs=[]
for _ in range(5000):
    a=[top[i] for i in rng.integers(0,len(top),len(top))]; b=[rest[i] for i in rng.integers(0,len(rest),len(rest))]; diffs.append(wr(a)-wr(b))
print(f"\nTop kvartil vs zbytek: rozdíl winrate {100*(wr(top)-wr(rest)):+.1f} p.b.; 95% bootstrap CI [{100*np.percentile(diffs,2.5):+.1f}; {100*np.percentile(diffs,97.5):+.1f}]")
quart("ad","|diff|")
print("\n== LONG vs SHORT ==")
for t in("LONG","SHORT"): print(f" {t}: {summ([r for r in rows if r['type']==t])}")
print("\n== Polovina vzorku podle času (stabilita top kvartilu) ==")
rows_s=sorted(rows,key=lambda r:r["date"]); h=len(rows_s)//2
qs=np.quantile(al,.75)
for lab,part in(("starší",rows_s[:h]),("novější",rows_s[h:])):
    print(f" {lab} ({part[0]['date']}→{part[-1]['date']}): top (al≥{qs:.2f}) {summ([r for r in part if r['al']>=qs])} | zbytek {summ([r for r in part if r['al']<qs])}")
