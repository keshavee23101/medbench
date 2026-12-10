import { Link, NavLink, Outlet } from "react-router-dom";
import { Logo, cx } from "../components/ui";
import { useAuth } from "../lib/auth";

export function PublicLayout() {
  const { me } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) => cx("rounded-md px-3 py-2 text-sm font-medium", isActive ? "text-brand-700" : "text-slate-600 hover:text-ink");
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" aria-label="MedBench home"><Logo /></Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <NavLink to="/demo/gdm" className={nav}>GDM demo</NavLink>
            <NavLink to="/about-model" className={nav}>About the model</NavLink>
            <NavLink to="/pricing" className={nav}>Pricing</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            {me ? (
              <Link to="/app" className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">Open MedBench</Link>
            ) : (
              <>
                <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Log in</Link>
                <Link to="/signup" className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800">Sign up</Link>
              </>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 md:hidden" aria-label="Main mobile">
          <NavLink to="/demo/gdm" className={nav}>GDM demo</NavLink>
          <NavLink to="/about-model" className={nav}>About the model</NavLink>
          <NavLink to="/pricing" className={nav}>Pricing</NavLink>
        </nav>
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500">
          <Logo className="text-slate-700" />
          <p>Decision-support and research platform. Not a medical device.</p>
          <p>© {new Date().getFullYear()} MedBench · medbench.in</p>
        </div>
      </footer>
    </div>
  );
}
