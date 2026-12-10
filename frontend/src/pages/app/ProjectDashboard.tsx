import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { STAGES, type ModelMetadata, type Project, type StageStatus } from "../../lib/types";
import { Alert, Badge, Button, Card, Field, Input, Select, Spinner, cx } from "../../components/ui";
import { GlobalImportance, Limitations, ThresholdTable } from "../../features/gdm/ModelPerformance";
import { Stat } from "../AboutModel";

const STATUS: Record<StageStatus, { label: string; cls: string }> = {
  not_started: { label: "Not started", cls: "bg-slate-200 text-slate-700" },
  in_progress: { label: "In progress", cls: "bg-sky-200 text-sky-900" },
  done: { label: "Done", cls: "bg-emerald-600 text-white" },
  out_of_date: { label: "Out of date", cls: "bg-amber-300 text-amber-950" },
  failed: { label: "Failed", cls: "bg-red-600 text-white" },
};

function Lifecycle({ p }: { p: Project }) {
  const done = STAGES.filter((s) => p.lifecycle[s.key] === "done").length;
  return (
    <section aria-labelledby="lc">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="lc" className="text-sm font-semibold">Lifecycle</h2>
        <span className="text-sm text-slate-500">{done} of {STAGES.length} stages done</span>
      </div>
      <ol className="grid grid-cols-5 gap-1 md:grid-cols-10">
        {STAGES.map((s, i) => {
          const st = STATUS[p.lifecycle[s.key] ?? "not_started"];
          return (
            <li key={s.key} className={cx("rounded-md px-2 py-2 text-center text-xs font-medium", st.cls)} title={`${s.label}: ${st.label}`}>
              <div>{i + 1}. {s.label}</div>
              <div className="opacity-80">{st.label}</div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const goalSchema = z.object({
  objective: z.string().trim().min(3, "Describe the objective"),
  prediction_target: z.string().trim().min(1, "Name the prediction target"),
  ml_type: z.enum(["classification", "regression"]),
  primary_metric: z.string().min(1),
  target_value: z.coerce.number<string>(),
  constraints: z.string().optional(),
});

function GoalForm({ p, onDone }: { p: Project; onDone: () => void }) {
  const qc = useQueryClient();
  const g = p.goal;
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(goalSchema),
    defaultValues: { objective: g?.objective ?? "", prediction_target: g?.prediction_target ?? "", ml_type: g?.ml_type ?? p.ml_type, primary_metric: g?.primary_metric ?? "recall", target_value: String(g?.target_value ?? 0.85), constraints: g?.constraints ?? "" },
  });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof goalSchema>) => api<Project>(`/projects/${p.id}/goal`, { method: "PUT", json: v }),
    onSuccess: (np) => { qc.setQueryData(["project", p.id], np); onDone(); },
  });
  return (
    <form onSubmit={handleSubmit((v) => m.mutate(v))} noValidate className="grid gap-4 md:grid-cols-2">
      {m.error && <div className="md:col-span-2"><Alert tone="error">{m.error.message}</Alert></div>}
      <div className="md:col-span-2"><Field id="objective" label="Objective" error={errors.objective?.message}><Input id="objective" invalid={!!errors.objective} {...register("objective")} /></Field></div>
      <Field id="prediction_target" label="Prediction target" error={errors.prediction_target?.message}><Input id="prediction_target" {...register("prediction_target")} /></Field>
      <Field id="ml_type" label="ML type"><Select id="ml_type" {...register("ml_type")}><option value="classification">Classification</option><option value="regression">Regression</option></Select></Field>
      <Field id="primary_metric" label="Primary metric"><Select id="primary_metric" {...register("primary_metric")}>{["recall", "precision", "f1", "auc", "accuracy", "rmse", "mae", "r2"].map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <Field id="target_value" label="Target value" error={errors.target_value?.message}><Input id="target_value" type="number" step="any" {...register("target_value")} /></Field>
      <div className="md:col-span-2"><Field id="constraints" label="Secondary constraints" hint="For example: fairness gap at most 5%"><Input id="constraints" {...register("constraints")} /></Field></div>
      <div className="flex gap-2 md:col-span-2"><Button type="submit" loading={m.isPending}>Save goal (new version)</Button><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}

export function ProjectDashboard() {
  const { id = "" } = useParams();
  const { me } = useAuth();
  const canBuild = me?.role === "owner" || me?.role === "lead";
  const [editGoal, setEditGoal] = useState(false);
  const [view, setView] = useState<"classification" | "regression">("classification");
  const proj = useQuery({ queryKey: ["project", id], queryFn: () => api<Project>(`/projects/${id}`) });
  const p = proj.data;
  const md = useQuery({ queryKey: ["metadata", p?.use_case], queryFn: () => api<ModelMetadata>(`/usecases/${p!.use_case}/metadata`), enabled: !!p?.use_case });

  if (proj.isLoading) return <Spinner />;
  if (proj.error || !p) return <Alert tone="error" title="Could not open project">{proj.error?.message}</Alert>;

  const g = p.goal;
  const achieved = md.data && g ? (g.primary_metric === "recall" ? md.data.metrics.oof_thresholds[0]?.sensitivity : md.data.metrics.cv[g.primary_metric]?.mean) : undefined;
  const met = achieved !== undefined && g ? achieved >= g.target_value : undefined;
  const trained = p.lifecycle.train === "done";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/app" className="text-sm text-slate-500 hover:text-ink">← Projects</Link>
          <h1 className="mt-1 text-2xl font-bold">{p.name}</h1>
          <p className="mt-1 max-w-3xl text-slate-600">{p.description}</p>
        </div>
        {p.use_case && p.lifecycle.predict === "done" && (
          <Link to={`/app/projects/${p.id}/predict`} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">Make a prediction</Link>
        )}
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-slate-500">Goal {g && <span className="font-normal">(version {g.version})</span>}</h2>
            {g ? <p className="mt-1 text-lg font-medium">{g.objective}</p> : <p className="mt-1 text-slate-600">No goal yet. A goal is required before training.</p>}
            {g?.constraints && <p className="mt-1 text-sm text-slate-500">Constraint: {g.constraints}</p>}
          </div>
          {g && (
            <div className="flex gap-3">
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center ring-1 ring-slate-200"><div className="text-xs text-slate-500">Target {g.primary_metric}</div><div className="text-xl font-semibold tabular-nums">≥ {g.target_value}</div></div>
              <div className="rounded-xl bg-slate-50 px-4 py-2 text-center ring-1 ring-slate-200">
                <div className="text-xs text-slate-500">Achieved{g.primary_metric === "recall" ? " (sensitivity at 30%)" : ""}</div>
                <div className="text-xl font-semibold tabular-nums">{achieved !== undefined ? achieved.toFixed(3) : "—"}</div>
                {met !== undefined && <Badge tone={met ? "green" : "amber"}>{met ? "✓ Goal met" : "▲ Below target"}</Badge>}
              </div>
            </div>
          )}
        </div>
        {canBuild && !editGoal && <Button variant="secondary" className="mt-4" onClick={() => setEditGoal(true)}>{g ? "Change goal" : "Set goal"}</Button>}
        {editGoal && <div className="mt-6 border-t border-slate-200 pt-6"><GoalForm p={p} onDone={() => setEditGoal(false)} /></div>}
      </Card>

      <Card><Lifecycle p={p} /></Card>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Results</h2>
          <div role="tablist" aria-label="ML type" className="inline-flex rounded-lg bg-slate-100 p-1">
            {(["classification", "regression"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={view === t} onClick={() => setView(t)} className={cx("rounded-md px-3 py-1.5 text-sm font-medium capitalize", view === t ? "bg-white shadow-sm" : "text-slate-600")}>{t}</button>
            ))}
          </div>
        </div>
        {view !== p.ml_type ? (
          <p className="text-sm text-slate-600">This project is a {p.ml_type} project. No {view} models have been trained.</p>
        ) : !trained ? (
          <p className="text-sm text-slate-600">No results yet. Next step: <strong>{STAGES.find((s) => p.lifecycle[s.key] !== "done")?.label}</strong>. Lifecycle stages run as background jobs in the next build phase.</p>
        ) : md.isLoading ? (
          <Spinner />
        ) : md.error ? (
          <Alert tone="error" title="The model service is unavailable">{md.error.message}</Alert>
        ) : md.data ? (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-4">
              <Stat label="CV AUC" value={`${md.data.metrics.cv.auc.mean.toFixed(3)} ± ${md.data.metrics.cv.auc.sd.toFixed(3)}`} />
              <Stat label="CV recall @ 0.5" value={`${md.data.metrics.cv.recall.mean.toFixed(3)} ± ${md.data.metrics.cv.recall.sd.toFixed(3)}`} />
              <Stat label="CV precision @ 0.5" value={`${md.data.metrics.cv.precision.mean.toFixed(3)} ± ${md.data.metrics.cv.precision.sd.toFixed(3)}`} />
              <Stat label="Model" value={`v${md.data.model_version}`} />
            </div>
            <div className="grid gap-8 lg:grid-cols-2">
              <div><h3 className="mb-3 text-sm font-semibold">Threshold trade-off</h3><ThresholdTable md={md.data} /></div>
              <GlobalImportance md={md.data} />
            </div>
            <div><h3 className="mb-3 text-sm font-semibold">Limitations</h3><Limitations md={md.data} /></div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
