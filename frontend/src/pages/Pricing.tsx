import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { Spinner } from "../components/ui";

interface Plan { key: string; name: string; price: string; projects: number | null; users: number | null; dataset_mb: number | null; training_minutes: number | null; xai: boolean; api: boolean }

const lim = (v: number | null, unit = "") => (v === null ? "Unlimited" : `${v.toLocaleString()}${unit}`);

export function Pricing() {
  const { data, isLoading, error } = useQuery({ queryKey: ["plans"], queryFn: () => api<Plan[]>("/plans") });
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-bold">Pricing</h1>
      <p className="mt-2 text-slate-600">Plans and limits are a draft and will be confirmed before launch. Payment is handled securely by Paddle; we never ask for card details on this site.</p>
      {isLoading && <div className="mt-10 text-slate-500"><Spinner /></div>}
      {error && <p className="mt-10 text-red-700">Could not load plans.</p>}
      <div className="mt-10 grid gap-6 md:grid-cols-4">
        {data?.map((p) => (
          <div key={p.key} className={`flex flex-col rounded-2xl bg-white p-6 ring-1 ${p.key === "team" ? "ring-2 ring-brand-600" : "ring-slate-200"}`}>
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <p className="mt-2 text-2xl font-bold">{p.price}</p>
            <ul className="mt-6 flex-1 space-y-2 text-sm text-slate-700">
              <li>{lim(p.projects)} projects</li>
              <li>{lim(p.users)} users</li>
              <li>{lim(p.dataset_mb, " MB")} per dataset</li>
              <li>{lim(p.training_minutes)} training minutes / month</li>
              <li>Explainability {p.xai ? "included" : "not included"}</li>
              <li>Prediction API {p.api ? "included" : "not included"}</li>
            </ul>
            <Link to={p.key === "enterprise" ? "/" : "/signup"} className="mt-6 rounded-lg bg-brand-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-brand-800">
              {p.key === "trial" ? "Start trial" : p.key === "enterprise" ? "Talk to us" : "Choose plan"}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
