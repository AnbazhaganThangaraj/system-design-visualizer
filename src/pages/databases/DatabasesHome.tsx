import { Link } from "react-router-dom";
import { concepts } from "../../databases/concepts";
import { faqs } from "../../databases/faq";
import { levels, problemsByLevel, problems } from "../../databases/problems";
import { useDbStore } from "../../store/dbStore";
import { DIFFICULTY_STYLE } from "../coding/styles";

const UPCOMING = [
  "Level 7: messy data (NULLs, CASE, dates, filling gaps)",
  "Level 8: JSONB, PostgreSQL as a document store",
  "MongoDB updates and upserts",
  "FAQ: PostgreSQL specifics",
  "Quiz and cheatsheet",
];

export function DatabasesHome() {
  const solved = useDbStore((s) => s.solved);
  const read = useDbStore((s) => s.readConcepts);
  const sqlDone = problems.filter((p) => solved[p.id]?.sql).length;
  const mongoDone = problems.filter((p) => solved[p.id]?.mongo).length;
  const mongoTotal = problems.filter((p) => p.mongo).length;
  const readCount = concepts.filter((c) => read[c.id]).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">Databases</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        PostgreSQL and MongoDB, side by side
      </h1>
      <p className="mt-3 max-w-3xl text-muted">
        One online-shop dataset, loaded into both databases. Solve each question in SQL, then write
        the MongoDB version, so you learn MongoDB by translating from what you already know. Real
        PostgreSQL runs in your browser; nothing to install.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: `/databases/learn/${concepts[0].id}`,
            label: "1. MongoDB basics",
            text: `${concepts.length} short lessons for MongoDB from zero.`,
            stat: `${readCount}/${concepts.length} read`,
          },
          {
            to: "/databases/practice/cheap-products",
            label: "2. Practice",
            text: `${problems.length} questions in ${levels.length} levels, in both databases.`,
            stat: `SQL ${sqlDone}/${problems.length} · Mongo ${mongoDone}/${mongoTotal}`,
          },
          {
            to: "/databases/faq",
            label: "3. Interview FAQ",
            text: `${faqs.length} common questions with answers to say out loud.`,
            stat: "with follow-ups",
          },
          {
            to: "/databases/playground",
            label: "Playground",
            text: "Run any query on the shop data, in either database.",
            stat: "free play",
          },
        ].map((c) => (
          <Link
            key={c.to}
            to={c.to}
            className="flex flex-col rounded-2xl border border-line bg-panel p-4 transition hover:border-accent/60"
          >
            <span className="font-semibold">{c.label} →</span>
            <span className="mt-1 flex-1 text-sm text-muted">{c.text}</span>
            <span className="mt-3 font-mono text-[11px] text-faint">{c.stat}</span>
          </Link>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">MongoDB basics</h2>
        <p className="mt-1 text-sm text-muted">
          Start here if MongoDB is new. About 25 minutes in total.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {concepts.map((c, i) => (
            <Link
              key={c.id}
              to={`/databases/learn/${c.id}`}
              className="flex items-start gap-3 rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
            >
              <span className="font-mono text-sm text-accent">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{c.title}</span>
                <span className="block text-xs text-muted">{c.summary}</span>
              </span>
              <span className="font-mono text-[11px] text-faint">
                {read[c.id] ? "✓" : `${c.minutes} min`}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {levels.map((l) => {
        const list = problemsByLevel(l.level);
        return (
          <section key={l.level} className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-semibold">
                Level {l.level}: {l.title}
              </h2>
              <span className="font-mono text-xs text-muted">
                SQL {list.filter((p) => solved[p.id]?.sql).length}/{list.length} · Mongo{" "}
                {list.filter((p) => solved[p.id]?.mongo).length}/
                {list.filter((p) => p.mongo).length}
              </span>
            </div>
            <p className="mt-1 max-w-3xl text-sm text-muted">{l.summary}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <Link
                  key={p.id}
                  to={`/databases/practice/${p.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3 transition hover:border-accent/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.title}</span>
                    <span className="font-mono text-[11px] text-faint">
                      <span
                        className={
                          solved[p.id]?.sql ? "text-emerald-600 dark:text-emerald-400" : ""
                        }
                      >
                        {solved[p.id]?.sql ? "✓" : "○"} SQL
                      </span>{" "}
                      {p.mongo && (
                        <span
                          className={
                            solved[p.id]?.mongo ? "text-emerald-600 dark:text-emerald-400" : ""
                          }
                        >
                          {solved[p.id]?.mongo ? "✓" : "○"} Mongo
                        </span>
                      )}
                      {p.classic && " · interview classic"}
                    </span>
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${DIFFICULTY_STYLE[p.difficulty]}`}
                  >
                    {p.difficulty}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      <section className="mt-12">
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wider">Coming next</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {UPCOMING.map((u) => (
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
