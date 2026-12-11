#!/usr/bin/env python3
"""Výzkum: přidává Open Interest (CME futures, týdenní COT TFF) něco k predikci pohybu měny?
Jen čtení (data/research/cot_tff.json, data/fx_daily). Nemění produkční kód.
Vstup v pátek po úterních datech, výnos měny vs USD za 1/4/8 týdnů. t-stat zjednodušený (n_eff ~ n/h)."""
import json, math, bisect, collections, statistics as st
from datetime import date, timedelta
T=json.load(open('data/research/cot_tff.json'))
PAIR={'EUR':('EURUSD',0),'GBP':('GBPUSD',0),'AUD':('AUDUSD',0),'NZD':('NZDUSD',0),'JPY':('USDJPY',1),'CHF':('USDCHF',1),'CAD':('USDCAD',1)}
MAIN={'EUR':'EURO FX - CHICAGO','JPY':'JAPANESE YEN','CHF':'SWISS FRANC','AUD':'AUSTRALIAN DOLLAR','CAD':'CANADIAN DOLLAR','GBP':'BRITISH POUND','NZD':'NZ'}
def cl(dates,closes,d):
    i=bisect.bisect_right(dates,d)-1; return closes[i] if i>=0 else None
def pr(hist,x): return 100.0*sum(1 for h in hist if h<=x)/len(hist)
rows=[]  # (cur,datum,feat dict, ret dict)
for c,(pair,inv) in PAIR.items():
    data={}
    for r in T[c]:
        m=r['m']
        if 'XRATE' in m or 'SMALL' in m or not (MAIN[c] in m or m.startswith(MAIN[c])): continue
        data[r['d']]=r
    ds=sorted(data); px=json.load(open(f'data/fx_daily/{pair}.json')); D,Cl=px['dates'],px['closes']
    sgn=-1 if inv else 1
    oi=[data[d]['oi'] for d in ds]; lv=[(data[d]['lml']-data[d]['lms'])/data[d]['oi'] for d in ds]
    for i in range(156,len(ds)):
        pub=(date.fromisoformat(ds[i])+timedelta(days=3)).isoformat()
        p0=cl(D,Cl,pub); pt=cl(D,Cl,ds[i]); pt4=cl(D,Cl,ds[i-4])
        if not (p0 and pt and pt4): continue
        past=sgn*(pt/pt4-1)*100                     # minulý 4t pohyb měny
        doi=(oi[i]/oi[i-4]-1)*100                   # změna OI za 4 t
        oip=pr(oi[i-156:i],oi[i])                   # percentil OI
        lvp=pr(lv[i-156:i],lv[i])
        ret={}
        for h in (1,4,8):
            pe=(date.fromisoformat(pub)+timedelta(weeks=h)).isoformat()
            if pe>D[-1]: continue
            ret[h]=sgn*(cl(D,Cl,pe)/p0-1)*100
        rows.append((c,ds[i],dict(past=past,doi=doi,oip=oip,lvp=lvp),ret))
def summ(sel,h):
    sel=[(d,s,r[h]) for d,s,r in sel if h in r]
    if len(sel)<20: return None
    v=[s*x for _,s,x in sel]; n=len(v); m=sum(v)/n; sd=st.pstdev(v) or 1e-9
    t=m/(sd/math.sqrt(max(1,n/h)))
    sub={}
    for lab,a,b in (('2009-14','2009','2015'),('2015-20','2015','2021'),('2021+','2021','2100')):
        vv=[s*x for d,s,x in sel if a<=d[:4]<b]
        sub[lab]=(len(vv),round(100*sum(1 for x in vv if x>0)/len(vv),1) if vv else None)
    return dict(n=n,hit=round(100*sum(1 for x in v if x>0)/n,1),mean=round(m,3),t=round(t,2),sub=sub)
RULES={
 'Trend potvrzený OI (past>0 & dOI>0 → pokračování)': lambda f:(1 if f['past']>0 else -1) if f['doi']>5 else 0,
 'Trend bez OI (past≠0 & dOI<−5 → pokračování)': lambda f:(1 if f['past']>0 else -1) if f['doi']<-5 else 0,
 'Samotné momentum 4t (kontrola, bez OI)': lambda f:(1 if f['past']>0 else -1),
 'Pokles OI při trendu → obrat (dOI<−5, proti past)': lambda f:(-1 if f['past']>0 else 1) if f['doi']<-5 else 0,
 'Squeeze: LV extrém + OI percentil ≥80 → kontrarián': lambda f:(-1 if f['lvp']>=85 else 1 if f['lvp']<=15 else 0) if f['oip']>=80 else 0,
 'LV extrém + OI nízký (≤20) → kontrarián': lambda f:(-1 if f['lvp']>=85 else 1 if f['lvp']<=15 else 0) if f['oip']<=20 else 0,
}
out={}
for name,rule in RULES.items():
    sel=[(d,rule(f),r) for c,d,f,r in rows if rule(f)]
    out[name]={h:summ(sel,h) for h in (1,4,8)}
    print('\n##',name)
    for h in (1,4,8):print(f'  {h}t:',out[name][h])
json.dump(out,open('research/cot_oi/results.json','w'),ensure_ascii=False,indent=1)
print('\nřádků',len(rows))
