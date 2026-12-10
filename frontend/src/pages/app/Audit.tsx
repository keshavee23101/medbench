import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Card, PageHeader, Select, Spinner } from "../../components/ui";

interface Entry { id: string; action: string; user_name: string | null; project_id: string | null; created_at: string }
const ACTIONS = ["", "login", "signup", "project.create", "project.goal", "project.clone", "project.archive", "project.delete", "model.predict", "team.invite", "team.remove"];

export function Audit() {
  const { me } = useAuth();
  const [action, setAction] = useState("");
  const q = useQuery({ queryKey: ["audit", action], queryFn: () => api<Entry[]>(`/audit${action ? `?action=${action}` : ""}`), enabled: me?.role === "owner" });
  if (me?.role !== "owner") return <Navigate to="/app" replace />;
  return (
    <>
      <PageHeader title="Audit log" subtitle="Key actions in your organisation. Patient values are never recorded." />
      <div className="mb-4 w-56">
        <label htmlFor="action" className="sr-only">Filter by action</label>
        <Select id="action" value={action} onChange={(e) => setAction(e.target.value)}>{ACTIONS.map((a) => <option key={a} value={a}>{a || "All actions"}</option>)}</Select>
      </div>
      {q.isLoading && <Spinner />}
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500"><tr><th className="px-6 py-3 font-medium">When</th><th className="px-6 py-3 font-medium">Who</th><th className="px-6 py-3 font-medium">Action</th><th className="px-6 py-3 font-medium">Project</th></tr></thead>
          <tbody>
            {q.data?.map((e) => (
              <tr key={e.id} className="border-b border-slate-100">
                <td className="px-6 py-3 tabular-nums">{new Date(e.created_at).toLocaleString()}</td>
                <td className="px-6 py-3">{e.user_name ?? "—"}</td>
                <td className="px-6 py-3 font-mono text-xs">{e.action}</td>
                <td className="px-6 py-3 font-mono text-xs">{e.project_id?.slice(0, 8) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
