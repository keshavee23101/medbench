import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Spinner, cx } from "../../components/ui";
import { BandLegend, Gauge, type Band } from "../../components/Gauge";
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
const EXAMPLE_HIGHER: Record<string, string> = {
  age_years: "40",
  ethnicity: "0",
  current_gestational_age_weeks: "17",
  pregnancies_number: "1",
  mean_systolic_bp: "134.1",
  mean_diastolic_bp: "82.9",
  central_armellini_fat_mm: "40.9",
  first_fasting_glucose_mgdl: "84.2",
  bmi_pregestational_kgm2: "29.75",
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

function SectionTitle({ n, title, sub }: { n: number; title: string; sub: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-700 text-sm font-semibold text-white" aria-hidden="true">{n}</span>
      <div>
        <h3 className="font-semibold leading-7">{title}</h3>
        <p className="text-sm text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

export function GdmCalculator({ metadata, predict }: { metadata: ModelMetadata; predict: (payload: Record<string, number | null>) => Promise<Prediction> }) {
  const fields = useMemo(() => metadata.inputs.filter((f) => f.in_model), [metadata]);
  const schema = useMemo(() => z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)]))), [fields]);
  const [preexisting, setPreexisting] = useState<"no" | "yes">("no");
  const [stale, setStale] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const { register, handleSubmit, reset, watch, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULTS,
  });

  const mutation = useMutation({ mutationFn: predict });

  // Grey out the old result as soon as any input changes.
  useEffect(() => {
    const sub = watch(() => setStale(true));
    return () => sub.unsubscribe();
  }, [watch]);

  const onSubmit = (v: Values) => {
    const payload: Record<string, number | null> = { diabetes_mellitus_preexisting: 0 };
    for (const f of fields) payload[f.name] = v[f.name] === "" ? null : Number(v[f.name]);
    mutation.mutate(payload, {
      onSuccess: () => {
        setStale(false);
        if (window.innerWidth < 1024) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      },
      onError: (e) => {
        if (e instanceof ApiError) for (const [k, msg] of Object.entries(e.fieldErrors)) setError(k, { message: msg });
      },
    });
  };

  const fill = (vals: Record<string, string>) => {
    reset(vals);
    mutation.reset();
    setStale(false);
  };

  const byGroup = (g: InputSpec["group"]) => fields.filter((f) => f.group === g);
  const labelOf = (name: string) => metadata.inputs.find((f) => f.name === name)?.label.toLowerCase() ?? name;
  const blocked = preexisting === "yes";

  const renderField = (f: InputSpec) => {
    const err = errors[f.name]?.message;
    const hintId = `${f.name}-hint`;
    const errId = `${f.name}-error`;
    const inputCls = cx(
      "block w-full rounded-lg border bg-white py-2.5 pl-3 text-sm text-ink shadow-xs transition placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50",
      err ? "border-red-500" : "border-slate-300",
      f.unit ? "pr-16" : "pr-3",
    );
    return (
      <div key={f.name}>
        <label htmlFor={f.name} className="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-medium text-slate-800">
          <span>{f.label}</span>
          {!f.required && <span className="text-xs font-normal text-slate-500">Optional</span>}
        </label>
        <div className="relative">
          {f.name === "ethnicity" ? (
            <select id={f.name} className={inputCls} aria-invalid={!!err || undefined} {...register(f.name)}>
              <option value="0">White</option>
              <option value="1">Non-White</option>
            </select>
          ) : (
            <input
              id={f.name}
              type="number"
              inputMode={f.type === "number" ? "decimal" : "numeric"}
              step={f.type === "number" ? "any" : 1}
              min={f.min}
              max={f.max}
              placeholder={f.required ? "" : "Unknown"}
              className={inputCls}
              aria-invalid={!!err || undefined}
              aria-describedby={err ? errId : hintId}
              {...register(f.name)}
            />
          )}
          {f.unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-500">{f.unit}</span>}
        </div>
        {err ? (
          <p id={errId} role="alert" className="mt-1 text-xs font-medium text-red-700">{err}</p>
        ) : f.name !== "ethnicity" ? (
          <p id={hintId} className="mt-1 text-xs text-slate-400">{f.required ? `${f.min} to ${f.max}` : "Leave blank if unknown"}</p>
        ) : null}
      </div>
    );
  };

  const result = mutation.data;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      {/* ---------- Form ---------- */}
      <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <div className="border-b border-slate-100 p-6">
          <fieldset>
            <legend className="font-semibold">Before you start: does the patient have diabetes diagnosed before this pregnancy?</legend>
            <div role="radiogroup" className="mt-3 inline-flex rounded-xl bg-slate-100 p-1">
              {(["no", "yes"] as const).map((v) => (
                <label key={v} className={cx("cursor-pointer rounded-lg px-5 py-2 text-sm font-semibold transition", preexisting === v ? "bg-white text-ink shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-ink")}>
                  <input type="radio" name="preexisting" value={v} checked={preexisting === v} onChange={() => setPreexisting(v)} className="sr-only" />
                  {v === "no" ? "No" : "Yes"}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">GDM is diabetes first found in pregnancy, so the model was trained only on patients without earlier diabetes.</p>
          </fieldset>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <fieldset disabled={blocked} className={cx("space-y-8 p-6 transition", blocked && "pointer-events-none opacity-40")} aria-hidden={blocked || undefined}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Try an example:</span>
              <button type="button" onClick={() => fill(DEFAULTS)} className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">Lower-risk patient</button>
              <button type="button" onClick={() => fill(EXAMPLE_HIGHER)} className="rounded-full bg-red-50 px-3 py-1 font-medium text-red-800 ring-1 ring-red-200 hover:bg-red-100">Higher-risk patient</button>
            </div>
            <section>
              <SectionTitle n={1} title="Patient information" sub="Age, background and pregnancy details" />
              <div className="grid gap-5 sm:grid-cols-2">{byGroup("patient").map(renderField)}</div>
            </section>
            <section>
              <SectionTitle n={2} title="Clinical measurements" sub="From the early-pregnancy screening visit" />
              <div className="grid gap-5 sm:grid-cols-2">{byGroup("clinical").map(renderField)}</div>
            </section>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-6 py-4">
            <Button type="submit" className="px-6 py-2.5" loading={mutation.isPending} disabled={blocked}>Calculate risk</Button>
            <Button type="button" variant="secondary" className="py-2.5" onClick={() => fill(DEFAULTS)} disabled={blocked}>Reset</Button>
            <span className="ml-auto text-xs text-slate-500">Values are not saved or logged.</span>
          </div>
        </form>
      </div>

      {/* ---------- Result ---------- */}
      <div ref={resultRef} className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 className="font-semibold">Result</h2>
            {!blocked && result?.model_version && <span className="text-xs text-slate-400">Model v{result.model_version}</span>}
          </div>
          <div className="space-y-6 p-6" aria-live="polite">
            {blocked ? (
              <div className="py-4 text-center">
                <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-2xl text-amber-900" aria-hidden="true">!</div>
                <h3 className="mt-4 text-lg font-semibold">This tool does not apply</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600">
                  The model was trained without patients who had diabetes before pregnancy, so it cannot give a GDM risk score for them. Manage these patients with your usual diabetes-in-pregnancy care.
                </p>
                <Button variant="secondary" className="mt-5" onClick={() => setPreexisting("no")}>Change answer to “No”</Button>
              </div>
            ) : mutation.isPending ? (
              <div className="flex flex-col items-center gap-3 py-16 text-slate-600"><Spinner className="h-8 w-8" /> Calculating…</div>
            ) : mutation.error ? (
              <Alert tone="error" title={mutation.error instanceof ApiError && mutation.error.status === 422 ? "Please check the form" : "Could not calculate"}>
                {mutation.error.message}
              </Alert>
            ) : result && !result.applicable ? (
              <Alert tone="warn" title="This tool does not apply">{result.reason}</Alert>
            ) : result && result.risk_score !== null && result.band ? (
              <div className="relative space-y-6">
                {stale && (
                  <div className="sticky top-0 z-10 rounded-lg bg-slate-800 px-4 py-2 text-center text-sm font-medium text-white">
                    Inputs changed. Select <strong>Calculate risk</strong> to update.
                  </div>
                )}
                <div className={cx("space-y-6 transition", stale && "opacity-30 grayscale")}>
                  <Gauge score={result.risk_score} band={result.band as Band} flag={metadata.band_thresholds.flag} high={metadata.band_thresholds.high} />
                  <BandLegend current={result.band as Band} flag={metadata.band_thresholds.flag} high={metadata.band_thresholds.high} />
                  {result.imputed_fields.length > 0 && (
                    <Alert tone="info">Estimated without {result.imputed_fields.map(labelOf).join(" and ")} (the training median was used).</Alert>
                  )}
                  {result.warnings.length > 0 && (
                    <Alert tone="warn" title="Outside the training range">
                      <ul className="list-disc pl-4">{result.warnings.map((w) => <li key={w.feature}>{w.message}</li>)}</ul>
                    </Alert>
                  )}
                  <div className="border-t border-slate-100 pt-6"><FactorBars factors={result.top_factors} /></div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <Gauge score={null} band={null} />
                <p className="text-center text-sm text-slate-500">Check the values and select <strong className="text-slate-700">Calculate risk</strong> to see the score and what drives it.</p>
                <div className="border-t border-slate-100 pt-5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">How to read the score</p>
                  <BandLegend flag={metadata.band_thresholds.flag} high={metadata.band_thresholds.high} />
                </div>
              </div>
            )}
            {(
              <p className="flex gap-2 rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium text-slate-800">
                <span aria-hidden="true">ⓘ</span> Research demo trained on simulated data. Not for diagnosis or treatment.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
