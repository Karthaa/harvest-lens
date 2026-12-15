# Harvest Lens

**Crop yield forecasting for India.** An interactive dashboard over 23 years of state-level crop records, and a gradient-boosted model that forecasts next season's yield for any crop, state and season, tested the honest way: on years it never saw.

**Live demo:** https://harvest-lens-opal.vercel.app

## Background

Harvest Lens is rebuilt from our Smart India Hackathon prototype, which placed **4th** as Team Error404. The original submission (a Streamlit app with a random forest) stays as it was in [the team repository](https://github.com/Karthaa/-AI-Powered-Crop-Yield-Optimization).

This version is a rewrite with a different goal: a forecast you could have made *before* the season, judged against what actually happened.

What changed from the prototype:

| | Hackathon prototype | Harvest Lens |
|---|---|---|
| Inputs | included `Production`, the quantity being predicted (yield = production / area) | only what is known before the season: past yields, long-run history, rainfall |
| Testing | random train/test split, so future years leaked into training | walk-forward: every year from 2012 to 2019 is forecast by a model trained only on earlier years |
| Comparison | none | five other approaches, including the naive "same as last season" baseline |
| Delivery | Streamlit server | static site, the model runs in the browser |

## Results

Walk-forward backtest, 2012 to 2019, **7,874 forecasts**. Errors are relative to the actual yield.

| Approach | Within 20% of actual | Median error | 90th percentile error | Log RMSE |
|---|---|---|---|---|
| **Gradient boosting (shipped)** | 72.7% | 9.6% | 39.3% | 0.261 |
| Random forest | 73.0% | 9.7% | 39.2% | 0.262 |
| Ridge regression | 70.8% | 11.0% | 41.2% | 0.271 |
| Average of last 3 seasons | 70.9% | 9.7% | 39.9% | 0.277 |
| Last season's yield | 72.4% | 8.2% | 43.5% | 0.288 |
| Long-run average | 55.2% | 17.9% | 45.8% | 0.345 |

How to read this:

- **Last season's yield is a very strong baseline.** Farm yields change slowly, so "same as last year" is right within 20% about 72% of the time. Most published crop-yield demos never compare against it.
- **The model matches it on typical accuracy and cuts the large misses.** Log RMSE drops 9% (0.288 to 0.261) and the worst 10% of errors start at 39% instead of 44%. The baseline has the lower *median* error, because when nothing unusual happens, repeating last year is hard to beat.
- The random forest scores about the same. Gradient boosting ships because it is smaller to export and matches the forest on log RMSE.

Year by year, share within 20%:

| Year | Model | Last season |
|---|---|---|
| 2012 | 74.9% | 73.7% |
| 2013 | 72.0% | 71.6% |
| 2014 | 74.0% | 75.9% |
| 2015 | 71.4% | 70.6% |
| 2016 | 65.2% | 64.3% |
| 2017 | 73.5% | 72.6% |
| 2018 | 74.2% | 75.1% |
| 2019 | 76.1% | 75.2% |

### What the model relies on

Rise in log RMSE when each group of inputs is shuffled (permutation importance, averaged over the test years):

| Input group | Effect |
|---|---|
| Long-run history of the crop | +0.0464 |
| Recent average and trend | +0.0130 |
| Last season's yield | +0.0077 |
| Rainfall | +0.0015 |
| Year | +0.0000 |

The model mostly learns *how far last season's yield sits from the crop's long-run level* in that state and season, and pulls unusual seasons back towards it.

## How the model works

- **Target:** the log-ratio of this season's yield to last season's for the same crop, state and season. The forecast is last season's yield times the model's adjustment.
- **Model:** scikit-learn `GradientBoostingRegressor`, huber loss, 300 trees of depth 4. Huber loss keeps a few extreme records from dominating.
- **Features (15):** last season's yield and the one before it, 3-season average and trend, gap since the last record, seasons on record; smoothed target encodings of the crop, crop-state, crop-season and crop-state-season long-run level; annual rainfall, its anomaly against the state normal, and last year's anomaly; year.
- **No leakage:** every lag feature uses only earlier years of the same series, and target encodings are computed out-of-fold during training and from the training years only during the backtest. `tests/test_features.py` checks that features for a year do not change when that year or later years are altered.
- **Uncertainty:** the low and high ends shown on the site are the 10th and 90th percentiles of the backtest errors, so they cover 80% of past misses.
- **In the browser:** the trained trees are exported to `model.json` and evaluated in plain JavaScript. CI checks 25 sample forecasts from the browser code against Python (`tests/parity.mjs`); they agree to within 1e-6.

## Data

`data/crop_yield.csv`: India crop production, area and annual rainfall by crop, state, season and year, 1997 to 2020 (19,689 rows, 55 crops, 30 states). 2020 is partial and is left out.

Cleaning, all in `pipeline/features.py`:

- Rows with zero area or zero production are dropped.
- A yield more than 3x above or below the median of the same crop, state and season (with at least 3 records) is treated as a data-entry error and dropped. This removes 473 rows, for example a 2012 Odisha rice record with an area of 12.4 million hectares.
- Coconut is reported in nuts, not tonnes, so its yield is shown as nuts per hectare.
- The fertilizer and pesticide columns in the source file are a single national rate multiplied by area, so they carry no information about a field and are not used.

## Limitations

- **Rainfall in the backtest is the observed annual figure for the test year.** A real pre-season forecast would use a rainfall outlook instead, which is less accurate. Rainfall is the weakest input group, so the effect on the scores is small, but the backtest is slightly optimistic for that reason.
- State-level data. A forecast describes a typical field in that state, not a specific farm, soil or variety.
- A crop, state and season with no earlier record falls back to its long-run level, which is less accurate than a forecast from last season.

## Run it locally

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q tests                              # leakage tests
python pipeline/train.py data/crop_yield.csv dist      # backtest, train, export (about 3 minutes)
node tests/parity.mjs dist/model.json                   # browser model matches Python
cp web/index.html web/style.css web/app.js dist/
python -m http.server -d dist 8000                     # open http://localhost:8000
```

## Project layout

```
data/crop_yield.csv        source data
pipeline/features.py       cleaning, lag features, leak-free encodings
pipeline/train.py          walk-forward backtest, baselines, final model, JSON export
tests/test_features.py     leakage tests
tests/parity.mjs           browser model vs Python check
web/                       the dashboard: HTML, CSS, vanilla JS, SVG charts
vercel.json                build and security headers
.github/workflows/ci.yml   tests and a full training run on every push
```

## Security

- Static site: no server, no database, no user data stored anywhere except the browser's own filter choice in `localStorage`.
- Strict Content Security Policy (scripts only from the site itself, no framing), `nosniff`, a strict referrer policy and a permissions policy that turns off camera, microphone and location.
- Every value from the data is escaped before it reaches the page.
- CI runs with a read-only token, actions are pinned to commit SHAs and Python packages are pinned to exact versions.

## Credits

Built by **Sreehari S Kartha**. Rebuilt from the Smart India Hackathon prototype by Team Error404 (4th place).
