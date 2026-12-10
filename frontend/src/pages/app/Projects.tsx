import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { STAGES, type Project } from "../../lib/types";
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Select, Spinner } from "../../components/ui";

export function currentStage(p: Project) {
  const next = STAGES.find((s) => p.lifecycle[s.key] !== "done");
  return next ? next.label : "Ready to predict";
}

const createSchema = z.object({
  name: z.string().trim().min(2, "Give the project a name"),
  description: z.string(),
  ml_type: z.enum(["classification", "regression"]),
  template: z.enum(["", "gdm"]),
});

function CreateProject({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: "", description: "", ml_type: "classification", template: "" },
  });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof createSchema>) => api<Project>("/projects", { method: "POST", json: { ...v, template: v.template || null } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["projects"] }); onClose(); },
  });
  return (
    <Card className="mb-6">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} noValidate className="grid gap-4 md:grid-cols-2">
        <h2 className="text-lg font-semibold md:col-span-2">New project</h2>
        {m.error && <div className="md:col-span-2"><Alert tone="error">{m.error.message}</Alert></div>}
        <Field id="name" label="Project name" error={errors.name?.message}><Input id="name" invalid={!!errors.name} {...register("name")} /></Field>
        <Field id="template" label="Start from">
          <Select id="template" {...register("template")}>
            <option value="">Blank project</option>
            <option value="gdm">Template: GDM early screening</option>
          </Select>
        </Field>
        <Field id="ml_type" label="ML type"><Select id="ml_type" {...register("ml_type")}><option value="classification">Classification</option><option value="regression">Regression</option></Select></Field>
        <Field id="description" label="Description"><Input id="description" {...register("description")} /></Field>
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" loading={m.isPending}>Create project</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

export function Projects() {
  const { me } = useAuth();
  const qc = useQueryClient();
  const canBuild = me?.role === "owner" || me?.role === "lead";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("active");
  const [mlType, setMlType] = useState("");
  const [creating, setCreating] = useState(false);
  const params = new URLSearchParams({ status, ...(q && { q }), ...(mlType && { ml_type: mlType }) });
  const { data, isLoading, error } = useQuery({ queryKey: ["projects", params.toString()], queryFn: () => api<Project[]>(`/projects?${params}`) });

  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "clone" | "archive" | "delete" }) =>
      action === "delete" ? api(`/projects/${id}`, { method: "DELETE" }) : api(`/projects/${id}/${action}`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });

  return (
    <>
      <PageHeader title="Projects" subtitle="Each project has a goal, its data, a lifecycle and its results." actions={canBuild && !creating && <Button onClick={() => setCreating(true)}>New project</Button>} />
      {creating && <CreateProject onClose={() => setCreating(false)} />}

      <div className="mb-6 flex flex-wrap gap-3">
        <label className="sr-only" htmlFor="search">Search projects</label>
        <Input id="search" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <label className="sr-only" htmlFor="status">Status</label>
        <Select id="status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
          <option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option>
        </Select>
        <label className="sr-only" htmlFor="mltype">ML type</label>
        <Select id="mltype" value={mlType} onChange={(e) => setMlType(e.target.value)} className="w-44">
          <option value="">All ML types</option><option value="classification">Classification</option><option value="regression">Regression</option>
        </Select>
      </div>

      {isLoading && <Spinner />}
      {error && <Alert tone="error">{error.message}</Alert>}
      {act.error && <div className="mb-4"><Alert tone="error">{act.error.message}</Alert></div>}

      {data && data.length === 0 && (
        <Card className="text-center">
          <h2 className="text-lg font-semibold">No projects yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            A project is one prediction problem: a goal (for example, catch at least 85% of GDM cases), the data to learn from, and the models, results and explanations that come out of it.
          </p>
          {canBuild ? <Button className="mt-4" onClick={() => setCreating(true)}>Create your first project</Button> : <p className="mt-4 text-sm text-slate-500">Ask a project lead to create one.</p>}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((p) => (
          <Card key={p.id} className="flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <Link to={`/app/projects/${p.id}`} className="text-lg font-semibold hover:text-brand-700">{p.name}</Link>
              <Badge tone={p.status === "archived" ? "slate" : "brand"}>{p.ml_type}</Badge>
            </div>
            <p className="mt-2 line-clamp-1 text-sm text-slate-600">{p.goal ? p.goal.objective : "No goal set yet"}</p>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <div><dt className="text-xs text-slate-500">Stage</dt><dd className="font-medium">{currentStage(p)}</dd></div>
              <div><dt className="text-xs text-slate-500">{p.headline_metric?.name ?? "Headline metric"}</dt><dd className="font-medium tabular-nums">{p.headline_metric ? p.headline_metric.value.toFixed(3) : "—"}</dd></div>
            </dl>
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <Link to={`/app/projects/${p.id}`} className="rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-800">Open</Link>
              {canBuild && (
                <>
                  <Button variant="ghost" className="px-2 py-1.5" onClick={() => act.mutate({ id: p.id, action: "clone" })}>Clone</Button>
                  <Button variant="ghost" className="px-2 py-1.5" onClick={() => act.mutate({ id: p.id, action: "archive" })}>{p.status === "archived" ? "Restore" : "Archive"}</Button>
                  <Button variant="ghost" className="px-2 py-1.5 text-red-700" onClick={() => { if (confirm(`Delete “${p.name}”? This cannot be undone.`)) act.mutate({ id: p.id, action: "delete" }); }}>Delete</Button>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
