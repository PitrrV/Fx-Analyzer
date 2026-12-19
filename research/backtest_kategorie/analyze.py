#!/usr/bin/env python3
"""Krok 3: tabulky z raw.csv -> summary.csv. Výnosy po spreadu; jednotky ATR(14) D1 (srovnatelné mezi páry) a pipy.
Interval spolehlivosti: bootstrap po DNECH (resamplují se celé dny, protože páry ve stejný den jsou silně závislé), 95 %, 2000 opakování, seed 7.
Buňky s n < 30 jsou označené reliable=0.  Týdny: kolik kalendářních týdnů (podle data vstupu) mělo kladný průměr."""
import sys, numpy as np, pandas as pd
raw, out = sys.argv[1], sys.argv[2]
d = pd.read_csv(raw); d["score_signed"] = np.where(d.bias == "BUY", d.score, -d.score)
d["edge_age_d"] = d.edge_age_d.clip(lower=0); d["week"] = pd.to_datetime(d.date).dt.strftime("%G-W%V")
H = ["h4", "eod", "d1", "d3", "d5"]; rng = np.random.default_rng(7)
def pf(x): w, l = x[x > 0].sum(), -x[x < 0].sum(); return np.inf if l == 0 and w > 0 else (w / l if l else np.nan)
def stats(sub, h, label_cols):
    col = f"{h}_atr"; s = sub.dropna(subset=[col]); n = len(s)
    r = dict(label_cols, horizon=h, n=n, n_days=s.date.nunique() if n else 0)
    if n == 0: return r
    x = s[col].values; r.update(mean_atr=x.mean(), median_atr=np.median(x), mean_pips=s[f"{h}_pips"].mean(), hit=(x > 0).mean(), pf=pf(x),
                                mfe_atr=s[f"{h}_mfe_atr"].mean(), mae_atr=s[f"{h}_mae_atr"].mean())
    g = {k: v.values for k, v in s.groupby("date")[col]}; ks = list(g); boots = []
    for _ in range(2000):
        pick = rng.integers(0, len(ks), len(ks)); v = np.concatenate([g[ks[i]] for i in pick]); boots.append(v.mean())
    r["ci_lo"], r["ci_hi"] = np.percentile(boots, [2.5, 97.5])
    wk = s.groupby("week")[col].mean(); r["weeks_pos"], r["weeks_total"] = int((wk > 0).sum()), len(wk)
    r["reliable"] = int(n >= 30); r["ci_excl0"] = int(r["ci_lo"] > 0 or r["ci_hi"] < 0); return r
res = []
def table(tid, groups):  # groups: {label: boolean mask}
    for lab, m in groups.items():
        for h in H: res.append(stats(d[m], h, dict(table=tid, group=lab)))
T = {}
table("1_kategorie", {c: d.category == c for c in ["SILNÝ", "SWEETSPOT", "SLABÝ"]} | {"VŠE": d.category.notna()})
al, op, no = d.edge == "aligned", d.edge == "opposite", d.edge == "none"
table("2_edge", {"edge souhlasí s biasem": al, "edge proti biasu": op, "bez edge signálu": no})
table("2b_edge_stari", {f"souhlasí, stáří {a}": al & d.edge_age_d.between(*b) for a, b in [("0–1 d", (0, 1)), ("2–5 d", (2, 5))]} | {f"proti, stáří {a}": op & d.edge_age_d.between(*b) for a, b in [("0–1 d", (0, 1)), ("2–5 d", (2, 5))]})
sil, sw = d.category == "SILNÝ", d.category == "SWEETSPOT"; ev = d.high_event_today.fillna("") != ""
table("3_kombinace", {"SILNÝ + jistota ≥3/5 (náhrada za hvězdy)": sil & (d.conviction >= 3), "SILNÝ + jistota ≥4/5": sil & (d.conviction >= 4), "SWEETSPOT + edge souhlasí": sw & al,
                      "SILNÝ + edge souhlasí": sil & al, "SILNÝ bez High eventu dne (base/quote)": sil & ~ev, "SILNÝ s High eventem dne": sil & ev, "SWEETSPOT bez eventu": sw & ~ev,
                      "jistota ≥4/5 (jakákoli kategorie)": d.conviction >= 4, "momentum potvrzuje": d.mom_confirms == "POTVRZUJE", "momentum nepotvrzuje": d.mom_confirms == "NEPOTVRZUJE"})
bands = [(0, 20), (20, 40), (40, 60), (60, 80), (80, 100.01)]
table("4_pozice_v_rozpeti", {f"{b} rp {lo}–{min(int(hi),100)}": (d.bias == b) & (d.rp_pos_10d >= lo) & (d.rp_pos_10d < hi) for b in ["BUY", "SELL"] for lo, hi in bands})
table("4b_pravidlo_premium_discount", {"BUY v discountu (rp<40)": (d.bias == "BUY") & (d.rp_pos_10d < 40), "BUY v premiu (rp≥60)": (d.bias == "BUY") & (d.rp_pos_10d >= 60),
                                       "SELL v premiu (rp≥60)": (d.bias == "SELL") & (d.rp_pos_10d >= 60), "SELL v discountu (rp<40)": (d.bias == "SELL") & (d.rp_pos_10d < 40),
                                       "pravidlo ANO (BUY<40 nebo SELL≥60)": ((d.bias == "BUY") & (d.rp_pos_10d < 40)) | ((d.bias == "SELL") & (d.rp_pos_10d >= 60)),
                                       "pravidlo NE (BUY≥60 nebo SELL<40)": ((d.bias == "BUY") & (d.rp_pos_10d >= 60)) | ((d.bias == "SELL") & (d.rp_pos_10d < 40))})
# 5: stejná množina (má d5) -> kolik zisku v jednotlivých horizontech
full = d.dropna(subset=["d5_atr"]); 
for lab, m in {"SILNÝ": full.category == "SILNÝ", "SWEETSPOT": full.category == "SWEETSPOT", "SLABÝ": full.category == "SLABÝ", "VŠE": full.category.notna(), "edge souhlasí": full.edge == "aligned", "jistota ≥4/5": full.conviction >= 4}.items():
    sub = full[m]
    for h in H: res.append(stats(sub, h, dict(table="5_horizonty_stejna_mnozina", group=lab)))
R = pd.DataFrame(res); R.to_csv(out, index=False)
# 7 out-of-sample: kandidátní pravidla, výběr na první polovině dní (podle průměrného d3_atr, n>=30), ověření na druhé
dates = sorted(d.date.unique()); cut = dates[len(dates) // 2]; A, B = d[d.date < cut], d[d.date >= cut]
rules = {"SILNÝ": sil, "SWEETSPOT": sw, "SLABÝ": d.category == "SLABÝ", "SILNÝ+jistota≥3": sil & (d.conviction >= 3), "SWEETSPOT+edge souhlasí": sw & al, "edge souhlasí": al, "edge proti": op,
         "jistota≥4": d.conviction >= 4, "jistota≤1": d.conviction <= 1, "momentum potvrzuje": d.mom_confirms == "POTVRZUJE", "SILNÝ bez eventu": sil & ~ev,
         "BUY<40 / SELL≥60": ((d.bias == "BUY") & (d.rp_pos_10d < 40)) | ((d.bias == "SELL") & (d.rp_pos_10d >= 60)), "BUY≥60 / SELL<40": ((d.bias == "BUY") & (d.rp_pos_10d >= 60)) | ((d.bias == "SELL") & (d.rp_pos_10d < 40))}
oos = []
for k, m in rules.items():
    a, b = A[m.loc[A.index]], B[m.loc[B.index]]
    for h in ["eod", "d1", "d3", "d5"]:
        xa, xb = a[f"{h}_atr"].dropna(), b[f"{h}_atr"].dropna()
        oos.append(dict(rule=k, horizon=h, n_in=len(xa), mean_in=xa.mean() if len(xa) else np.nan, n_out=len(xb), mean_out=xb.mean() if len(xb) else np.nan, hit_in=(xa > 0).mean() if len(xa) else np.nan, hit_out=(xb > 0).mean() if len(xb) else np.nan))
O = pd.DataFrame(oos); O["split_date"] = cut; O.to_csv(out.replace("summary", "oos"), index=False)
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 30)
def show(t, hs=("h4", "eod", "d1", "d3", "d5")):
    s = R[(R.table == t) & R.horizon.isin(hs)]; print("\n==", t)
    print(s[["group", "horizon", "n", "mean_atr", "mean_pips", "hit", "median_atr", "pf", "ci_lo", "ci_hi", "weeks_pos", "weeks_total", "reliable"]].round(3).to_string(index=False))
for t in ["1_kategorie", "2_edge", "2b_edge_stari", "3_kombinace", "4b_pravidlo_premium_discount"]: show(t)
print("\n== OOS (rozdělení před", cut, ")"); print(O.round(3).to_string(index=False))
