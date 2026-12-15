"""Checks that features never use information from the year being predicted."""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from features import add_lags, encoders, featurize  # noqa: E402


def frame():
    rows = []
    for year in range(2000, 2010):
        for state, rain in [("A", 1000), ("B", 1500)]:
            area = 100.0
            prod = area * (1 + 0.1 * (year - 2000)) * (2 if state == "B" else 1)
            rows.append({"Crop": "Rice", "State": state, "Season": "Kharif", "Crop_Year": year,
                         "Area": area, "Production": prod, "Annual_Rainfall": rain + year})
    d = pd.DataFrame(rows)
    d["y"] = d.Production / d.Area
    d["t"] = np.log(d.y)
    return d


def features_for(d, year):
    d = add_lags(d)
    train, test = d[d.Crop_Year < year], d[d.Crop_Year == year]
    return featurize(test, encoders(train)).reset_index(drop=True)


def test_features_ignore_the_target_year_and_later():
    d = frame()
    before = features_for(d, 2006)
    changed = d.copy()
    future = changed.Crop_Year >= 2006
    changed.loc[future, "t"] += 5.0  # wildly different outcomes from 2006 on
    after = features_for(changed, 2006)
    pd.testing.assert_frame_equal(before.drop(columns=[]), after)


def test_last_season_is_previous_year():
    d = add_lags(frame())
    row = d[(d.State == "A") & (d.Crop_Year == 2005)].iloc[0]
    prev = d[(d.State == "A") & (d.Crop_Year == 2004)].iloc[0]
    assert row.last_t == prev.t
    assert row.gap == 1
