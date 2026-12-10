"""Project templates. GDM is the first one: a finished classification project backed by the GDM model service."""
TEMPLATES = {
    "gdm": {
        "use_case": "gdm",
        "ml_type": "classification",
        "description": "Early-screening risk of gestational diabetes from first-trimester measurements "
                       "(simulated MedCord dataset, 94 patients after excluding pre-existing diabetes).",
        "lifecycle": {"goal": "done", "load": "done", "profile": "done", "clean": "done", "bias": "done",
                      "train": "done", "evaluate": "done", "finetune": "done", "explain": "done", "predict": "done"},
        "headline_metric": {"name": "Sensitivity at 30% band", "value": 0.917,
                            "note": "Out-of-fold, 12 GDM cases; very uncertain"},
        "goal": {
            "objective": "Flag pregnancies at higher risk of GDM early enough to prioritise glucose testing.",
            "prediction_target": "GDM label (0 = no, 1 = yes)",
            "ml_type": "classification",
            "primary_metric": "recall",
            "target_value": 0.85,
            "constraints": "Fairness gap across ethnicity to be checked once real data is available.",
        },
    },
}
