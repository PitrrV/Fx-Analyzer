import warnings; warnings.filterwarnings("ignore")
import pandas as pd, numpy as np, json
from scipy import stats
S="/tmp/claude-0/-home-user-Fx-Analyzer/440e4259-dd80-5e23-aa64-0f20b5a7c2a6/scratchpad/ds.pkl"
ROOT="/home/user/Fx-Analyzer/"
df=pd.read_pickle(S); df["dir"]=np.sign(df["diff"]); df["RA"]=df.retA*df.dir
def clus(sub,col):
    g=sub.groupby("date")[col].mean(); n=len(g); m=g.mean(); se=g.std(ddof=1)/np.sqrt(n)
    return len(sub),m,m/se,(sub[col]>0).mean()*100
print("== A) Rychlost (změna diffu za 5 dní) a její ZNAMÉNKO vs. intraday 08-20 UTC ==")
d=df.dropna(subset=["d5"]).copy(); d["sd"]=np.sign(d.d5)
d["Rspeed"]=d.retA*d.sd   # ve směru zrychlení
for lab,sub in [("všechny (směr zrychlení)",d),("|d5|>=1.0",d[d.d5.abs()>=1.0]),("|d5|>=1.5",d[d.d5.abs()>=1.5])]:
    n,m,t,h=clus(sub,"Rspeed"); print(f"{lab:26s} n={n:5d} R={m:+.3f} t={t:+.1f} hit={h:4.1f}%")
print("\n== B) Jednotlivé páry: R(A) ve směru diffu, t (shlukovaně po dnech uvnitř páru), p korigované BH (28 testů) ==")
rows=[]
for p,g in df.groupby("pair"):
    x=g.groupby("date").RA.mean(); t,pv=stats.ttest_1samp(x,0); rows.append((p,len(x),x.mean(),t,pv))
T=pd.DataFrame(rows,columns=["pair","n","R","t","p"]).sort_values("p")
m=len(T); T["q"]=[min(1,p*m/(i+1)) for i,p in enumerate(T.p)]
for i in range(m-2,-1,-1): T.loc[T.index[i],"q"]=min(T.q.iloc[i],T.q.iloc[i+1])
print(T.head(6).to_string(index=False,float_format=lambda v:f"{v:.3f}")); print("...");print(T.tail(3).to_string(index=False,float_format=lambda v:f"{v:.3f}"))
print("\n== C) Složka yield: stabilita po čtvrtletích (R(A) ve směru složky, |c|>0.15) ==")
y=df[df.c_yield.abs()>0.15].copy(); y["x"]=np.sign(y.c_yield)*y.retA; y["q"]=pd.to_datetime(y.date).dt.to_period("Q")
print(y.groupby("q").x.agg(["count","mean"]).round(3).T.to_string())
g=y.groupby("date").x.mean(); print(f"celkem t={g.mean()/(g.std(ddof=1)/np.sqrt(len(g))):+.2f}, p(bez korekce na 8 složek)≈{2*(1-stats.norm.cdf(abs(g.mean()/(g.std(ddof=1)/np.sqrt(len(g)))))):.3f}")
print("\n== D) Náklady: odhad spreadu jako % denního ATR ==")
pip=lambda p:0.01 if p.endswith("JPY") else 0.0001
px=df.groupby("pair").apply(lambda g:g.bars.apply(lambda b:b[0][0]).median())
atr_pips=(df.groupby("pair").atr.mean()*px/pd.Series({p:pip(p) for p in px.index}))
spr=pd.Series({p:(1.0 if p in("EURUSD","USDJPY","GBPUSD","AUDUSD","USDCAD","USDCHF","NZDUSD") else 2.0) for p in px.index})
cost=(spr/atr_pips*100).sort_values()
print("spread jako % denního ATR (předpoklad 1 pip majors / 2 pipy crossy):",f"medián {cost.median():.1f} %, min {cost.min():.1f} % ({cost.idxmin()}), max {cost.max():.1f} % ({cost.idxmax()})")
print("průměrné ATR v pipech:",{k:round(v) for k,v in atr_pips.sort_values().items() if k in("EURGBP","EURUSD","USDJPY","GBPJPY","GBPNZD","AUDUSD","EURCHF")})
