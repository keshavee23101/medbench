# ml-engine (Phase 3)

The notebook code refactored into a pure Python library with one stable, config-driven interface per lifecycle stage:
`load, profile, clean, debias, train, tune, explain, predict`. No hard-coded column names or paths; every stage takes
a config object and a data version, and preprocessing is saved as a versioned recipe that is re-applied at prediction time.

Starting point: `services/gdm-service/train.py`, which already reproduces the notebook's early-screening model
(median imputation -> scaling -> logistic regression, leak-free repeated stratified CV).
