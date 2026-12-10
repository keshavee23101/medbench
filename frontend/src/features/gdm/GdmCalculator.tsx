import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Card, Field, Input, Select, Spinner } from "../../components/ui";
import { Gauge, type Band } from "../../components/Gauge";
import { FactorBars } from "../../components/FactorBars";
import { ApiError } from "../../lib/api";
import type { InputSpec, ModelMetadata, Prediction } from "../../lib/types";

// Defaults from the UI guide. Values live only in this page's memory: nothing is saved or logged.
const DEFAULTS: Record<string, string> = {
  age_years: "30",
  ethnicity: "0",
  current_gestational_age_weeks: "14",
  pregnancies_number: "1",
  mean_systolic_bp: "120",
  mean_diastolic_bp: "75",
  central_armellini_fat_mm: "40",
  first_fasting_glucose_mgdl: "90",
  bmi_pregestational_kgm2: "25",
};

function fieldSchema(f: InputSpec) {
  return z.string().trim().superRefine((v, ctx) => {
    if (v === "") {
      if (f.required) ctx.addIssue({ code: "custom", message: `${f.label} is required` });
      return;
    }
    const n = Number(v);
    if (!Number.isFinite(n)) return ctx.addIssue({ code: "custom", message: "Enter a number" });
    if (f.type !== "number" && !Number.isInteger(n)) return ctx.addIssue({ code: "custom", message: "Enter a whole number" });
    if (n < f.min || n > f.max) ctx.addIssue({ code: "custom", message: `Enter a value from ${f.min} to ${f.max}` });
  });
}

type Values = Record<string, string>;

export function GdmCalculator({ metadata, predict }: { metadata: ModelMetadata; predict: (payload: Record<string, number | null>) => Promise<Prediction> }) {
  const fields = useMemo(() => metadata.inputs.filter((f) => f.in_model), [metadata]);
  const schema = useMemo(() => z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)]))), [fields]);
  const [preexisting, setPreexisting] = useState<"no" | "yes" | null>(null);

  const { register, handleSubmit, reset, watch, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULTS,
    mode: "onSubmit",
  });

  const mutation = useMutation({ mutationFn: predict });

  // Clear the old result as soon as any input changes.
  useEffect(() => {
    const sub = watch(() => {
      if (mutation.data || mutation.error) mutation.reset();
    });
    return () => sub.unsubscribe();
  }, [watch, mutation]);

  const onSubmit = (v: Values) => {
    const payload: Record<string, number | null> = { diabetes_mellitus_preexisting: 0 };
    for (const f of fields) payload[f.name] = v[f.name] === "" ? null : Number(v[f.name]);
    mutation.mutate(payload, {
      onError: (e) => {
        if (e instanceof ApiError) for (const [k, msg] of Object.entries(e.fieldErrors)) setError(k, { message: msg });
      },
    });
  };

  const onReset = () => {
    reset(DEFAULTS);
    mutation.reset();
  };

  const byGroup = (g: InputSpec["group"]) => fields.filter((f) => f.group === g);
  const labelOf = (name: string) => metadata.inputs.find((f) => f.name === name)?.label.toLowerCase() ?? name;

  const renderField = (f: InputSpec) => {
    const err = errors[f.name]?.message;
    const describedBy = err ? `${f.name}-error` : f.help ? `${f.name}-hint` : undefined;
    if (f.name === "ethnicity") {
      return (
        <Field key={f.name} id={f.name} label={f.label} error={err}>
          <Select id={f.name} invalid={!!err} aria-describedby={describedBy} {...register(f.name)}>
            <option value="0">White</option>
            <option value="1">Non-White</option>
          </Select>
        </Field>
      );
    }
    return (
      <Field key={f.name} id={f.name} label={f.label} unit={f.unit} error={err} hint={f.required ? null : "Optional: leave blank if unknown"}>
        <Input
          id={f.name}
          type="number"
          inputMode={f.type === "number" ? "decimal" : "numeric"}
          step={f.type === "number" ? "any" : 1}
          min={f.min}
          max={f.max}
          invalid={!!err}
          aria-describedby={describedBy}
          aria-required={f.required}
          {...register(f.name)}
        />
      </Field>
    );
  };

  const result = mutation.data;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Form (left on desktop, top on mobile) */}
      <Card>
        <fieldset className="mb-6">
          <legend className="text-sm font-semibold text-slate-900">Does the patient have pre-existing diabetes?</legend>
          <div className="mt-2 flex gap-3">
            {(["no", "yes"] as const).map((v) => (
              <label key={v} className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 ring-1 ring-slate-300 has-[:checked]:bg-brand-50 has-[:checked]:ring-brand-600">
                <input type="radio" name="preexisting" value={v} checked={preexisting === v} onChange={() => { setPreexisting(v); mutation.reset(); }} className="accent-brand-700" />
                <span className="text-sm">{v === "no" ? "No" : "Yes"}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {preexisting === "yes" && (
          <Alert tone="warn" title="This tool does not apply">
            The model was trained without patients who had diabetes before pregnancy, so it cannot estimate GDM risk for them.
          </Alert>
        )}

        {preexisting === "no" && (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
            <fieldset>
              <legend className="mb-3 text-base font-semibold">Patient information</legend>
              <div className="grid gap-4 sm:grid-cols-2">{byGroup("patient").map(renderField)}</div>
            </fieldset>
            <fieldset>
              <legend className="mb-3 text-base font-semibold">Clinical measurements</legend>
              <div className="grid gap-4 sm:grid-cols-2">{byGroup("clinical").map(renderField)}</div>
            </fieldset>
            <div className="flex gap-3">
              <Button type="submit" loading={mutation.isPending}>Calculate risk</Button>
              <Button type="button" variant="secondary" onClick={onReset}>Reset</Button>
            </div>
          </form>
        )}

        {preexisting === null && <p className="text-sm text-slate-500">Answer this question to open the form.</p>}
      </Card>

      {/* Result (right on desktop, below on mobile) */}
      <Card className="lg:sticky lg:top-6 lg:self-start">
        <h2 className="mb-4 text-base font-semibold">Result</h2>
        <div aria-live="polite">
          {mutation.isPending && (
            <div className="flex items-center gap-3 py-10 text-slate-600"><Spinner /> Calculating…</div>
          )}
          {mutation.error && (
            <Alert tone="error" title={mutation.error instanceof ApiError && mutation.error.status === 422 ? "Please check the form" : "Could not calculate"}>
              {mutation.error.message}
            </Alert>
          )}
          {!mutation.isPending && !mutation.error && !result && (
            <p className="py-10 text-center text-sm text-slate-500">Enter the screening values and select <strong>Calculate risk</strong>.</p>
          )}
          {result && !result.applicable && <Alert tone="warn" title="This tool does not apply">{result.reason}</Alert>}
          {result && result.applicable && result.risk_score !== null && result.band && (
            <div className="space-y-6">
              <Gauge score={result.risk_score} band={result.band as Band} flag={metadata.band_thresholds.flag} high={metadata.band_thresholds.high} />
              {result.imputed_fields.length > 0 && (
                <Alert tone="info">Estimated without {result.imputed_fields.map(labelOf).join(" and ")} (the training median was used).</Alert>
              )}
              {result.warnings.length > 0 && (
                <Alert tone="warn" title="Outside the training range">
                  <ul className="list-disc pl-4">{result.warnings.map((w) => <li key={w.feature}>{w.message}</li>)}</ul>
                </Alert>
              )}
              <FactorBars factors={result.top_factors} />
              <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium text-slate-800">
                Research demo trained on simulated data. Not for diagnosis or treatment.
              </p>
              <p className="text-xs text-slate-500">Model version {result.model_version}</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
