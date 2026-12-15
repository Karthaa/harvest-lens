"""Backtest, train and export the Harvest Lens yield model.

Usage: python pipeline/train.py data/crop_yield.csv <output folder>

1. Walk-forward backtest: for each year Y from 2012 to 2019, fit on every year
   before Y and predict Y. Baselines and candidate models share the same folds.
2. Fit the chosen model on all years and export it, with its backtest results,
   as model.json. The browser evaluates the trees directly; no server needed.
3. Export the cleaned records as data.json for the dashboard.
"""
import json
import os
import sys
import time

import numpy as np
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from features import FEATURES, GROUPS, encoders, featurize, load, oof_features

SEED = 42
TEST_YEARS = range(2012, 2020)


def shipped_model():
    # Predicts the change from last season's yield (in log terms). Huber loss
    # keeps a few wild records from dragging the fit.
    return GradientBoostingRegressor(loss="huber", alpha=0.9, n_estimators=300, max_depth=4,
                                     learning_rate=0.05, subsample=0.8, min_samples_leaf=20,
                                     random_state=SEED)


CANDIDATES = {
    "Ridge regression": lambda: make_pipeline(StandardScaler(), Ridge(1.0)),
    "Random forest": lambda: RandomForestRegressor(300, min_samples_leaf=5, max_features=0.5,
                                                   n_jobs=-1, random_state=SEED),
    "Gradient boosting (shipped)": shipped_model,
}
BASELINES = {
    "Long-run average": lambda X: X.enc_css.values,
    "Last season's yield": lambda X: X["last"].values,
    "Average of last 3 seasons": lambda X: X.mean3.values,
}


def scores(t, p):
    err = np.abs(np.exp(p - t) - 1)
    return {"within20": float(np.mean(err <= 0.2)), "median_error": float(np.median(err)),
            "p90_error": float(np.quantile(err, 0.9)), "rmse_log": float(np.sqrt(np.mean((p - t) ** 2)))}


def group_importance(model, X, base, t, rng):
    """Rise in log-RMSE when a group of related inputs is shuffled together."""
    ref = scores(t, base + model.predict(X))["rmse_log"]
    out = {}
    for name, cols in GROUPS.items():
        Xs = X.copy()
        idx = rng.permutation(len(X))
        Xs[cols] = X[cols].values[idx]
        out[name] = scores(t, base + model.predict(Xs))["rmse_log"] - ref
    return out


def tree_json(est):
    tr = est.tree_
    return [tr.feature.tolist(), [round(float(x), 6) for x in tr.threshold],
            tr.children_left.tolist(), tr.children_right.tolist(),
            [round(float(v[0][0]), 6) for v in tr.value]]


def main(src, out):
    os.makedirs(out, exist_ok=True)
    d, n_raw, removed = load(src)
    rng = np.random.default_rng(SEED)
    preds = {k: [] for k in [*BASELINES, *CANDIDATES]}
    truth, years, residuals, importance = [], [], [], []
    for Y in TEST_YEARS:
        t0 = time.time()
        train, test = d[d.Crop_Year < Y], d[d.Crop_Year == Y]
        Xtr, Xte = oof_features(train), featurize(test, encoders(train))
        for name, f in BASELINES.items():
            preds[name].append(f(Xte))
        for name, make in CANDIDATES.items():
            m = make().fit(Xtr, train.t - Xtr["last"])
            preds[name].append(Xte["last"].values + m.predict(Xte))
            if name.endswith("(shipped)"):
                residuals.append(test.t.values - preds[name][-1])
                importance.append(group_importance(m, Xte, Xte["last"].values, test.t.values, rng))
        truth.append(test.t.values)
        years.append(Y)
        print(f"backtest {Y}: {len(test)} records, {time.time() - t0:.0f}s", flush=True)

    t_all = np.concatenate(truth)
    comparison = [{"model": k, **scores(t_all, np.concatenate(v))} for k, v in preds.items()]
    per_year = [{"year": y, "model": scores(truth[i], preds["Gradient boosting (shipped)"][i]),
                 "last_season": scores(truth[i], preds["Last season's yield"][i])}
                for i, y in enumerate(years)]
    res = np.concatenate(residuals)
    imp = {g: float(np.mean([r[g] for r in importance])) for g in GROUPS}
    for row in comparison:
        print(f"{row['model']:30s} within20={row['within20']:.3f} median={row['median_error']:.3f} "
              f"p90={row['p90_error']:.3f} rmse_log={row['rmse_log']:.3f}")

    # Final model on every year
    X = oof_features(d)
    final = shipped_model().fit(X, d.t - X["last"])
    e = encoders(d)
    trees = [tree_json(est[0]) for est in final.estimators_]
    sample = X.iloc[:: max(1, len(X) // 25)].head(25)
    raw = final.predict(sample)
    tree_sum = np.array([sum(est[0].predict(sample.values.astype(np.float32)) for est in final.estimators_)]).ravel()
    init = float(np.mean(raw - final.learning_rate * tree_sum))

    crops = sorted(d.Crop.unique()); seasons = sorted(d.Season.unique()); states = sorted(d.State.unique())
    ci = {c: i for i, c in enumerate(crops)}; si = {c: i for i, c in enumerate(seasons)}; ti = {c: i for i, c in enumerate(states)}
    model = {
        "features": FEATURES, "init": init, "lr": final.learning_rate, "trees": trees,
        "enc": {"gm": e["gm"], "c": {ci[k]: v for k, v in e["c"].items()},
                "cs": {f"{ci[a]}|{ti[b]}": v for (a, b), v in e["cs"].items()},
                "cse": {f"{ci[a]}|{si[b]}": v for (a, b), v in e["cse"].items()},
                "css": {f"{ci[a]}|{ti[b]}|{si[s]}": v for (a, b, s), v in e["css"].items()},
                "rain": {ti[k]: v for k, v in e["rain"].items()}},
        "band": [float(np.quantile(res, 0.1)), float(np.quantile(res, 0.9))],
        "lastYear": int(d.Crop_Year.max()),
        "backtest": {"years": [years[0], years[-1]], "records": int(len(t_all)),
                     "comparison": comparison, "perYear": per_year, "importance": imp},
        "checks": [[list(map(float, r)), float(p)] for r, p in zip(sample.values, raw)],
    }
    rows = [[ci[x.Crop], int(x.Crop_Year), si[x.Season], ti[x.State], round(float(x.Area)),
             round(float(x.Production)), round(float(x.Annual_Rainfall))] for x in d.itertuples()]
    data = {"crops": crops, "seasons": seasons, "states": states, "removed": removed, "total": n_raw,
            "cols": ["crop", "year", "season", "state", "area_ha", "production", "rainfall_mm"], "rows": rows}
    json.dump(data, open(f"{out}/data.json", "w"), separators=(",", ":"))
    json.dump(model, open(f"{out}/model.json", "w"), separators=(",", ":"))
    print(f"exported {len(rows)} records, {len(trees)} trees")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
