import { Link, useParams } from "react-router-dom";
import { getPattern } from "../../coding";
import { CodeBlock } from "../../components/coding/CodeBlock";
import { useCodingStore } from "../../store/codingStore";
import { NotFound } from "../NotFound";
import { DIFFICULTY_STYLE } from "./styles";

export function PatternPage() {
  const pattern = getPattern(useParams().patternId);
  const solved = useCodingStore((s) => s.solved);
  if (!pattern) return <NotFound />;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs text-muted">
        <Link to="/coding" className="hover:text-accent">
          Coding
        </Link>{" "}
        / Pattern
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{pattern.title}</h1>
      <p className="mt-2 max-w-3xl text-muted">{pattern.summary}</p>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-panel p-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
            When to reach for it
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            {pattern.signals.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="text-accent">›</span>
                {s}
              </li>
            ))}
          </ul>
          <h2 className="mt-5 font-mono text-xs font-semibold uppercase tracking-wider">
            JavaScript gotchas
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            {pattern.gotchas.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="text-amber-500">!</span>
                {s}
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0">
          <h2 className="mb-2 font-mono text-xs font-semibold uppercase tracking-wider">
            Templates
          </h2>
          <CodeBlock code={pattern.template} />
        </section>
      </div>

      <h2 className="mt-10 font-mono text-sm font-semibold uppercase tracking-wider">Problems</h2>
      <ol className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
        {pattern.problems.map((p, i) => (
          <li key={p.id}>
            <Link
              to={`/coding/${pattern.id}/${p.id}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-panel-2"
            >
              <span className="w-6 font-mono text-xs text-faint">{i + 1}</span>
              <span className="flex-1 font-medium">{p.title}</span>
              {solved[p.id] && (
                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  ✓ solved
                </span>
              )}
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${DIFFICULTY_STYLE[p.difficulty]}`}
              >
                {p.difficulty}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {pattern.related && pattern.related.length > 0 && (
        <>
          <h2 className="mt-8 font-mono text-sm font-semibold uppercase tracking-wider">
            Also part of this set
          </h2>
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
            {pattern.related.map((r) => (
              <li key={r.problemId}>
                <Link
                  to={`/coding/${r.patternId}/${r.problemId}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-panel-2"
                >
                  <span className="flex-1 font-medium">{r.title}</span>
                  <span className="font-mono text-[11px] text-faint">
                    in {getPattern(r.patternId)?.title ?? r.patternId} →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
