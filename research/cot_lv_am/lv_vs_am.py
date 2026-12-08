#!/usr/bin/env python3
"""Výzkum: má swing smysl stavět na COT LV (Leveraged Funds) nebo AM (Asset Managers)?
Jen čtení dat (data/research/cot_tff.json, data/fx_daily/*.json). Nemění produkční kód.
Pro 7 měn vs USD: pozice/OI -> rolling percentil (156 týdnů, jen minulost) -> extrém (>=85 / <=15)
-> budoucí výnos měny vs USD od pátku po úterním datu (zveřejnění) za 1/4/8 týdnů.
Kontrarián = proti extrému. Hlásí n, hit rate, průměr v %, t-stat (Newey-West-naivní: n_eff ~ n/h), podobdobí."""
import json, math, bisect, collections, statistics as st
from datetime import date, timedelta
T=json.load(open('data/research/cot_tff.json'))
# měna -> (pár, invertovat?)  výnos měny vs USD
PAIR={'EUR':('EURUSD',0),'GBP':('GBPUSD',0),'AUD':('AUDUSD',0),'NZD':('NZDUSD',0),'JPY':('USDJPY',1),'CHF':('USDCHF',1),'CAD':('USDCAD',1)}
MAIN={'EUR':'EURO FX - CHICAGO MERCANTILE EXCHANGE','JPY':'JAPANESE YEN','CHF':'SWISS FRANC','AUD':'AUSTRALIAN DOLLAR','CAD':'CANADIAN DOLLAR','GBP':'BRITISH POUND','NZD':'NZ'}
def px(c):
    d=json.load(open(f'data/fx_daily/{PAIR[c][0]}.json'));return d['dates'],d['closes']
def close_on_or_before(dates,closes,dstr):
    i=bisect.bisect_right(dates,dstr)-1
    return closes[i] if i>=0 else None
def pct_rank(hist,x):
    return 100.0*sum(1 for h in hist if h<=x)/len(hist)
rows=collections.defaultdict(list)  # (měna,skupina,h)->[(datum,sig,ret)]
for c in PAIR:
    # hlavní trh, jedna řada na datum
    data={}
    for r in T[c]:
        if not r['m'].startswith(MAIN[c].split(' - ')[0]) and MAIN[c] not in r['m']: continue
        if 'XRATE' in r['m'] or 'SMALL' in r['m']: continue
        data[r['d']]=r
    ds=sorted(data)
    if len(ds)<200: print('málo dat',c,len(ds));continue
    dates,closes=px(c); inv=PAIR[c][1]
    lv=[(data[d]['lml']-data[d]['lms'])/data[d]['oi'] for d in ds]
    am=[(data[d]['aml']-data[d]['ams'])/data[d]['oi'] for d in ds]
    W=156
    for i in range(W,len(ds)):
        pub=(date.fromisoformat(ds[i])+timedelta(days=3)).isoformat()  # pátek
        p0=close_on_or_before(dates,closes,pub)
        if p0 is None: continue
        for g,ser in (('LV',lv),('AM',am)):
            pr=pct_rank(ser[i-W:i],ser[i])
            dchg=ser[i]-ser[i-4]  # změna za 4 týdny
            for h in (1,4,8):
                pe=(date.fromisoformat(pub)+timedelta(weeks=h)).isoformat()
                if pe>dates[-1]: continue
                p1=close_on_or_before(dates,closes,pe)
                ret=(p1/p0-1)*100
                if inv: ret=-ret   # výnos MĚNY vs USD
                rows[(c,g,h)].append((ds[i],pr,dchg,ret))
def summarize(sel,h):
    # sel: list (datum, směr_signálu(+1 čekám růst měny,-1 pokles), ret)
    if len(sel)<15: return None
    r=[s*ret for _,s,ret in sel]  # výnos ve směru signálu
    n=len(r);m=sum(r)/n;sd=st.pstdev(r) or 1e-9
    neff=max(1,n/h)  # překryv oken
    t=m/(sd/math.sqrt(neff))
    return dict(n=n,hit=round(100*sum(1 for x in r if x>0)/n,1),mean=round(m,3),t=round(t,2))
def run(name,rule):
    out={}
    for h in (1,4,8):
        sel=[]
        for (c,g,hh),lst in rows.items():
            if hh!=h or g!=name['g']:continue
            for d,pr,dchg,ret in lst:
                s=rule(pr,dchg)
                if s: sel.append((d,s,ret))
        out[h]=summarize(sel,h)
        # podobdobí
        sub={}
        for lab,a,b in (('2009-2014','2009','2015'),('2015-2020','2015','2021'),('2021-now','2021','2100')):
            ss=[x for x in sel if a<=x[0][:4]<b]
            sub[lab]=summarize(ss,h)
        out[(h,'sub')]=sub
    return out
res={}
for g in ('LV','AM'):
    for lab,rule in (('kontrarián extrém (pct>=85 -> čekám pokles, <=15 -> růst)',lambda pr,dc:(-1 if pr>=85 else 1 if pr<=15 else 0)),
                     ('trend extrém (pct>=85 -> růst, <=15 -> pokles)',lambda pr,dc:(1 if pr>=85 else -1 if pr<=15 else 0)),
                     ('trend změny za 4 t (zvyšují net long -> růst)',lambda pr,dc:(1 if dc>0 else -1 if dc<0 else 0)),
                     ('kontrarián silný extrém (pct>=95/<=5)',lambda pr,dc:(-1 if pr>=95 else 1 if pr<=5 else 0))):
        res[f'{g} | {lab}']=run({'g':g},rule)
# kombinace LV extrém + AM proti
def combo(h,agree):
    sel=[]
    for c in PAIR:
        L={d:(pr,dc,ret) for d,pr,dc,ret in rows.get((c,'LV',h),[])}
        A={d:(pr,dc,ret) for d,pr,dc,ret in rows.get((c,'AM',h),[])}
        for d,(pl,_,ret) in L.items():
            if d not in A: continue
            pa=A[d][0]
            sl=-1 if pl>=85 else 1 if pl<=15 else 0
            if not sl: continue
            am_dir=1 if pa>=50 else -1   # AM net nad/pod mediánem
            # AM "proti" LV extrému = AM stojí na druhé straně, než kam míří LV (LV long extrém, AM pod mediánem)
            lv_dir=-sl  # skutečná pozice LV
            opp=(am_dir!=lv_dir)
            if opp==agree: sel.append((d,sl,ret))
    return summarize(sel,h)
res['LV extrém + AM PROTI (kontrarián)']={h:combo(h,True) for h in (1,4,8)}
res['LV extrém + AM STEJNĚ (kontrarián)']={h:combo(h,False) for h in (1,4,8)}
json.dump({str(k):{str(a):b for a,b in v.items()} for k,v in res.items()},open('research/cot_lv_am/results.json','w'),ensure_ascii=False,indent=1)
for k,v in res.items():
    print('\n##',k)
    for h in (1,4,8):
        print(f'  h={h}t:',v.get(h) if isinstance(v,dict) else v)
        if isinstance(v,dict) and (h,'sub') in v: print('     podobdobí:',{a:(b and (b['n'],b['hit'],b['mean'],b['t'])) for a,b in v[(h,'sub')].items()})
