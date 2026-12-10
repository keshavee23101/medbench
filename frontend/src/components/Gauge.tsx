// Half-circle gauge for a 0-1 risk score with three bands. The score and band text are always shown as text too.
export const BANDS = {
  low: { color: "#4CAF50", text: "Lower estimated risk", icon: "●" },
  flag: { color: "#FFC107", text: "Flagged: confirm with glucose test", icon: "▲" },
  high: { color: "#E53935", text: "Higher estimated risk", icon: "■" },
} as const;
export type Band = keyof typeof BANDS;
export const bandText = (b: Band) => BANDS[b].text;

function polar(cx: number, cy: number, r: number, t: number) {
  const a = Math.PI * (1 - t); // t=0 left, t=1 right
  return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
}
function arc(t0: number, t1: number, r = 80) {
  const [x0, y0] = polar(100, 100, r, t0);
  const [x1, y1] = polar(100, 100, r, t1);
  return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
}

/** score = null draws an empty, grey gauge (no result yet). */
export function Gauge({ score, band, flag = 0.3, high = 0.5 }: { score: number | null; band: Band | null; flag?: number; high?: number }) {
  const empty = score === null || band === null;
  const [nx, ny] = polar(100, 100, 60, score ?? 0);
  const b = band ? BANDS[band] : null;
  return (
    <figure className="flex flex-col items-center" aria-label={empty ? "No result yet" : `Risk score ${score!.toFixed(2)}. ${b!.text}.`}>
      <svg viewBox="0 0 200 118" className="w-full max-w-[280px]" role="img" aria-hidden="true">
        <path d={arc(0, flag)} stroke={empty ? "#e2e8f0" : "#4CAF50"} strokeWidth="20" fill="none" />
        <path d={arc(flag, high)} stroke={empty ? "#e2e8f0" : "#FFC107"} strokeWidth="20" fill="none" />
        <path d={arc(high, 1)} stroke={empty ? "#e2e8f0" : "#E53935"} strokeWidth="20" fill="none" />
        {[flag, high].map((t) => {
          const [x0, y0] = polar(100, 100, 68, t);
          const [x1, y1] = polar(100, 100, 92, t);
          return <line key={t} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#fff" strokeWidth="3" />;
        })}
        {!empty && (
          <>
            <line x1="100" y1="100" x2={nx} y2={ny} stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
            <circle cx="100" cy="100" r="7" fill="#0f172a" />
          </>
        )}
        <text x="14" y="116" fontSize="9" fill="#94a3b8">0</text>
        <text x="180" y="116" fontSize="9" fill="#94a3b8">1</text>
      </svg>
      <figcaption className="mt-1 text-center">
        <div className={`text-5xl font-bold tabular-nums tracking-tight ${empty ? "text-slate-300" : ""}`}>{empty ? "—" : score!.toFixed(2)}</div>
        <div className="mt-1 text-xs text-slate-500">risk score from 0 to 1 (not a probability)</div>
        {b && (
          <div
            className="mt-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold"
            style={{ backgroundColor: b.color, color: band === "flag" ? "#1f2937" : "#fff" }}
          >
            <span aria-hidden="true">{b.icon}</span>
            {b.text}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

/** Legend of the three bands; highlights the current one. */
export function BandLegend({ current, flag = 0.3, high = 0.5 }: { current?: Band | null; flag?: number; high?: number }) {
  const rows: { band: Band; range: string }[] = [
    { band: "low", range: `below ${flag.toFixed(2)}` },
    { band: "flag", range: `${flag.toFixed(2)} to below ${high.toFixed(2)}` },
    { band: "high", range: `${high.toFixed(2)} and above` },
  ];
  return (
    <ul className="space-y-1.5 text-sm" aria-label="How to read the score">
      {rows.map(({ band, range }) => {
        const b = BANDS[band];
        const active = current === band;
        return (
          <li key={band} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${active ? "bg-slate-100 font-semibold ring-1 ring-slate-300" : "text-slate-600"}`}>
            <span className="grid h-5 w-5 place-items-center rounded-full text-[10px]" style={{ backgroundColor: b.color, color: band === "flag" ? "#1f2937" : "#fff" }} aria-hidden="true">{b.icon}</span>
            <span className="flex-1">{b.text}</span>
            <span className="tabular-nums text-xs text-slate-500">{range}</span>
            {active && <span className="sr-only">(this result)</span>}
          </li>
        );
      })}
    </ul>
  );
}
