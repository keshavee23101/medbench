export type Role = "owner" | "lead" | "clinician";

export interface Me {
  id: string;
  name: string;
  email: string;
  is_platform_admin: boolean;
  role: Role | null;
  organisation: { id: string; name: string; plan: string; status: "active" | "grace" | "read_only" } | null;
}

export interface Goal {
  version: number;
  objective: string;
  prediction_target: string;
  ml_type: "classification" | "regression";
  primary_metric: string;
  target_value: number;
  constraints?: string | null;
  deadline?: string | null;
  created_at: string;
}

export type StageStatus = "not_started" | "in_progress" | "done" | "out_of_date" | "failed";

export interface Project {
  id: string;
  name: string;
  description: string;
  ml_type: "classification" | "regression";
  template: string | null;
  use_case: string | null;
  status: "active" | "archived";
  lifecycle: Record<string, StageStatus>;
  headline_metric: { name: string; value: number; note?: string } | null;
  owner_name: string;
  goal: Goal | null;
  created_at: string;
  updated_at: string;
}

export interface InputSpec {
  name: string;
  label: string;
  unit: string | null;
  type: "integer" | "number" | "binary";
  required: boolean;
  min: number;
  max: number;
  group: "patient" | "clinical";
  help: string | null;
  in_model: boolean;
}

export interface ModelMetadata {
  use_case: string;
  title: string;
  model_version: string;
  model_type: string;
  inputs: InputSpec[];
  threshold: number;
  band_thresholds: { flag: number; high: number };
  disclaimer: string;
  metrics: {
    n_patients: number;
    n_gdm: number;
    baseline_accuracy_all_negative: number;
    cv: Record<string, { mean: number; sd: number }>;
    cv_scheme: string;
    oof_auc: number;
    oof_thresholds: { threshold: number; sensitivity: number; specificity: number; accuracy: number }[];
    global_importance: { feature: string; label: string; coefficient: number }[];
  };
}

export interface Factor {
  feature: string;
  label: string;
  effect: "increases_risk" | "decreases_risk";
  contribution: number;
}

export interface Prediction {
  use_case: string;
  model_version: string;
  applicable: boolean;
  reason?: string;
  risk_score: number | null;
  threshold?: number;
  band: "low" | "flag" | "high" | null;
  flagged: boolean | null;
  top_factors: Factor[];
  imputed_fields: string[];
  warnings: { feature: string; message: string }[];
  disclaimer: string;
}

export const STAGES: { key: string; label: string }[] = [
  { key: "goal", label: "Goal" },
  { key: "load", label: "Load" },
  { key: "profile", label: "Profile" },
  { key: "clean", label: "Clean" },
  { key: "bias", label: "Bias" },
  { key: "train", label: "Train" },
  { key: "evaluate", label: "Evaluate" },
  { key: "finetune", label: "Fine-tune" },
  { key: "explain", label: "Explain" },
  { key: "predict", label: "Predict" },
];
