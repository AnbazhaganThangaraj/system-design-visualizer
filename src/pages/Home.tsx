import { Link } from "react-router-dom";
import { lessons, modules, totalLessons } from "../course";
import { isLesson } from "../course/types";
import { useProgressStore } from "../store/progressStore";

export function Home() {
  const completed = useProgressStore((s) => s.completed);

  return (
    <div className="mx-auto max-w-6xl px-6 py-14">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">
        Interactive course · {totalLessons} lessons
      </p>
      <h1 className="mt-2 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
        Learn system design by watching it run
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Every lesson is a live simulation. Follow the guided steps, then open the sandbox and break
        things: raise traffic, kill a zone, turn off retries, and watch the numbers react.
      </p>
      <Link
        to={`/learn/${lessons[0].id}`}
        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 font-mono text-sm font-semibold text-accent-ink"
      >
        Start learning →
      </Link>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: "/coding",
            title: "Coding",
            text: "DSA patterns in JavaScript, animated, with a test runner.",
          },
          {
            to: "/practice",
            title: "Practice",
            text: "18 broken systems to fix, plus a quiz per module.",
          },
          {
            to: "/design-lab",
            title: "Design Lab",
            text: "Build your own architecture and watch it run.",
          },
          {
            to: "/cheatsheets",
            title: "Cheatsheets",
            text: "Numbers, trade-offs and talking points per module.",
          },
        ].map((c) => (
          <Link
            key={c.to}
            to={c.to}
            className="rounded-xl border border-line bg-panel p-4 transition hover:border-accent/60"
          >
            <span className="font-semibold">{c.title} →</span>
            <p className="mt-1 text-sm text-muted">{c.text}</p>
          </Link>
        ))}
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const built = m.lessons.filter(isLesson);
          const done = m.lessons.filter((l) => completed[l.id]).length;
          return (
            <div key={m.id} className="rounded-2xl border border-line bg-panel p-5">
              <div className="flex items-center justify-between font-mono text-xs text-muted">
                <span className={m.color}>Module {m.number}</span>
                <span>
                  {done}/{m.lessons.length} done
                </span>
              </div>
              <h2 className="mt-1 text-lg font-semibold">{m.title}</h2>
              <ul className="mt-3 space-y-1 text-sm">
                {m.lessons.map((l) => (
                  <li key={l.id}>
                    {isLesson(l) ? (
                      <Link to={`/learn/${l.id}`} className="text-ink hover:text-accent">
                        {completed[l.id] ? "✓ " : "○ "}
                        {l.title}
                      </Link>
                    ) : (
                      <span className="text-faint">· {l.title}</span>
                    )}
                  </li>
                ))}
              </ul>
              {built.length === 0 && (
                <p className="mt-3 font-mono text-[11px] text-faint">Coming soon</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
