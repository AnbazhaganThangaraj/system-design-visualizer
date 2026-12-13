import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { QueryCode } from "../../components/databases/QueryCode";
import { QueryRunner } from "../../components/databases/QueryRunner";
import { ENGINE_LABEL } from "../../databases/engine/labels";
import { SchemaPanel } from "../../components/databases/SchemaPanel";
import type { Engine } from "../../databases/engine";
import { getDbProblem, levels, problems } from "../../databases/problems";
import type { DbProblem } from "../../databases/types";
import { useDbStore } from "../../store/dbStore";
import { DIFFICULTY_STYLE } from "../coding/styles";
import { NotFound } from "../NotFound";

function Section({
  title,
  children,
  right,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function EngineTabs({
  engine,
  onChange,
}: {
  engine: Engine;
  onChange: (e: Engine) => void;
}) {
  return (
    <div
      className="inline-flex rounded-lg border border-line p-0.5 font-mono text-xs"
      role="tablist"
    >
      {(["sql", "mongo"] as const).map((e) => (
        <button
          key={e}
          type="button"
          role="tab"
          aria-selected={engine === e}
          onClick={() => onChange(e)}
          className={`rounded-md px-3 py-1.5 transition ${engine === e ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"}`}
        >
          {ENGINE_LABEL[e]}
        </button>
      ))}
    </div>
  );
}

function ProblemView({ problem }: { problem: DbProblem }) {
  const [engine, setEngine] = useState<Engine>("sql");
  const solved = useDbStore((s) => s.solved[problem.id]);
  const markSolved = useDbStore((s) => s.markSolved);
  const level = levels.find((l) => l.level === problem.level)!;
  const index = problems.indexOf(problem);
  const prev = problems[index - 1];
  const next = problems[index + 1];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-6 sm:px-5 sm:py-8">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/databases" className="hover:text-accent">
            Databases
          </Link>{" "}
          / Level {level.level}: {level.title} / {index + 1} of {problems.length}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{problem.title}</h1>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${DIFFICULTY_STYLE[problem.difficulty]}`}
          >
            {problem.difficulty}
          </span>
          {problem.classic && (
            <span className="rounded-full border border-accent/50 px-2 py-0.5 font-mono text-[11px] text-accent">
              asked in interviews
            </span>
          )}
          {(["sql", "mongo"] as const).map(
            (e) =>
              solved?.[e] && (
                <span
                  key={e}
                  className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400"
                >
                  ✓ {ENGINE_LABEL[e]}
                </span>
              ),
          )}
        </div>
      </header>

      <Section title="Question">
        <p className="leading-relaxed">{problem.prompt}</p>
      </Section>

      <Section
        title="Your answer"
        right={
          problem.mongo ? (
            <EngineTabs engine={engine} onChange={setEngine} />
          ) : (
            <span className="font-mono text-[11px] text-faint">PostgreSQL only</span>
          )
        }
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <QueryRunner
              key={engine}
              engine={engine}
              storageKey={`${problem.id}:${engine}`}
              initial={engine === "sql" ? problem.slow : undefined}
              planCheck={engine === "sql" ? problem.planCheck : undefined}
              reference={
                problem.planCheck
                  ? undefined
                  : {
                      code: engine === "sql" ? problem.sql : problem.mongo!,
                      ordered: problem.ordered,
                    }
              }
              answer={engine === "sql" ? problem.sql : problem.mongo}
              onSolved={() => markSolved(problem.id, engine)}
            />
          </div>
          <aside className="min-w-0">
            <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-faint">
              {engine === "sql" ? "Tables" : "Collections"} used
            </div>
            <SchemaPanel
              engine={engine}
              names={engine === "sql" ? problem.tables : problem.collections}
            />
          </aside>
        </div>
        {problem.planCheck && (
          <p className="mt-3 font-mono text-[11px] text-faint">
            Checked on the query plan · indexes you create are rolled back after every run.
          </p>
        )}
        {problem.ordered && (
          <p className="mt-3 font-mono text-[11px] text-faint">
            Row order is checked for this question.
          </p>
        )}
      </Section>

      <details className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
        <summary className="cursor-pointer font-mono text-xs font-semibold uppercase tracking-wider">
          Hint
        </summary>
        <p className="mt-2 text-sm text-muted">{problem.hint}</p>
      </details>

      <details className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
        <summary className="cursor-pointer font-mono text-xs font-semibold uppercase tracking-wider">
          {problem.mongo ? "Answer and explanation (both databases)" : "Answer and explanation"}
        </summary>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <div className="font-mono text-xs font-semibold text-accent">PostgreSQL</div>
            <QueryCode code={problem.sql} lang="sql" />
            <p className="text-sm leading-relaxed text-muted">{problem.sqlWhy}</p>
          </div>
          <div className="min-w-0 space-y-2">
            <div className="font-mono text-xs font-semibold text-accent">MongoDB</div>
            <QueryCode code={problem.mongo ?? problem.mongoNote ?? ""} lang="js" />
            {!problem.mongo && (
              <p className="font-mono text-[11px] text-faint">
                For reading: needs a real MongoDB server.
              </p>
            )}
            <p className="text-sm leading-relaxed text-muted">{problem.mongoWhy}</p>
          </div>
        </div>
      </details>

      <nav className="flex flex-wrap justify-between gap-2 font-mono text-sm">
        {prev ? (
          <Link
            to={`/databases/practice/${prev.id}`}
            className="rounded-lg border border-line px-3 py-2 hover:bg-panel-2"
          >
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            to={`/databases/practice/${next.id}`}
            className="rounded-lg bg-accent px-3 py-2 font-semibold text-accent-ink"
          >
            {next.title} →
          </Link>
        )}
      </nav>
    </div>
  );
}

export function DbProblemPage() {
  const { problemId = "" } = useParams();
  const problem = getDbProblem(problemId);
  if (!problem) return <NotFound />;
  return <ProblemView key={problem.id} problem={problem} />;
}
