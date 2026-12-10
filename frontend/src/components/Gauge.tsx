// Half-circle gauge for a 0-1 risk score with three bands. The score and band text are always shown as text too.
const BAND = {
  low: { color: "#4CAF50", text: "Lower estimated risk" },
  flag: { color: "#FFC107", text: "Flagged: confirm with glucose test" },
  high: { color: "#E53935", text: "Higher estimated risk" },
} as const;
export type Band = keyof typeof BAND;
export const bandText = (b: Band) => BAND[b].text;

function polar(cx: number, cy: number, r: number, t: number) {
  const a = Math.PI * (1 - t); // t=0 left, t=1 right
  return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
}
function arc(t0: number, t1: number, r = 80) {
  const [x0, y0] = polar(100, 100, r, t0);
  const [x1, y1] = polar(100, 100, r, t1);
  return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
}

export function Gauge({ score, band, flag = 0.3, high = 0.5 }: { score: number; band: Band; flag?: number; high?: number }) {
  const [nx, ny] = polar(100, 100, 62, score);
  const b = BAND[band];
  return (
    <figure className="flex flex-col items-center" aria-label={`Risk score ${score.toFixed(2)}. ${b.text}.`}>
      <svg viewBox="0 0 200 120" className="w-full max-w-xs" role="img" aria-hidden="true">
        <path d={arc(0, flag)} stroke="#4CAF50" strokeWidth="18" fill="none" />
        <path d={arc(flag, high)} stroke="#FFC107" strokeWidth="18" fill="none" />
        <path d={arc(high, 1)} stroke="#E53935" strokeWidth="18" fill="none" />
        {[flag, high].map((t) => {
          const [x0, y0] = polar(100, 100, 68, t);
          const [x1, y1] = polar(100, 100, 92, t);
          return <line key={t} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#fff" strokeWidth="2" />;
        })}
        <line x1="100" y1="100" x2={nx} y2={ny} stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
        <circle cx="100" cy="100" r="7" fill="#0f172a" />
        <text x="18" y="116" fontSize="9" fill="#64748b">0</text>
        <text x="176" y="116" fontSize="9" fill="#64748b">1</text>
      </svg>
      <figcaption className="mt-1 text-center">
        <div className="text-4xl font-bold tabular-nums">{score.toFixed(2)}</div>
        <div className="text-xs text-slate-500">risk score (0 to 1, not a probability)</div>
        <div
          className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold"
          style={{ backgroundColor: b.color, color: band === "flag" ? "#1f2937" : "#fff" }}
        >
          <span aria-hidden="true">{band === "low" ? "●" : band === "flag" ? "▲" : "■"}</span>
          {b.text}
        </div>
      </figcaption>
    </figure>
  );
}
