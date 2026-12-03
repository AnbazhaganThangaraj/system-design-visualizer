import { Link, useParams } from "react-router-dom";
import { getCheatsheet } from "../../cheatsheets";
import { modules } from "../../course";
import { isLesson } from "../../course/types";
import { NotFound } from "../NotFound";

export function CheatsheetPage() {
  const { moduleId } = useParams();
  const sheet = getCheatsheet(moduleId);
  const module = modules.find((m) => m.id === moduleId);
  if (!sheet || !module) return <NotFound />;
  const index = modules.indexOf(module);
  const prev = modules[index - 1];
  const next = modules[index + 1];

  return (
    <article className="cheatsheet mx-auto max-w-4xl px-6 py-12 print:max-w-none print:px-0 print:py-0">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-muted print:hidden">
            <Link to="/cheatsheets" className="hover:text-accent">
              Cheatsheets
            </Link>{" "}
            / Module {module.number}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            <span className={`font-mono ${module.color}`}>{module.number}</span> {module.title}
          </h1>
          <p className="mt-2 max-w-2xl text-muted">{sheet.intro}</p>
        </div>
        <button
          onClick={() => window.print()}
          className="shrink-0 rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2 print:hidden"
        >
          ⎙ Print
        </button>
      </div>

      {sheet.numbers && (
        <section className="mt-8 break-inside-avoid">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
            Numbers to know
          </h2>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2">
            {sheet.numbers.map((n) => (
              <div
                key={n.label}
                className="flex items-baseline justify-between gap-3 rounded-lg border border-line bg-panel px-3 py-2"
              >
                <dt className="text-sm text-muted">{n.label}</dt>
                <dd className="font-mono text-sm font-semibold">{n.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2 print:grid-cols-2">
        {sheet.sections.map((s) => (
          <section
            key={s.title}
            className="break-inside-avoid rounded-xl border border-line bg-panel p-5"
          >
            <h2 className="font-semibold">{s.title}</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              {s.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-accent">›</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-6 break-inside-avoid rounded-xl border border-accent/40 bg-accent/5 p-5">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
          Say it like this
        </h2>
        <ul className="mt-2 space-y-1.5 text-sm">
          {sheet.talkingPoints.map((t) => (
            <li key={t}>“{t}”</li>
          ))}
        </ul>
      </section>

      <section className="mt-6 print:hidden">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
          Lessons in this module
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {module.lessons.filter(isLesson).map((l) => (
            <Link
              key={l.id}
              to={`/learn/${l.id}`}
              className="rounded-full border border-line px-3 py-1 text-sm hover:border-accent/60 hover:text-accent"
            >
              {l.title}
            </Link>
          ))}
          <Link
            to={`/practice/quiz/${module.id}`}
            className="rounded-full border border-accent/50 px-3 py-1 text-sm text-accent hover:bg-accent/10"
          >
            Take the quiz →
          </Link>
        </div>
      </section>

      <nav className="mt-10 flex justify-between font-mono text-sm print:hidden">
        {prev ? (
          <Link to={`/cheatsheets/${prev.id}`} className="text-muted hover:text-accent">
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/cheatsheets/${next.id}`} className="text-muted hover:text-accent">
            {next.title} →
          </Link>
        )}
      </nav>
    </article>
  );
}
