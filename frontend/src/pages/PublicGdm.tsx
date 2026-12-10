import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { ModelMetadata, Prediction } from "../lib/types";
import { GdmCalculator } from "../features/gdm/GdmCalculator";
import { Alert, Spinner } from "../components/ui";

export function useGdmMetadata(path: string) {
  return useQuery({ queryKey: ["metadata", path], queryFn: () => api<ModelMetadata>(path), staleTime: 5 * 60_000 });
}

export function PublicGdm() {
  const md = useGdmMetadata("/public/gdm/metadata");
  return (
    <>
      <section className="border-b border-slate-200 bg-gradient-to-b from-brand-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">▲ Research demo · simulated data</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight md:text-4xl">Gestational diabetes risk calculator</h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Enter early-pregnancy screening values to see an estimated GDM risk score and the factors behind it. The first MedBench project template.
          </p>
          {md.data && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">Logistic regression</span>
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">{md.data.metrics.n_patients} simulated patients</span>
              <span className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">CV AUC {md.data.metrics.cv.auc.mean.toFixed(3)}</span>
              <Link to="/about-model" className="rounded-full bg-white px-3 py-1 font-semibold text-brand-700 ring-1 ring-slate-200 hover:ring-brand-600">About the model →</Link>
            </div>
          )}
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-8">
        {md.isLoading && <div className="flex items-center gap-3 py-16 text-slate-500"><Spinner /> Loading the calculator…</div>}
        {md.error && (
          <Alert tone="error" title="The calculator is unavailable">
            {md.error.message} If you are running MedBench locally, check that the GDM model service (port 8000) and the API (port 8080) are both running.
          </Alert>
        )}
        {md.data && <GdmCalculator metadata={md.data} predict={(p) => api<Prediction>("/public/gdm/predict", { method: "POST", json: p })} />}
      </div>
    </>
  );
}
