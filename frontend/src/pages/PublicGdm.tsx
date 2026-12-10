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
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">GDM risk calculator</h1>
      <p className="mt-1 mb-6 text-slate-600">
        Estimated risk of gestational diabetes from early-screening values. Research demo trained on simulated data. <Link className="font-semibold text-brand-700" to="/about-model">About the model</Link>
      </p>
      {md.isLoading && <div className="py-10 text-slate-500"><Spinner /></div>}
      {md.error && <Alert tone="error" title="The calculator is unavailable">{md.error.message}</Alert>}
      {md.data && <GdmCalculator metadata={md.data} predict={(p) => api<Prediction>("/public/gdm/predict", { method: "POST", json: p })} />}
    </div>
  );
}
