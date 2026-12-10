import type { ModelMetadata } from "../../lib/types";
import { FactorBars } from "../../components/FactorBars";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export function ThresholdTable({ md }: { md: ModelMetadata }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left text-xs text-slate-500">Out-of-fold results on {md.metrics.n_patients} simulated patients ({md.metrics.n_gdm} with GDM)</caption>
        <thead className="border-b border-slate-200 text-slate-500">
          <tr><th className="py-2 pr-4 font-medium">Threshold</th><th className="py-2 pr-4 font-medium">Sensitivity</th><th className="py-2 pr-4 font-medium">Specificity</th><th className="py-2 font-medium">Accuracy</th></tr>
        </thead>
        <tbody>
          {md.metrics.oof_thresholds.map((t) => (
            <tr key={t.threshold} className="border-b border-slate-100">
              <td className="py-2 pr-4 font-medium">{Math.round(t.threshold * 100)}%</td>
              <td className="py-2 pr-4 tabular-nums">{pct(t.sensitivity)}</td>
              <td className="py-2 pr-4 tabular-nums">{pct(t.specificity)}</td>
              <td className="py-2 tabular-nums">{pct(t.accuracy)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GlobalImportance({ md }: { md: ModelMetadata }) {
  return (
    <FactorBars
      title="Influence across all patients (model coefficients)"
      subtitle="Change in the score (log-odds) for a one-standard-deviation higher value of each input. Not causes."
      factors={md.metrics.global_importance.map((g) => ({ label: g.label, contribution: g.coefficient }))}
    />
  );
}

export function Limitations({ md }: { md: ModelMetadata }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
      <li>Trained on simulated data: {md.metrics.n_patients} patients after excluding pre-existing diabetes, only {md.metrics.n_gdm} with GDM. With so few positive cases, every figure is very uncertain.</li>
      <li>Predicting “no GDM” for everyone already gives {pct(md.metrics.baseline_accuracy_all_negative)} accuracy, so accuracy alone says little.</li>
      <li>The score is not a calibrated probability. Read it as a ranking on this dataset.</li>
      <li>Factors show what moved a score, in log-odds relative to an average training patient. They are not causes.</li>
      <li>Ethnicity is a model input; fairness across groups could not be tested reliably with this little data.</li>
      <li>Does not apply to patients with pre-existing diabetes. The input ranges are prototype values that a clinician must confirm.</li>
    </ul>
  );
}
