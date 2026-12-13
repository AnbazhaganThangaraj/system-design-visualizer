import { Link } from "react-router-dom";
import { patterns, upcoming } from "../../coding";
import { outputQuestions } from "../../coding/output";
import { useCodingStore } from "../../store/codingStore";
import { DIFFICULTY_STYLE } from "./styles";

export function CodingHome() {
  const solved = useCodingStore((s) => s.solved);
  const picks = useCodingStore((s) => s.outputPicks);
  const polyfills = patterns.find((p) => p.id === "js-polyfills");
  const hooks = patterns.find((p) => p.id === "react-hooks");
  const asyncP = patterns.find((p) => p.id === "js-async");
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">Coding interviews</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        Learn the patterns, not just the answers
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        Problems grouped by the pattern that cracks them. Each one walks from brute force to the
        optimal idea, animates the solution step by step, and lets you run your own JavaScript
        against tests right here.
      </p>

      {polyfills && (
        <section className="mt-8 rounded-2xl border border-accent/40 bg-accent/5 p-4 sm:p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-accent">
            JavaScript & React frontend round
          </p>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Frontend interviews test the language and the framework: implement a utility, write a
            custom hook, or predict what code prints and what React renders.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              to="/coding/js-polyfills"
              className="rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
            >
              <span className="block font-medium">Polyfills & utilities →</span>
              <span className="text-xs text-muted">
                debounce, throttle, Promise.all, bind, map, reduce, deep clone, memoize, curry,
                event emitter · {polyfills.problems.filter((x) => solved[x.id]).length}/
                {polyfills.problems.length} solved
              </span>
            </Link>
            {asyncP && (
              <Link
                to="/coding/js-async"
                className="rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
              >
                <span className="block font-medium">Async control & utilities →</span>
                <span className="text-xs text-muted">
                  allSettled, race, any, concurrency limit, retry, call/apply, get, LRU, pipe ·{" "}
                  {asyncP.problems.filter((x) => solved[x.id]).length}/{asyncP.problems.length} solved
                </span>
              </Link>
            )}
            {hooks && (
              <Link
                to="/coding/react-hooks"
                className="rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
              >
                <span className="block font-medium">React custom hooks →</span>
                <span className="text-xs text-muted">
                  usePrevious, useDebounce, useInterval, useLocalStorage, useFetch ·{" "}
                  {hooks.problems.filter((x) => solved[x.id]).length}/{hooks.problems.length} solved
                </span>
              </Link>
            )}
            <Link
              to="/coding/output"
              className="rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
            >
              <span className="block font-medium">Predict the output →</span>
              <span className="text-xs text-muted">
                closures, this, event loop, promises, classes, generators, React renders ·{" "}
                {outputQuestions.filter((q) => picks[q.id] !== undefined).length}/
                {outputQuestions.length} answered
              </span>
            </Link>
          </div>
        </section>
      )}

      {patterns.map((p) => {
        const done = p.problems.filter((x) => solved[x.id]).length;
        return (
          <section key={p.id} className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link to={`/coding/${p.id}`} className="text-xl font-semibold hover:text-accent">
                {p.title} →
              </Link>
              <span className="font-mono text-xs text-muted">
                {done}/{p.problems.length} solved
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-muted">{p.summary}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {p.problems.map((x) => (
                <Link
                  key={x.id}
                  to={`/coding/${p.id}/${x.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{x.title}</span>
                    <span className="font-mono text-[11px] text-faint">
                      {x.leetcode ? `LeetCode ${x.leetcode.number}` : "classic program"}
                    </span>
                  </span>
                  {solved[x.id] ? (
                    <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                      ✓
                    </span>
                  ) : (
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${DIFFICULTY_STYLE[x.difficulty]}`}
                    >
                      {x.difficulty}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      <section className="mt-12">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider">Coming next</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {upcoming.map((u) => (
            <span
              key={u}
              className="rounded-full border border-dashed border-line px-3 py-1 text-sm text-faint"
            >
              {u}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
