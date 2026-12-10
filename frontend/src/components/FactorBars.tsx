import type { Factor } from "../lib/types";

// Diverging horizontal bars. Positive (raises the score) = red, negative (lowers it) = green.
export function FactorBars({ factors, title = "Influence on this estimate", subtitle = "What moved this score, compared with an average training patient. Not causes." }: { factors: { label: string; contribution: number }[] | Factor[]; title?: string; subtitle?: string }) {
  const max = Math.max(0.5, ...factors.map((f) => Math.abs(f.contribution)));
  return (
    <section aria-labelledby="factors-title">
      <h3 id="factors-title" className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mb-3 text-xs text-slate-500">{subtitle}</p>
      <ul className="space-y-2">
        {factors.map((f) => {
          const pct = (Math.abs(f.contribution) / max) * 50;
          const up = f.contribution > 0;
          return (
            <li key={f.label} className="grid grid-cols-[minmax(0,8rem)_1fr_4.5rem] sm:grid-cols-[minmax(0,11rem)_1fr_4.5rem] items-center gap-3 text-sm">
              <span className="truncate text-slate-700" title={f.label}>{f.label}</span>
              <div className="relative h-4 rounded bg-slate-100" aria-hidden="true">
                <div className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
                <div
                  className="absolute inset-y-0 rounded"
                  style={{ backgroundColor: up ? "#E53935" : "#4CAF50", width: `${pct}%`, left: up ? "50%" : `${50 - pct}%` }}
                />
              </div>
              <span className="whitespace-nowrap text-right tabular-nums text-slate-700">
                {up ? "▲ +" : "▼ "}
                {f.contribution.toFixed(2)}
                <span className="sr-only">{up ? " raises the score" : " lowers the score"}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>◀ lowers score</span>
        <span>raises score ▶</span>
      </div>
    </section>
  );
}
