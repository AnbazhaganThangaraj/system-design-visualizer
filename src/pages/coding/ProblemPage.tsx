import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { getPattern, getProblem } from "../../coding";
import type { Problem } from "../../coding/types";
import { CodeBlock } from "../../components/coding/CodeBlock";
import { CodeRunner } from "../../components/coding/CodeRunner";
import { StepPlayer } from "../../components/coding/StepPlayer";
import { useCodingStore } from "../../store/codingStore";
import { NotFound } from "../NotFound";
import { DIFFICULTY_STYLE } from "./styles";

const VERDICT = {
  correct: {
    label: "Correct",
    cls: "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  works: {
    label: "Works, can improve",
    cls: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  bug: {
    label: "Has a bug",
    cls: "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
};

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

function ProblemView({ problem }: { problem: Problem }) {
  const pattern = getPattern(problem.patternId)!;
  const solved = useCodingStore((s) => !!s.solved[problem.id]);
  const index = pattern.problems.indexOf(problem);
  const next = pattern.problems[index + 1];
  const prev = pattern.problems[index - 1];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-6 sm:px-5 sm:py-8">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/coding" className="hover:text-accent">
            Coding
          </Link>{" "}
          /{" "}
          <Link to={`/coding/${pattern.id}`} className="hover:text-accent">
            {pattern.title}
          </Link>{" "}
          / {index + 1} of {pattern.problems.length}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{problem.title}</h1>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[11px] ${DIFFICULTY_STYLE[problem.difficulty]}`}
          >
            {problem.difficulty}
          </span>
          {solved && (
            <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
              ✓ solved
            </span>
          )}
          {problem.leetcode ? (
            <a
              href={`https://leetcode.com/problems/${problem.leetcode.slug}/`}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-xs text-accent hover:underline"
            >
              LeetCode {problem.leetcode.number} ↗
            </a>
          ) : (
            <span className="font-mono text-xs text-faint">classic interview program</span>
          )}
        </div>
      </header>

      <Section title="Problem">
        <p className="leading-relaxed">{problem.statement}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {problem.examples.map((ex, i) => (
            <div
              key={i}
              className="rounded-lg border border-line bg-panel-2/50 p-3 font-mono text-xs"
            >
              <div>
                <span className="text-muted">Input:</span> {ex.input}
              </div>
              <div>
                <span className="text-muted">Output:</span> {ex.output}
              </div>
              {ex.explain && <div className="mt-1 font-sans text-muted">{ex.explain}</div>}
            </div>
          ))}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-faint">
          {problem.constraints.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </Section>

      <Section title="Approach">
        <ol className="space-y-3">
          {problem.approach.map((a, i) => (
            <li key={a.title} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line font-mono text-[11px] text-muted">
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold">{a.title}</h3>
                <p className="text-sm text-muted">{a.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 font-mono text-xs">
          <span className="text-muted">Time</span> {problem.complexity.time} ·{" "}
          <span className="text-muted">Space</span> {problem.complexity.space}
        </p>
      </Section>

      <Section title="Walkthrough">
        <StepPlayer problem={problem} />
      </Section>

      {problem.yours && (
        <Section title="Your solution, reviewed">
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <CodeBlock code={problem.yours.code} />
            <div>
              <span
                className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-xs ${VERDICT[problem.yours.verdict].cls}`}
              >
                {VERDICT[problem.yours.verdict].label}
              </span>
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {problem.yours.review.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="text-accent">›</span>
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>
      )}

      <Section title="Try it yourself" id="try">
        <CodeRunner problem={problem} />
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Common mistakes">
          <ul className="space-y-1.5 text-sm text-muted">
            {problem.mistakes.map((m) => (
              <li key={m} className="flex gap-2">
                <span className="text-rose-500">✗</span>
                {m}
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Likely follow-ups">
          <ul className="space-y-1.5 text-sm text-muted">
            {problem.followUps.map((m) => (
              <li key={m} className="flex gap-2">
                <span className="text-accent">?</span>
                {m}
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <section className="rounded-2xl border border-accent/40 bg-accent/5 p-4 sm:p-5">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
          Say it in the interview
        </h2>
        <p className="mt-2 text-sm">“{problem.sayIt}”</p>
      </section>

      <nav className="flex justify-between gap-4 pt-2 font-mono text-sm">
        {prev ? (
          <Link to={`/coding/${pattern.id}/${prev.id}`} className="text-muted hover:text-accent">
            ← {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link
            to={`/coding/${pattern.id}/${next.id}`}
            className="text-right text-muted hover:text-accent"
          >
            {next.title} →
          </Link>
        )}
      </nav>
    </div>
  );
}

export function ProblemPage() {
  const problem = getProblem(useParams().problemId);
  return problem ? <ProblemView key={problem.id} problem={problem} /> : <NotFound />;
}
