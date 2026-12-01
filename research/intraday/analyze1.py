import pandas as pd, numpy as np, scipy.stats as st
S="/tmp/claude-0/-home-user-Fx-Analyzer/440e4259-dd80-5e23-aa64-0f20b5a7c2a6/scratchpad/ds.pkl"
df=pd.read_pickle(S)
df["dir"]=np.sign(df["diff"])
for w in ("A","B","C"): df["R"+w]=df["ret"+w]*df["dir"]
def clus(sub,col):
    """Průměr přes pár-dny; t-statistika shlukovaná po dnech (denní průměr napříč páry)."""
    g=sub.groupby("date")[col].mean()
    n=len(g); m=g.mean(); se=g.std(ddof=1)/np.sqrt(n) if n>2 else np.nan
    return len(sub),n,m,(m/se if se and se>0 else np.nan),(sub[col]>0).mean()*100
def line(name,sub):
    out=[name.ljust(34)]
    for w in ("A","B","C"):
        n,nd,m,t,hit=clus(sub,"R"+w)
        out.append(f"{w}: n={n:5d} R={m:+.3f} t={t:+.1f} hit={hit:4.1f}%")
    return " | ".join(out)
mid=df.date.median() if False else sorted(df.date.unique())[len(df.date.unique())//2]
print("MEZ PRO POLOVINY:",mid)
print("\n== 1) Všechny páry, bias = znaménko diffu ==")
print(line("celkem",df)); print(line("1. polovina",df[df.date<mid])); print(line("2. polovina",df[df.date>=mid]))
print("\n== 2) Podle |diff| ==")
df["band"]=pd.cut(df["diff"].abs(),[0,1,2,3,4,99],labels=["<1","1-2","2-3","3-4","4+"])
for b in df.band.cat.categories: print(line(f"|diff| {b}",df[df.band==b]))
print("\n== 3) Konfluence: počet složek (z 8), které souhlasí se směrem diffu ==")
cc=[c for c in df.columns if c.startswith("c_")]
agree=sum((np.sign(df[c])==df["dir"])&(df[c].abs()>0.05) for c in cc); oppose=sum((np.sign(df[c])==-df["dir"])&(df[c].abs()>0.05) for c in cc)
df["agree"]=agree; df["oppose"]=oppose; df["net"]=agree-oppose
for k in sorted(df.net.unique()):
    sub=df[df.net==k]
    if len(sub)>300: print(line(f"net shoda {k:+d}",sub))
print("\n== 4) Jednotlivé složky: výnos ve směru složky (|složka|>0.15) ==")
for c in cc:
    sub=df[df[c].abs()>0.15].copy(); sub["x"]=np.sign(sub[c])*sub["retA"]
    g=sub.groupby("date")["x"].mean(); t=g.mean()/(g.std(ddof=1)/np.sqrt(len(g)))
    sub1=sub[sub.date<mid].groupby("date")["x"].mean().mean(); sub2=sub[sub.date>=mid].groupby("date")["x"].mean().mean()
    print(f"{c:10s} n={len(sub):5d} R(A)={g.mean():+.3f} t={t:+.1f} hit={(sub.x>0).mean()*100:4.1f}%  polovina1={sub1:+.3f} polovina2={sub2:+.3f}")
print("\n== 5) Asijská session: jde ve směru bias? (retAsia 00-08) a pokračuje pak Londýn+NY? ==")
d2=df.dropna(subset=["retAsia"]).copy(); d2["asia_dir"]=np.sign(d2["retAsia"])*d2["dir"]
for lab,sub in [("Asie PROTI biasu",d2[d2.asia_dir<0]),("Asie S biasem",d2[d2.asia_dir>0])]: print(line(lab,sub))
d3=d2[d2.asia_dir<0]; d3=d3[d3.retAsia.abs()>0.15]; print(line("Asie proti biasu (|pohyb|>0.15 ATR)",d3))
