import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { Logo, Spinner, cx } from "../components/ui";
import { useAuth } from "../lib/auth";

export function AppLayout() {
  const { me, loading, logout } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid h-screen place-items-center text-slate-500"><Spinner /></div>;
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  const owner = me.role === "owner";
  const nav = ({ isActive }: { isActive: boolean }) => cx("rounded-md px-3 py-2 text-sm font-medium", isActive ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-100");
  const org = me.organisation;
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Link to="/app" aria-label="Projects"><Logo /></Link>
          <nav className="flex items-center gap-1" aria-label="Product">
            <NavLink to="/app" end className={nav}>Projects</NavLink>
            {/* Owner-only areas are hidden, not disabled, for other roles. */}
            {owner && <NavLink to="/app/team" className={nav}>Team</NavLink>}
            {owner && <NavLink to="/app/billing" className={nav}>Billing</NavLink>}
            {owner && <NavLink to="/app/audit" className={nav}>Audit</NavLink>}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <div className="hidden text-right sm:block">
              <div className="font-semibold">{org?.name ?? "No organisation"}</div>
              <div className="text-slate-500">{me.name} · {me.role ?? (me.is_platform_admin ? "platform admin" : "")}</div>
            </div>
            <button onClick={logout} className="rounded-md px-3 py-2 font-medium text-slate-600 hover:bg-slate-100">Log out</button>
          </div>
        </div>
      </header>
      {org?.status === "read_only" && (
        <div role="alert" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950">
          {owner ? (<>Your subscription has lapsed. The account is read-only. <Link className="font-semibold underline" to="/app/billing">Go to billing</Link></>) : "This account is locked (read-only). Contact your organisation owner."}
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 py-8"><Outlet /></main>
    </div>
  );
}
