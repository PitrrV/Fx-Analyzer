import warnings; warnings.filterwarnings("ignore")
import json, re, math, datetime as dt, collections
import numpy as np, pandas as pd
ROOT="/home/user/Fx-Analyzer/"
PAIRS="EURUSD USDJPY GBPUSD AUDUSD USDCAD USDCHF NZDUSD EURGBP EURCHF EURAUD EURCAD EURJPY EURNZD GBPCHF GBPJPY GBPAUD GBPCAD GBPNZD AUDJPY AUDCAD AUDCHF AUDNZD NZDJPY NZDCAD NZDCHF CADJPY CADCHF CHFJPY".split()
def num(s):
    if s is None: return None
    m=re.search(r"-?\d+(?:[.,]\d+)?",str(s)); 
    if not m: return None
    v=float(m.group(0).replace(",","."))
    return v
bars={}
for p in PAIRS:
    h=json.load(open(ROOT+f"data/research/ohlc/{p}.json"))["h4"]
    bars[p]={t:(o,hh,l,c) for t,o,hh,l,c in zip(h["t"],h["o"],h["h"],h["l"],h["c"])}
# ATR (dnešní H4 rozsah * sqrt?) -> použijeme medián H4 rozsahu pro normalizaci
h4rng={p:np.median([(v[1]-v[2])/v[0] for v in b.values()]) for p,b in bars.items()}
cal=json.load(open(ROOT+"data/calendar_hist.json"))["events"]
INV=re.compile(r"unemploy|jobless|claims",re.I)
rows=[]
for e in cal:
    if e.get("impact")!="High" or e["country"] not in ("USD","EUR","GBP","JPY","AUD","CAD","CHF","NZD"): continue
    a,f=num(e.get("actual")),num(e.get("forecast"))
    if a is None or f is None or a==f: continue
    s=(1 if a>f else -1)*(-1 if INV.search(e["title"]) else 1)
    t=int(dt.datetime.fromisoformat(e["date"].replace("Z","+00:00")).timestamp()); b0=t-t%(4*3600)
    c=e["country"]
    for p in PAIRS:
        if c not in (p[:3],p[3:]): continue
        sign=1 if p[:3]==c else -1
        b=bars[p].get(b0); n=bars[p].get(b0+4*3600)
        if not b or not n: continue
        r0=math.log(b[3]/b[0])*sign*s/h4rng[p]; r1=math.log(n[3]/n[0])*sign*s/h4rng[p]
        rows.append((e["date"][:10],e["title"],c,p,s,r0,r1))
d=pd.DataFrame(rows,columns=["date","title","ccy","pair","s","R0","R1"])
print("události High s číselným actual≠forecast a H4 daty:",d.groupby(["date","title","ccy"]).ngroups,"| pár-událostí:",len(d))
def cl(sub,col):
    g=sub.groupby(["date","title","ccy"])[col].mean(); n=len(g); m=g.mean(); se=g.std(ddof=1)/np.sqrt(n)
    return n,m,m/se,(g>0).mean()*100
print("\nH4 bar s událostí: výnos ve směru překvapení (v jednotkách mediánu H4 rozsahu):")
n,m,t,h=cl(d,"R0"); print(f"  bar s událostí   : událostí={n} R={m:+.3f} t={t:+.1f} hit={h:.0f}%")
n,m,t,h=cl(d,"R1"); print(f"  následující bar  : událostí={n} R={m:+.3f} t={t:+.1f} hit={h:.0f}%")
print("\nPodle měny (bar s událostí):")
for c,g in d.groupby("ccy"):
    n,m,t,h=cl(g,"R0"); print(f"  {c}: událostí={n:3d} R={m:+.3f} t={t:+.1f} hit={h:.0f}%")
big=d.copy()
print("\nPodle rodiny události (≥12 událostí):")
d["fam"]=d.title.str.replace(r"\s*(m/m|y/y|q/q|p|f|\(.*\))\s*$","",regex=True,flags=re.I).str.strip()
fam=d.groupby("fam").apply(lambda g:g.groupby(["date","ccy"]).ngroups)
for f_,k in fam[fam>=12].sort_values(ascending=False).head(10).items():
    n,m,t,h=cl(d[d.fam==f_],"R0"); print(f"  {f_[:34]:34s} událostí={n:3d} R={m:+.3f} t={t:+.1f} hit={h:.0f}%")
