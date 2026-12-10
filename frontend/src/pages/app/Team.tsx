import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Spinner } from "../../components/ui";

interface Member { user_id: string; name: string; email: string; role: string }

export function Team() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", role: "clinician" });
  const [temp, setTemp] = useState<string | null>(null);
  const team = useQuery({ queryKey: ["team"], queryFn: () => api<Member[]>("/team"), enabled: me?.role === "owner" });
  const invite = useMutation({
    mutationFn: () => api<{ temporary_password: string | null }>("/team", { method: "POST", json: form }),
    onSuccess: (r) => { setTemp(r.temporary_password); setForm({ name: "", email: "", role: "clinician" }); void qc.invalidateQueries({ queryKey: ["team"] }); },
  });
  const remove = useMutation({ mutationFn: (id: string) => api(`/team/${id}`, { method: "DELETE" }), onSuccess: () => qc.invalidateQueries({ queryKey: ["team"] }) });
  if (me?.role !== "owner") return <Navigate to="/app" replace />;
  return (
    <>
      <PageHeader title="Team" subtitle="Invite people and set their role. Seat limits follow your plan." />
      <Card className="mb-6">
        <form className="grid gap-4 md:grid-cols-4 md:items-end" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
          <Field id="m-name" label="Name"><Input id="m-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field id="m-email" label="Email"><Input id="m-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field id="m-role" label="Role"><Select id="m-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="lead">Project Lead</option><option value="clinician">Clinician</option></Select></Field>
          <Button type="submit" loading={invite.isPending}>Invite</Button>
        </form>
        <div className="mt-4 space-y-2">
          {invite.error && <Alert tone="error">{invite.error.message}</Alert>}
          {temp && <Alert tone="success" title="Invited">Temporary password (shown once, share it securely): <code className="font-mono">{temp}</code></Alert>}
        </div>
      </Card>
      {team.isLoading && <Spinner />}
      <Card className="p-0">
        <ul className="divide-y divide-slate-100">
          {team.data?.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div><div className="font-medium">{m.name}</div><div className="text-sm text-slate-500">{m.email}</div></div>
              <div className="flex items-center gap-3">
                <Badge tone={m.role === "owner" ? "brand" : "slate"}>{m.role}</Badge>
                {m.user_id !== me.id && <Button variant="ghost" className="text-red-700" onClick={() => { if (confirm(`Remove ${m.name} from the organisation?`)) remove.mutate(m.user_id); }}>Remove</Button>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
