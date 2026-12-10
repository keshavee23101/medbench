"""Train the GDM early-screening model and save it to model/gdm_model.joblib.

Follows medcord-medbench.ipynb: exclude pre-existing diabetes, early-screening features only,
median imputation -> standard scaling -> logistic regression, leak-free repeated stratified CV.
Usage: python train.py [--data data/MedBench_GDM_Dataset_MedCord.xlsx] [--out model/gdm_model.joblib]
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, roc_auc_score
from sklearn.model_selection import RepeatedStratifiedKFold, StratifiedKFold, cross_val_predict, cross_validate
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from app.features import BY_NAME, DATASET_COLUMNS, MODEL_FEATURES

MODEL_VERSION = "1.1.0"
SEED = 42
HERE = Path(__file__).resolve().parent


def load_dataset(path: Path) -> pd.DataFrame:
    raw = pd.read_excel(path, sheet_name="Patient Dataset", header=2)
    df = raw.copy()
    df.columns = DATASET_COLUMNS
    df = df[df["patient_id"].astype(str).str.startswith("MC")].copy()
    df = df.replace("MISSING", np.nan)
    for c in DATASET_COLUMNS[1:]:
        df[c] = pd.to_numeric(df[c])
    df["gdm"] = df["gdm"].astype(int)
    df = df[df["preexisting_dm"] == 0].reset_index(drop=True)
    # rename dataset columns to API names
    return df.rename(columns={BY_NAME[n].column: n for n in BY_NAME})


def make_pipe() -> Pipeline:
    return Pipeline([
        ("imp", SimpleImputer(strategy="median")),
        ("sc", StandardScaler()),
        ("clf", LogisticRegression(max_iter=3000, random_state=SEED)),
    ])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(HERE / "data" / "MedBench_GDM_Dataset_MedCord.xlsx"))
    ap.add_argument("--out", default=str(HERE / "model" / "gdm_model.joblib"))
    args = ap.parse_args()

    df = load_dataset(Path(args.data))
    X, y = df[MODEL_FEATURES], df["gdm"].values
    print(f"Patients: {len(df)} (pre-existing diabetes excluded), GDM cases: {int(y.sum())}")

    cv = RepeatedStratifiedKFold(n_splits=5, n_repeats=10, random_state=SEED)
    r = cross_validate(make_pipe(), X, y, cv=cv, n_jobs=-1,
                       scoring={"auc": "roc_auc", "accuracy": "accuracy", "recall": "recall",
                                "precision": "precision", "f1": "f1"})
    cv_metrics = {k: {"mean": round(float(r[f"test_{k}"].mean()), 3), "sd": round(float(r[f"test_{k}"].std()), 3)}
                  for k in ("auc", "accuracy", "recall", "precision", "f1")}

    proba = cross_val_predict(make_pipe(), X, y, cv=StratifiedKFold(5, shuffle=True, random_state=SEED),
                              method="predict_proba")[:, 1]
    thresholds = []
    for t in (0.3, 0.5):
        tn, fp, fn, tp = confusion_matrix(y, (proba >= t).astype(int)).ravel()
        thresholds.append({"threshold": t, "sensitivity": round(tp / (tp + fn), 3),
                           "specificity": round(tn / (tn + fp), 3), "accuracy": round((tp + tn) / len(y), 3)})

    model = make_pipe().fit(X, y)
    train_ranges = {c: [float(X[c].min()), float(X[c].max())] for c in MODEL_FEATURES}
    coefs = model[-1].coef_[0]
    global_importance = sorted(({"feature": f, "label": BY_NAME[f].label, "coefficient": round(float(c), 3)}
                                for f, c in zip(MODEL_FEATURES, coefs)), key=lambda d: -abs(d["coefficient"]))
    metrics = {
        "n_patients": int(len(df)), "n_gdm": int(y.sum()),
        "baseline_accuracy_all_negative": round(1 - y.mean(), 3),
        "cv": cv_metrics, "cv_scheme": "5-fold stratified CV repeated 10 times",
        "oof_auc": round(float(roc_auc_score(y, proba)), 3),
        "oof_thresholds": thresholds,
        "global_importance": global_importance,
    }
    bundle = {"model": model, "features": MODEL_FEATURES, "model_version": MODEL_VERSION,
              "medians": {c: float(X[c].median()) for c in MODEL_FEATURES},
              "train_ranges": train_ranges, "metrics": metrics,
              "trained_at": datetime.now(timezone.utc).isoformat(),
              "sklearn_version": sklearn.__version__}
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, args.out)
    print(json.dumps(metrics, indent=2))
    print("Saved", args.out)


if __name__ == "__main__":
    main()
