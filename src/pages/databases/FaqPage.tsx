import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { QueryCode } from "../../components/databases/QueryCode";
import { faqs, faqSections } from "../../databases/faq";
import type { Faq, FaqSection } from "../../databases/types";
import { playgroundLink } from "./links";

const DB_LABEL = { postgres: "PostgreSQL", mongo: "MongoDB", both: "Both" } as const;
const SECTIONS = Object.keys(faqSections) as FaqSection[];

function FaqItem({ f }: { f: Faq }) {
  return (
    <details className="group rounded-xl border border-line bg-panel" id={f.id}>
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3">
        <span className="mt-0.5 font-mono text-xs text-accent transition group-open:rotate-90">
          ▶
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-medium">{f.q}</span>
          <span className="mt-1 flex flex-wrap gap-1.5 font-mono text-[10px] text-faint">
            <span className="rounded border border-line px-1.5">{DB_LABEL[f.db]}</span>
            <span className="rounded border border-line px-1.5">
              {f.kind === "write" ? "write the query" : "explain"}
            </span>
            <span className="rounded border border-line px-1.5">{f.level}</span>
          </span>
        </span>
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-4">
        <div>
          <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
            Say this
          </div>
          <p className="leading-relaxed">{f.answer}</p>
        </div>
        {f.sql && (
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              PostgreSQL
            </div>
            <QueryCode code={f.sql} lang="sql" />
            <Link
              to={playgroundLink("sql", f.sql)}
              className="mt-1 inline-block font-mono text-xs text-accent hover:underline"
            >
              ▶ Try it
            </Link>
          </div>
        )}
        {f.mongo && (
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              MongoDB
            </div>
            <QueryCode code={f.mongo} lang="js" />
            <Link
              to={playgroundLink("mongo", f.mongo)}
              className="mt-1 inline-block font-mono text-xs text-accent hover:underline"
            >
              ▶ Try it
            </Link>
          </div>
        )}
        {f.snippet && (
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              Example (for reading; needs a real server)
            </div>
            <QueryCode code={f.snippet.code} lang={f.snippet.lang} />
          </div>
        )}
        {f.detail && <p className="text-sm leading-relaxed text-muted">{f.detail}</p>}
        {f.followUp && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Likely follow-up
            </div>
            <p className="mt-0.5 text-sm font-medium">{f.followUp.q}</p>
            <p className="mt-1 text-sm text-muted">{f.followUp.a}</p>
          </div>
        )}
        {(f.problemId || f.lessonId) && (
          <p className="font-mono text-xs">
            {f.problemId && (
              <Link
                to={`/databases/practice/${f.problemId}`}
                className="text-accent hover:underline"
              >
                Practise it →
              </Link>
            )}
            {f.problemId && f.lessonId && " · "}
            {f.lessonId && (
              <Link to={`/learn/${f.lessonId}`} className="text-accent hover:underline">
                See the animated lesson →
              </Link>
            )}
          </p>
        )}
      </div>
    </details>
  );
}

export function FaqPage() {
  const [query, setQuery] = useState("");
  const [db, setDb] = useState<"all" | "postgres" | "mongo">("all");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return faqs.filter(
      (f) =>
        (db === "all" || f.db === db || f.db === "both") &&
        (!q || `${f.q} ${f.answer} ${f.detail ?? ""}`.toLowerCase().includes(q)),
    );
  }, [query, db]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-3 py-6 sm:px-5 sm:py-8">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/databases" className="hover:text-accent">
            Databases
          </Link>{" "}
          / Interview FAQ
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Interview FAQ</h1>
        <p className="mt-1 text-muted">
          The query questions that come up again and again: what to say, runnable examples on the
          shop data, and the follow-up they'll ask next.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search: having, null, $lookup…"
          className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent/60"
          aria-label="Search questions"
        />
        <div className="inline-flex rounded-lg border border-line p-0.5 font-mono text-xs">
          {(["all", "postgres", "mongo"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDb(d)}
              aria-pressed={db === d}
              className={`rounded-md px-2.5 py-1.5 ${db === d ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
            >
              {d === "all" ? "All" : DB_LABEL[d]}
            </button>
          ))}
        </div>
      </div>

      {SECTIONS.map((s) => {
        const items = shown.filter((f) => f.section === s);
        const total = faqs.filter((f) => f.section === s).length;
        if (total === 0) {
          return (
            <section key={s}>
              <h2 className="font-mono text-sm font-semibold text-faint">
                {s}. {faqSections[s].title} <span className="font-normal">· coming next</span>
              </h2>
            </section>
          );
        }
        if (items.length === 0) return null;
        return (
          <section key={s} className="space-y-2">
            <h2 className="font-mono text-sm font-semibold">
              {s}. {faqSections[s].title}{" "}
              <span className="font-normal text-faint">
                · {faqSections[s].summary} ({items.length})
              </span>
            </h2>
            {items.map((f) => (
              <FaqItem key={f.id} f={f} />
            ))}
          </section>
        );
      })}
      {shown.length === 0 && <p className="text-muted">No questions match.</p>}
    </div>
  );
}
