import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, Card, PageHeader, Spinner } from "../../components/ui";

interface BillingInfo { plan: { name: string; projects: number | null; users: number | null }; status: string; usage: { users: number; projects: number }; portal_url: string | null }

export function Billing() {
  const { me } = useAuth();
  const q = useQuery({ queryKey: ["billing"], queryFn: () => api<BillingInfo>("/billing"), enabled: me?.role === "owner" });
  if (me?.role !== "owner") return <Navigate to="/app" replace />;
  const b = q.data;
  return (
    <>
      <PageHeader title="Billing" subtitle="Plan changes and invoices open in the Paddle customer portal." />
      {q.isLoading && <Spinner />}
      {b && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <h2 className="text-sm text-slate-500">Current plan</h2>
            <p className="mt-1 text-2xl font-bold">{b.plan.name}</p>
            <Badge tone={b.status === "active" ? "green" : "amber"}>{b.status}</Badge>
            {b.portal_url ? <a className="mt-4 block font-semibold text-brand-700" href={b.portal_url}>Manage plan and invoices</a> : <p className="mt-4 text-sm text-slate-500">Paddle is not connected yet (billing phase).</p>}
          </Card>
          <Card>
            <h2 className="mb-3 text-sm text-slate-500">Usage</h2>
            <p>Users: <strong>{b.usage.users}</strong> of {b.plan.users ?? "unlimited"}</p>
            <p>Projects: <strong>{b.usage.projects}</strong> of {b.plan.projects ?? "unlimited"}</p>
          </Card>
          {b.status === "grace" && <Alert tone="warn" title="Payment failed">Update your payment method to avoid read-only mode.</Alert>}
        </div>
      )}
    </>
  );
}
