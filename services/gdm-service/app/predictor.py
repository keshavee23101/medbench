"""Loads the saved model bundle and turns one patient into a scored, explained response."""
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from .features import BY_NAME, DISCLAIMER, MODEL_FEATURES, OPTIONAL_FEATURES

MODEL_PATH = Path(os.getenv("GDM_MODEL_PATH", Path(__file__).resolve().parent.parent / "model" / "gdm_model.joblib"))

THRESHOLD = 0.5        # flagged at or above this score
FLAG_BAND = 0.3        # amber band starts here (UI guide: low < 0.3 <= flag < 0.5 <= high)
TOP_K = 5


class Predictor:
    def __init__(self, path: Path = MODEL_PATH):
        if not path.exists():
            raise FileNotFoundError(f"Model file not found at {path}. Run `python train.py` first.")
        bundle = joblib.load(path)
        self.model = bundle["model"]
        self.features: list[str] = bundle["features"]
        assert self.features == MODEL_FEATURES, "Model features do not match app/features.py; retrain."
        self.version: str = bundle["model_version"]
        self.medians: dict[str, float] = bundle["medians"]
        self.train_ranges: dict[str, list[float]] = bundle["train_ranges"]
        self.metrics: dict[str, Any] = bundle["metrics"]

    @staticmethod
    def band(score: float) -> str:
        return "high" if score >= THRESHOLD else "flag" if score >= FLAG_BAND else "low"

    def predict(self, patient: dict[str, Any]) -> dict[str, Any]:
        imputed = [f for f in OPTIONAL_FEATURES if patient.get(f) is None]
        warnings = []
        for f in self.features:
            v = patient.get(f)
            lo, hi = self.train_ranges[f]
            if v is not None and not (lo <= v <= hi):
                warnings.append({"feature": f, "message":
                                 f"{BY_NAME[f].label} = {v:g} is outside the range seen in training ({lo:g} to {hi:g})."})

        x = pd.DataFrame([{f: patient.get(f) for f in self.features}], columns=self.features).astype(float)
        score = float(self.model.predict_proba(x)[0, 1])
        z = self.model[:-1].transform(x)[0]                    # imputed + standardised
        contrib = self.model[-1].coef_[0] * z                  # log-odds vs an average training patient
        order = np.argsort(-np.abs(contrib))[:TOP_K]
        top = [{"feature": self.features[i], "label": BY_NAME[self.features[i]].label,
                "effect": "increases_risk" if contrib[i] > 0 else "decreases_risk",
                "contribution": round(float(contrib[i]), 3)} for i in order]
        return {
            "use_case": "gdm",
            "model_version": self.version,
            "applicable": True,
            "risk_score": round(score, 3),
            "threshold": THRESHOLD,
            "band_thresholds": {"flag": FLAG_BAND, "high": THRESHOLD},
            "band": self.band(score),
            "flagged": score >= THRESHOLD,
            "top_factors": top,
            "imputed_fields": imputed,
            "warnings": warnings,
            "disclaimer": DISCLAIMER,
        }

    def not_applicable(self) -> dict[str, Any]:
        return {"use_case": "gdm", "model_version": self.version, "applicable": False,
                "reason": "This tool does not apply to patients with pre-existing diabetes. "
                          "The model was trained without these patients.",
                "risk_score": None, "band": None, "flagged": None, "top_factors": [],
                "imputed_fields": [], "warnings": [], "disclaimer": DISCLAIMER}
