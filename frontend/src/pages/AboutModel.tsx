import { Alert, Card, Spinner } from "../components/ui";
import { GlobalImportance, Limitations, ThresholdTable } from "../features/gdm/ModelPerformance";
import { useGdmMetadata } from "./PublicGdm";

export function AboutModel() {
  const { data: md, isLoading, error } = useGdmMetadata("/public/gdm/metadata");
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold">About the GDM model</h1>
      <p className="mt-1 mb-8 text-slate-600">Early-screening logistic regression built in the MedCord notebook and served by the GDM risk service.</p>
      {isLoading && <Spinner />}
      {error && <Alert tone="error" title="Model details are unavailable">{error.message}</Alert>}
      {md && (
        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-lg font-semibold">Performance</h2>
            <div className="mb-6 grid gap-4 sm:grid-cols-3">
              <Stat label="Cross-validated AUC" value={`${md.metrics.cv.auc.mean.toFixed(3)} ± ${md.metrics.cv.auc.sd.toFixed(3)}`} />
              <Stat label="Patients (GDM)" value={`${md.metrics.n_patients} (${md.metrics.n_gdm})`} />
              <Stat label="Model version" value={md.model_version} />
            </div>
            <ThresholdTable md={md} />
            <p className="mt-3 text-xs text-slate-500">{md.metrics.cv_scheme}. Model: {md.model_type}.</p>
          </Card>
          <Card><GlobalImportance md={md} /></Card>
          <Card>
            <h2 className="mb-3 text-lg font-semibold">Limitations</h2>
            <Limitations md={md} />
          </Card>
          <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium">Research demo trained on simulated data. Not for diagnosis or treatment.</p>
        </div>
      )}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
