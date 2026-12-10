import { Link } from "react-router-dom";
import { STAGES } from "../lib/types";

const FEATURES = [
  { title: "Guided ML lifecycle", body: "Ten clear stages from goal to prediction. Every run records its data version, recipe, code version and random seed." },
  { title: "Bias checks built in", body: "Fairness metrics in plain language across sensitive attributes, with before-and-after reports for every mitigation." },
  { title: "Explanations clinicians can read", body: "Global drivers and per-patient explanations, labelled as influence on the estimate, never as causes." },
  { title: "Your organisation, isolated", body: "Every record and file is scoped to your organisation, with role-based access and a full audit log." },
  { title: "Dashboards that answer the goal", body: "Each project has a measurable goal. The dashboard shows target versus achieved, at a glance." },
  { title: "Reusable templates", body: "Start from a proven template, such as gestational diabetes screening, and adapt it to your data." },
];

export function Home() {
  return (
    <>
      <section className="bg-gradient-to-b from-brand-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-28">
          <p className="mb-4 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-800">Predictive modelling for healthcare teams</p>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-6xl">Build, check and explain predictive models on your own clinical data.</h1>
          <p className="mt-6 max-w-2xl text-lg text-slate-600">
            MedBench walks your team through the full machine-learning lifecycle, from a stated goal to an explained prediction, with bias checks and audit trails at every step.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="rounded-lg bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800">Start a free trial</Link>
            <a href="mailto:hello@medbench.in?subject=MedBench%20demo%20request" className="rounded-lg bg-white px-5 py-3 font-semibold text-ink ring-1 ring-slate-300 hover:bg-slate-50">Request a demo</a>
            <Link to="/login" className="rounded-lg px-5 py-3 font-semibold text-brand-800 hover:bg-brand-100">Log in</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="lifecycle">
        <h2 id="lifecycle" className="text-2xl font-bold">One guided path, ten stages</h2>
        <p className="mt-2 max-w-2xl text-slate-600">Go back any time. When an earlier stage changes, later stages are marked out of date so nothing stale reaches a clinician.</p>
        <ol className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {STAGES.map((s, i) => (
            <li key={s.key} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
              <span className="text-xs font-semibold text-brand-700">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-1 font-semibold">{s.label}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white py-16" aria-labelledby="features">
        <div className="mx-auto max-w-6xl px-4">
          <h2 id="features" className="text-2xl font-bold">Made for teams that must defend their models</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl p-6 ring-1 ring-slate-200">
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid items-center gap-8 rounded-3xl bg-brand-900 p-8 text-white md:grid-cols-[2fr_1fr] md:p-12">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-brand-100">First template</p>
            <h2 className="mt-2 text-2xl font-bold">Gestational diabetes early screening</h2>
            <p className="mt-3 text-brand-100">
              See how a finished MedBench project looks: enter first-trimester screening values and get a risk score with the factors behind it. Research demo on simulated data.
            </p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <Link to="/demo/gdm" className="rounded-lg bg-white px-5 py-3 text-center font-semibold text-brand-900 hover:bg-brand-50">Try the GDM demo</Link>
            <Link to="/about-model" className="text-center text-sm font-semibold text-brand-100 underline">How the model was built</Link>
          </div>
        </div>
      </section>
    </>
  );
}
