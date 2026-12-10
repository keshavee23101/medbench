"""Input definitions for the GDM early-screening model.

One place defines every input: its API name, the dataset column it comes from,
its label, unit, type, whether it is required, and the allowed range.
The ranges are prototype values meant to catch typing mistakes; a clinician must confirm them.
"""
from dataclasses import dataclass, asdict
from typing import Optional


@dataclass(frozen=True)
class Feature:
    name: str            # API field name
    column: str          # position-independent dataset column key (see train.py)
    label: str
    unit: Optional[str]
    type: str            # "integer" | "number" | "binary"
    required: bool
    min: float
    max: float
    group: str           # "patient" | "clinical"
    help: Optional[str] = None
    in_model: bool = True

    def as_dict(self) -> dict:
        return asdict(self)


FEATURES: list[Feature] = [
    Feature("age_years", "age", "Age", "years", "integer", True, 12, 60, "patient"),
    Feature("ethnicity", "ethnicity", "Ethnicity", None, "binary", True, 0, 1, "patient",
            help="0 = White, 1 = Non-White"),
    Feature("diabetes_mellitus_preexisting", "preexisting_dm", "Pre-existing diabetes", None, "binary",
            True, 0, 1, "patient",
            help="The model was trained without these patients. If 1, no score is calculated.",
            in_model=False),
    Feature("current_gestational_age_weeks", "current_ga_weeks", "Gestational age at screening", "weeks",
            "integer", True, 4, 20, "patient", help="Early screening window: 20 weeks or less"),
    Feature("pregnancies_number", "pregnancies", "Number of pregnancies", None, "integer", False, 1, 20,
            "patient", help="Optional. Filled with the training median if left blank."),
    Feature("mean_systolic_bp", "systolic_bp", "Mean systolic blood pressure", "mmHg", "number", True,
            60, 250, "clinical"),
    Feature("mean_diastolic_bp", "diastolic_bp", "Mean diastolic blood pressure", "mmHg", "number", True,
            30, 150, "clinical"),
    Feature("central_armellini_fat_mm", "visceral_fat_mm", "Central abdominal fat (Armellini)", "mm",
            "number", True, 5, 150, "clinical"),
    Feature("first_fasting_glucose_mgdl", "fasting_glucose", "First fasting glucose", "mg/dL", "number",
            False, 40, 300, "clinical", help="Optional. Filled with the training median if left blank."),
    Feature("bmi_pregestational_kgm2", "bmi", "Pre-pregnancy BMI", "kg/m²", "number", True, 12, 70,
            "clinical"),
]

BY_NAME = {f.name: f for f in FEATURES}
MODEL_FEATURES = [f.name for f in FEATURES if f.in_model]
OPTIONAL_FEATURES = [f.name for f in FEATURES if not f.required]

# Dataset column order in the "Patient Dataset" sheet (header row 3 of the workbook).
DATASET_COLUMNS = ["patient_id", "age", "ethnicity", "preexisting_dm", "diastolic_bp", "systolic_bp",
                   "visceral_fat_mm", "current_ga_weeks", "pregnancies", "fasting_glucose", "bmi",
                   "ga_at_birth", "delivery_type", "birthweight_g", "gdm"]

DISCLAIMER = ("Research demo trained on simulated data. Not for diagnosis or treatment. "
              "The score is not a calibrated probability.")
