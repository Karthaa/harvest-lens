<p align="center">
  <img src="docs/assets/logo.svg" width="72" height="72" alt="Harvest Lens logo">
</p>

<h1 align="center">Harvest Lens</h1>

<p align="center">
  <strong>Crop yield forecasting for India, tested on years it never saw.</strong><br>
  23 years of records, 55 crops, 30 states, and a model that forecasts next season's yield
  for any crop, state and season, right in your browser.
</p>

<p align="center">
  <a href="https://harvest-lens-opal.vercel.app"><strong>Open Harvest Lens</strong></a>
  ·
  <a href="https://harvest-lens-opal.vercel.app/#estimate">Forecast a yield</a>
  ·
  <a href="https://harvest-lens-opal.vercel.app/#model">Model results</a>
  ·
  <a href="#the-story">The SIH story</a>
  ·
  <a href="#founder">Founder</a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Harvest Lens overview: rice yield in Odisha with the trend against India" width="900">
</p>

> **Rebuilt from a Smart India Hackathon prototype.** Our team, Team Error404, placed
> **4th at SIH** with the first version of this idea. Harvest Lens is my ground-up rebuild
> of it: a leak-free model, an honest test against simple baselines, and a fast dashboard.
> The original submission is kept as it was in
> [the team repository](https://github.com/Karthaa/-AI-Powered-Crop-Yield-Optimization).

**Contents:** [The story](#the-story) · [Results](#results) · [A look around](#a-look-around) · [How it works](#how-it-works) · [Data](#data) · [Limitations](#limitations) · [Tech stack](#tech-stack) · [Run it locally](#run-it-locally) · [Security](#security) · [Founder](#founder)

## The story

| Step | What happened |
|---|---|
| **1. The hackathon** | At Smart India Hackathon our team built a Streamlit app with a random forest that predicted crop yield, and placed 4th. |
| **2. The honest look** | Looking back, the model had two problems that are common in student ML projects. It used *Production* as an input, and yield is production divided by area, so the answer was inside the question. It was also tested on a random split, so years from the future leaked into training. |
| **3. A real forecast** | I reframed it as the question a farmer or planner actually has: *before the season starts, what yield should I expect?* The model may only use what is known by then: past yields, the crop's long-run history in that state, and rainfall. |
| **4. Clean data** | I removed 473 bad records, such as a 2012 Odisha rice entry with 12.4 million hectares. I also found that the fertilizer and pesticide columns were synthetic (one national rate times area) and left them out rather than let the model learn noise. |
| **5. A fair test** | Walk-forward backtest: for every year from 2012 to 2019, train only on earlier years, then forecast that year. Six approaches, the same 7,874 forecasts. |
| **6. Shipped** | 300 trees exported to JSON and run in plain JavaScript, so there is no server. CI proves the browser gives the same answers as Python. |

## Results

Walk-forward backtest, 2012 to 2019, **7,874 forecasts**, never trained on the year being forecast. Errors are relative to the actual yield.

| Approach | Within 20% of actual | Median error | 90th percentile error | Log RMSE |
|---|---|---|---|---|
| **Gradient boosting (shipped)** | **72.7%** | 9.6% | **39.3%** | **0.261** |
| Random forest | 73.0% | 9.7% | 39.2% | 0.262 |
| Ridge regression | 70.8% | 11.0% | 41.2% | 0.271 |
| Average of last 3 seasons | 70.9% | 9.7% | 39.9% | 0.277 |
| Last season's yield | 72.4% | 8.2% | 43.5% | 0.288 |
| Long-run average | 55.2% | 17.9% | 45.8% | 0.345 |

How to read this:

- **"Same as last season" is a very strong baseline.** Yields change slowly, so repeating last year lands within 20% about 72% of the time. Most crop-yield demos never compare against it.
- **The model matches it on typical accuracy and cuts the large misses.** Log RMSE drops 9% (0.288 to 0.261), and the worst 10% of errors start at 39% instead of 44%.
- **Where the baseline wins:** it has the lower *median* error, because when nothing unusual happens, repeating last year is hard to beat. That is reported here, not hidden.
- The random forest scores about the same. Gradient boosting ships because it is smaller to export and edges it on log RMSE.

<details>
<summary><strong>Year by year, and what the model relies on</strong></summary>

Share of forecasts within 20% of actual:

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

Rise in log RMSE when each group of inputs is shuffled (permutation importance, averaged over the test years):

| Input group | Effect |
|---|---|
| Long-run history of the crop | +0.0464 |
| Recent average and trend | +0.0130 |
| Last season's yield | +0.0077 |
| Rainfall | +0.0015 |
| Year | +0.0000 |

The model mostly learns how far last season's yield sits from the crop's long-run level in that state and season, and pulls unusual seasons back towards it.

</details>

## A look around

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/forecast.png" alt="The forecast panel: pick a crop, state, season, rainfall and field size"></td>
    <td width="50%"><img src="docs/screenshots/model.png" alt="Model results: six approaches compared, year by year, and what moves the model"></td>
  </tr>
  <tr>
    <td><strong>Forecast next season.</strong> Pick a crop, state and season, set the rainfall you expect and a field size. You get the expected yield, a low and high end, and every input the model used.</td>
    <td><strong>Model results.</strong> The same backtest as above, live on the site: six approaches side by side, accuracy by year, and what the model relies on.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/states.png" alt="Yield and area by state for the selected crop"></td>
    <td><img src="docs/screenshots/season-rain.png" alt="Season mix and a rainfall against yield scatter chart"></td>
  </tr>
  <tr>
    <td><strong>States.</strong> Who leads on yield and on area for any crop. Click a state to focus the whole dashboard on it.</td>
    <td><strong>Seasons and rainfall.</strong> Which sowing season carries the crop, and how yield moves with the year's rainfall, state by state.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/model-dark.png" alt="Model results in dark mode"></td>
    <td align="center"><img src="docs/screenshots/phone.png" alt="Harvest Lens on a phone" width="220"></td>
  </tr>
  <tr>
    <td><strong>Dark mode.</strong> Follows your system setting.</td>
    <td><strong>On a phone.</strong> Filters stack and every chart fits the screen.</td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
    A[crop_yield.csv<br>19,689 records] --> B[Clean<br>drop 473 bad rows]
    B --> C[Features<br>only from earlier years]
    C --> D[Walk-forward backtest<br>2012 to 2019]
    D --> E[Compare with<br>3 baselines + 2 models]
    C --> F[Train final model<br>gradient boosting]
    F --> G[model.json<br>300 trees]
    E --> G
    G --> H[Browser<br>forecasts with no server]
    G --> I[CI checks<br>browser = Python]
```

- **Target:** the change from last season's yield for the same crop, state and season (in log terms). The forecast is last season's yield times the model's adjustment.
- **Model:** scikit-learn `GradientBoostingRegressor`, huber loss, 300 trees of depth 4. Huber loss keeps a few extreme records from dominating.
- **Features (15):** last season's yield and the one before it, 3-season average and trend, gap since the last record, seasons on record; smoothed long-run levels of the crop, crop and state, crop and season, and crop, state and season; annual rainfall, its difference from the state's normal, and last year's difference; year.
- **No leakage:** every lag feature uses only earlier years of the same series, and the long-run levels are computed out-of-fold during training and from training years only during the backtest. `tests/test_features.py` checks that a year's features don't change when that year or later years are altered.
- **Uncertainty:** the low and high ends on the site are the 10th and 90th percentiles of the backtest errors, so they cover 80% of past misses.
- **In the browser:** the trees are exported to `model.json` and evaluated in plain JavaScript. CI checks 25 sample forecasts against Python (`tests/parity.mjs`); they agree to within 1e-6.

## Data

`data/crop_yield.csv`: India crop production, area and annual rainfall by crop, state, season and year, 1997 to 2020 (19,689 rows, 55 crops, 30 states). 2020 is partial and is left out.

Cleaning, all in `pipeline/features.py`:

- Rows with zero area or zero production are dropped.
- A yield more than 3x above or below the median of the same crop, state and season (with at least 3 records) is treated as a data-entry error and dropped. With the zero-production rows, this removes 473 rows.
- Not every crop is in tonnes. Coconut is in nuts, cotton in bales of 170 kg, and jute and mesta in bales of 180 kg, the units Indian crop statistics use. The site shows each crop in its own unit. Errors are relative, so this does not affect the scores.
- The fertilizer and pesticide columns are a single national rate multiplied by area, so they carry no information about a field and are not used.

## Limitations

- **Rainfall in the backtest is the observed figure for the test year.** A real pre-season forecast would use a rainfall outlook, which is less accurate. Rainfall is the weakest input group, so the effect is small, but the backtest is slightly optimistic for that reason.
- **State-level data.** A forecast describes a typical field in that state, not a specific farm, soil or variety.
- A crop, state and season with no earlier record falls back to its long-run level, which is less accurate than a forecast from last season.

## Tech stack

| | |
|---|---|
| Model | Python, pandas, scikit-learn (gradient boosting, huber loss) |
| Site | HTML, CSS and vanilla JavaScript, hand-drawn SVG charts, no framework |
| Model in the browser | Trees exported to JSON and evaluated in JavaScript |
| Tests | pytest leakage tests, a browser and Python parity check |
| CI | GitHub Actions: tests and a full training run on every push |
| Hosting | Vercel, static, with strict security headers |

## Run it locally

You need Python 3.13 and Node 22.

```bash
python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q tests                              # leakage tests
python pipeline/train.py data/crop_yield.csv dist      # backtest, train, export (about 3 minutes)
node tests/parity.mjs dist/model.json                  # browser model matches Python
cp web/index.html web/style.css web/app.js dist/
python -m http.server -d dist 8000                     # open http://localhost:8000
```

### Deploys

Vercel builds the site on every push to `main`: it installs the pinned packages, trains the model and serves `dist/`. The model files are built, never committed. The README screenshots are taken by the `screenshots` workflow, run by hand from the Actions tab.

### Project layout

```
data/crop_yield.csv        source data
pipeline/features.py       cleaning, lag features, leak-free encodings
pipeline/train.py          walk-forward backtest, baselines, final model, JSON export
tests/test_features.py     leakage tests
tests/parity.mjs           browser model vs Python check
web/                       the dashboard: HTML, CSS, vanilla JS, SVG charts
scripts/screenshots.mjs    README screenshots with Playwright
docs/                      screenshots and assets for this README
vercel.json                build and security headers
.github/workflows/         ci.yml (tests, training) and screenshots.yml
```

## Security

- Static site: no server, no database, no accounts. The only thing stored is your filter choice, in your own browser.
- Strict Content Security Policy (scripts only from the site itself, no framing), `nosniff`, a strict referrer policy, and a permissions policy that turns off camera, microphone and location.
- Every value from the data is escaped before it reaches the page.
- CI runs with a read-only token, actions are pinned to commit SHAs, and Python packages are pinned to exact versions.

## Founder

<p align="center">
  <img src="docs/assets/sreehari-s-kartha.png" alt="Photo of SREEHARI S KARTHA" width="120" height="120">
</p>

<p align="center">
  <strong>SREEHARI S KARTHA</strong><br>
  Built Harvest Lens: model, data pipeline and dashboard · Kerala, India<br>
  B.Tech Computer Science (AI and ML)
</p>

<p align="center">
  <a href="https://sreehariskartha.vercel.app"><img src="https://img.shields.io/badge/Portfolio-sreehariskartha.vercel.app-10291D?style=flat-square" alt="Portfolio: sreehariskartha.vercel.app"></a>
  <a href="https://www.linkedin.com/in/sreehariskartha/"><img src="https://img.shields.io/badge/LinkedIn-sreehariskartha-0A66C2?style=flat-square" alt="LinkedIn: sreehariskartha"></a>
  <a href="https://github.com/Karthaa"><img src="https://img.shields.io/badge/GitHub-Karthaa-181717?style=flat-square&logo=github" alt="GitHub: Karthaa"></a>
</p>

<p align="center">
  Rebuilt from our Smart India Hackathon prototype, with thanks to Team Error404 (4th place).<br>
  Questions, ideas or work on agriculture data? Reach out on
  <a href="https://www.linkedin.com/in/sreehariskartha/">LinkedIn</a>.
</p>

## License

All rights reserved by the owner. The code is public to read, but there is no
open-source licence, so it may not be reused without permission.
