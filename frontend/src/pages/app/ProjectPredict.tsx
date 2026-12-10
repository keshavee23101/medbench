import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import type { ModelMetadata, Prediction, Project } from "../../lib/types";
import { Alert, Spinner } from "../../components/ui";
import { GdmCalculator } from "../../features/gdm/GdmCalculator";

export function ProjectPredict() {
  const { id = "" } = useParams();
  const proj = useQuery({ queryKey: ["project", id], queryFn: () => api<Project>(`/projects/${id}`) });
  const uc = proj.data?.use_case;
  const md = useQuery({ queryKey: ["metadata", uc], queryFn: () => api<ModelMetadata>(`/usecases/${uc}/metadata`), enabled: !!uc });
  if (proj.isLoading || md.isLoading) return <Spinner />;
  if (proj.error) return <Alert tone="error">{proj.error.message}</Alert>;
  if (md.error) return <Alert tone="error" title="The model service is unavailable">{md.error.message}</Alert>;
  if (!uc || !md.data) return <Alert tone="info">This project has no deployed model yet.</Alert>;
  return (
    <div>
      <Link to={`/app/projects/${id}`} className="text-sm text-slate-500 hover:text-ink">← {proj.data?.name}</Link>
      <h1 className="mt-1 text-2xl font-bold">{md.data.title}</h1>
      <p className="mb-6 mt-1 text-slate-600">Decision support only. Research model trained on simulated data.</p>
      <GdmCalculator metadata={md.data} predict={(p) => api<Prediction>(`/projects/${id}/predict`, { method: "POST", json: p })} />
    </div>
  );
}
