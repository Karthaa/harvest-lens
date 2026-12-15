"""Data cleaning and leak-free feature engineering for Harvest Lens.

Every feature for a record in year Y uses only information available before
sowing in year Y: earlier yields of the same series, long-run averages fitted
on training rows, and rainfall.
"""
import numpy as np
import pandas as pd
from sklearn.model_selection import KFold

KEY = ["Crop", "State", "Season"]
SMOOTH = 5  # shrink small groups towards the broader group
FEATURES = ["enc_css", "enc_cs", "enc_c", "enc_cse", "last", "lag1", "mean3", "gap", "n_hist",
            "trend3", "last_minus_enc", "rain", "rain_anom", "prev_rain_anom", "year"]
GROUPS = {
    "Last season's yield": ["last", "lag1", "gap"],
    "Recent average and trend": ["mean3", "trend3", "n_hist"],
    "Long-run history of the crop": ["enc_css", "enc_cs", "enc_c", "enc_cse", "last_minus_enc"],
    "Rainfall": ["rain", "rain_anom", "prev_rain_anom"],
    "Year": ["year"],
}


def load(path, last_year=2019):
    """Read the CSV, drop zero-production rows and gross outliers, add lag features."""
    d = pd.read_csv(path)
    for c in KEY:
        d[c] = d[c].str.strip()
    d = d[(d.Area > 0) & (d.Crop_Year <= last_year)].copy()  # 2020 has only 37 rows
    n0 = len(d)
    d["y"] = d.Production / d.Area
    g = d.groupby(KEY).y
    med, cnt = g.transform("median"), g.transform("size")
    ratio = d.y / med
    bad = (d.Production <= 0) | ((cnt >= 3) & (med > 0) & ((ratio > 3) | (ratio < 1 / 3)))
    d = d[~bad].copy()
    d["t"] = np.log(d.y)
    return add_lags(d), n0, int(bad.sum())


def add_lags(d):
    d = d.sort_values(KEY + ["Crop_Year"]).reset_index(drop=True)
    gp = d.groupby(KEY)
    d["prev_year"] = gp.Crop_Year.shift(1)
    d["last_t"] = gp.t.shift(1)
    d["gap"] = d.Crop_Year - d.prev_year
    d["lag1"] = np.where(d.gap == 1, d.last_t, np.nan)
    d["mean3"] = gp.t.transform(lambda s: s.shift(1).rolling(3, min_periods=1).mean())
    d["trend3"] = gp.t.transform(lambda s: s.shift(1).diff().rolling(3, min_periods=1).mean())
    d["n_hist"] = gp.cumcount()
    rain = d.groupby(["State", "Crop_Year"]).Annual_Rainfall.first().reset_index()
    rain["prev_rain"] = rain.groupby("State").Annual_Rainfall.shift(1)
    return d.merge(rain[["State", "Crop_Year", "prev_rain"]], on=["State", "Crop_Year"], how="left")


def encoders(train):
    """Smoothed mean log-yield per group, each level shrunk towards the one above."""
    gm = train.t.mean()
    c = train.groupby("Crop").t.agg(["sum", "count"])
    enc_c = ((c["sum"] + SMOOTH * gm) / (c["count"] + SMOOTH)).to_dict()

    def level(keys, parent):
        a = train.groupby(keys).t.agg(["sum", "count"]).reset_index()
        pv = a.apply(parent, axis=1)
        a["v"] = (a["sum"] + SMOOTH * pv) / (a["count"] + SMOOTH)
        return {tuple(k): v for k, v in zip(a[keys].values.tolist(), a.v)}

    pc = lambda row: enc_c.get(row.Crop, gm)
    enc_cs = level(["Crop", "State"], pc)
    enc_cse = level(["Crop", "Season"], pc)
    enc_css = level(KEY, lambda row: enc_cs.get((row.Crop, row.State), pc(row)))
    rain = train.groupby("State").Annual_Rainfall.mean().to_dict()
    return dict(gm=gm, c=enc_c, cs=enc_cs, cse=enc_cse, css=enc_css, rain=rain)


def featurize(df, e):
    c = df.Crop.map(e["c"]).fillna(e["gm"])
    cs = pd.Series([e["cs"].get(k) for k in zip(df.Crop, df.State)], index=df.index).fillna(c)
    cse = pd.Series([e["cse"].get(k) for k in zip(df.Crop, df.Season)], index=df.index).fillna(c)
    css = pd.Series([e["css"].get(k) for k in zip(df.Crop, df.State, df.Season)], index=df.index).fillna(cs)
    normal = df.State.map(e["rain"]).fillna(df.Annual_Rainfall)
    last = df.last_t.fillna(css)
    return pd.DataFrame({
        "enc_css": css, "enc_cs": cs, "enc_c": c, "enc_cse": cse,
        "last": last, "lag1": df.lag1.fillna(last), "mean3": df.mean3.fillna(css),
        "gap": df.gap.fillna(99).clip(upper=99), "n_hist": df.n_hist,
        "trend3": df.trend3.fillna(0), "last_minus_enc": last - css,
        "rain": df.Annual_Rainfall, "rain_anom": df.Annual_Rainfall / normal - 1,
        "prev_rain_anom": (df.prev_rain / normal - 1).fillna(0), "year": df.Crop_Year,
    })[FEATURES]


def oof_features(train, seed=42):
    """Out-of-fold encodings, so no training row sees its own target inside a feature."""
    parts = []
    for fit_idx, enc_idx in KFold(5, shuffle=True, random_state=seed).split(train):
        parts.append(featurize(train.iloc[enc_idx], encoders(train.iloc[fit_idx])))
    return pd.concat(parts).loc[train.index]
