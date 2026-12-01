import pandas as pd, numpy as np, json, datetime as dt, math, collections
ROOT="/home/user/Fx-Analyzer/"
S="/tmp/claude-0/-home-user-Fx-Analyzer/440e4259-dd80-5e23-aa64-0f20b5a7c2a6/scratchpad/ds.pkl"
df=pd.read_pickle(S); df["dir"]=np.sign(df["diff"]); df["RA"]=df.retA*df.dir
def clus(sub,col):
    g=sub.groupby("date")[col].mean(); n=len(g); m=g.mean(); se=g.std(ddof=1)/np.sqrt(n)
    return len(sub),m,m/se,(sub[col]>0).mean()*100
# ---------- 1) Cenové potvrzení: první londýnský H4 bar (08-12) ve směru biasu -> 12:00..20:00
rows=[]
for r in df.itertuples():
    b=r.bars
    if len(b)<3: continue
    lond=math.log(b[0][3]/b[0][0])  # 08-12
    rest=math.log(b[-1][3]/b[1][0])  # 12 -> konec
    rows.append((r.date,r.pair,np.sign(lond)*r.dir,rest/r.atr*r.dir,abs(lond)/r.atr))
c=pd.DataFrame(rows,columns=["date","pair","agree","R","mv"])
print("== 1) Potvrzení londýnským H4 barem (08-12 UTC) -> výnos 12:00-20:00 ve směru biasu ==")
for lab,sub in [("bar S biasem",c[c.agree>0]),("bar PROTI biasu",c[c.agree<0]),("bar S biasem a pohyb>0.25 ATR",c[(c.agree>0)&(c.mv>0.25)]),("bar PROTI a pohyb>0.25 ATR",c[(c.agree<0)&(c.mv>0.25)])]:
    n,m,t,h=clus(sub,"R"); print(f"{lab:34s} n={n:5d} R={m:+.3f} t={t:+.1f} hit={h:4.1f}%")
# ---------- 2) Volatilita: kalendář (High impact) vs. denní rozsah
cal=json.load(open(ROOT+"data/calendar_hist.json"))["events"]
hi=collections.defaultdict(set)
for e in cal:
    if e.get("impact")=="High" and e["country"] in ("USD","EUR","GBP","JPY","AUD","CAD","CHF","NZD"):
        hi[e["date"][:10]].add(e["country"])
rng=[]
for r in df.itertuples():
    b=r.bars
    if not b: continue
    day=(max(x[1] for x in b)-min(x[2] for x in b))/b[0][0]
    ccy={r.pair[:3],r.pair[3:]}
    rng.append((r.date,r.pair,day/r.atr,len(ccy&hi.get(r.date,set()))))
v=pd.DataFrame(rng,columns=["date","pair","ratio","nev"])
v=v[v.date>="2025-02-10"]
print("\n== 2) Rozsah 08-20 UTC / ATR14(celý den) podle High-impact událostí měn páru (kalendář od 2025-02) ==")
for k,lab in [(0,"žádná High událost"),(1,"1 měna má High událost"),(2,"obě měny mají High událost")]:
    sub=v[v.nev==k]; print(f"{lab:28s} n={len(sub):5d} průměr rozsahu/ATR={sub.ratio.mean():.3f}  medián={sub.ratio.median():.3f}")
# ---------- 3) Sezónnost rozsahu po hodinách (kde se hýbe) + průměrný denní rozsah v pipech
sess=collections.defaultdict(lambda: np.zeros(6)); cnt=collections.Counter(); pips={}
for pair in df.pair.unique():
    d=json.load(open(ROOT+f"data/research/ohlc/{pair}.json"))["h4"]
    pip=0.01 if pair.endswith("JPY") else 0.0001
    t=pd.to_datetime(d["t"],unit="s",utc=True)
    x=pd.DataFrame({"d":t.date,"h":t.hour,"rg":(np.array(d["h"])-np.array(d["l"]))/pip,"o":d["o"]})
    x=x[(pd.to_datetime(x.d).dt.weekday<5)]
    g=x.groupby("h").rg.mean(); pips[pair]=(x.groupby("d").rg.sum().mean(), g.reindex([0,4,8,12,16,20]).values)
tot=pd.DataFrame({p:v[1] for p,v in pips.items()},index=[0,4,8,12,16,20]).T
share=(tot.div(tot.sum(axis=1),axis=0)*100).mean()
print("\n== 3) Průměrný rozsah H4 baru (pipy) a podíl rozsahu podle UTC hodiny (průměr přes pary) ==")
print("podíl hodin 0/4/8/12/16/20 UTC:",{int(k):round(v,1) for k,v in share.items()})
top=tot.sum(axis=1).sort_values(ascending=False)
print("nejvíc rozsahu (součet 6 H4 barů, pipy):",{k:round(v) for k,v in top.head(8).items()})
print("nejmíň:",{k:round(v) for k,v in top.tail(5).items()})
# ---------- 4) Delší horizont (pro srovnání): 1/3/5 dní od otevření obchodního dne
df=df.sort_values(["pair","date"])
res=[]
for pair,g in df.groupby("pair"):
    g=g.reset_index(drop=True)
    o0=g["bars"].apply(lambda b:b[0][0]).values; cl=g["bars"].apply(lambda b:b[-1][3]).values; atr=g["atr"].values
    for h in (1,3,5):
        for i in range(len(g)-h):
            res.append((pair,g.date[i],h,math.log(cl[i+h-1]/o0[i])/atr[i]*g["dir"][i],abs(g["diff"][i])))
H=pd.DataFrame(res,columns=["pair","date","h","R","ad"])
print("\n== 4) Horizont: 1/3/5 obchodních dní od otevření dne (R v jednotkách denního ATR, ve směru diffu) ==")
for h in (1,3,5):
    for lab,sub in [("všechny",H[H.h==h]),("|diff|>=2",H[(H.h==h)&(H.ad>=2)]),("|diff|>=3",H[(H.h==h)&(H.ad>=3)])]:
        n,m,t,hit=clus(sub,"R"); print(f"h={h} {lab:11s} n={n:5d} R={m:+.3f} t={t:+.1f} hit={hit:4.1f}%")
# ---------- 5) VIX režim: riziková měna vs. VIX úroveň předchozího dne
vix=pd.Series({x["d"]:x["v"] for x in json.load(open(ROOT+"data/research/fred.json"))["vix"]})
def vp(d):
    s=vix[vix.index<d]; 
    if len(s)<60: return np.nan
    return (s.iloc[-60:]<=s.iloc[-1]).mean()
RISKY={"AUDJPY":1,"NZDJPY":1,"GBPJPY":1,"EURJPY":1,"CADJPY":1,"AUDUSD":1,"NZDUSD":1,"GBPUSD":1}
dr=df[df.pair.isin(RISKY)].copy(); dr["vixpct"]=dr.date.apply(vp); dr["vlev"]=dr.date.apply(lambda d:vix[vix.index<d].iloc[-1])
dr["Rlong"]=dr.retA  # long rizikový pár
print("\n== 5) Risk-on proxy: LONG rizikových párů (JPY kříže, AUD/NZD/GBPUSD) 08-20 UTC podle VIX předchozího dne ==")
for lab,sub in [("VIX nízko (pct60d<=33%)",dr[dr.vixpct<=0.33]),("VIX uprostřed",dr[(dr.vixpct>0.33)&(dr.vixpct<0.67)]),("VIX vysoko (pct60d>=67%)",dr[dr.vixpct>=0.67]),("VIX>25",dr[dr.vlev>25]),("VIX<15",dr[dr.vlev<15])]:
    n,m,t,h=clus(sub,"Rlong"); print(f"{lab:26s} n={n:5d} R(long)={m:+.3f} t={t:+.1f} hit={h:4.1f}%")
