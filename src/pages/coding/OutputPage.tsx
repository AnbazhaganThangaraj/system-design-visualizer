import { useState } from "react";
import { Link } from "react-router-dom";
import { CodeBlock } from "../../components/coding/CodeBlock";
import { outputQuestions, outputTopics, type OutputQuestion } from "../../coding/output";
import { useCodingStore } from "../../store/codingStore";

function Lines({ text }: { text: string }) {
  return (
    <pre className="whitespace-pre-wrap font-mono text-[13px] leading-5">
      {text.split("\n").map((l, i) => (
        <div key={i}>{l === "" ? <span className="italic text-faint">(empty line)</span> : l}</div>
      ))}
    </pre>
  );
}

function Question({ q, n }: { q: OutputQuestion; n: number }) {
  const pick = useCodingStore((s) => s.outputPicks[q.id]);
  const pickOutput = useCodingStore((s) => s.pickOutput);
  const [showSteps, setShowSteps] = useState(false);
  const correct = q.options.indexOf(q.output.join("\n"));
  const answered = pick !== undefined;

  return (
    <article id={q.id} className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">
          <span className="font-mono text-faint">{n}.</span> {q.title}
        </h3>
        {answered && (
          <span
            className={`font-mono text-xs font-semibold ${
              pick === correct
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {pick === correct ? "✓ Correct" : "✗ Not quite"}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">
        {q.react ? `${q.react.scenario} What gets logged?` : "What does this print?"}
      </p>
      <CodeBlock code={q.code} className="mt-3" />

      <div
        className="mt-3 grid gap-2 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Choose the output"
      >
        {q.options.map((o, i) => {
          const state = !answered
            ? "border-line hover:border-accent/60 hover:bg-panel-2"
            : i === correct
              ? "border-emerald-500 bg-emerald-500/10"
              : i === pick
                ? "border-rose-500 bg-rose-500/10"
                : "border-line opacity-60";
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={pick === i}
              disabled={answered}
              onClick={() => pickOutput(q.id, i)}
              className={`rounded-xl border px-3 py-2 text-left transition ${state}`}
            >
              <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-faint">
                {String.fromCharCode(65 + i)}
              </span>
              <Lines text={o} />
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-line bg-panel-2/40 px-3 py-2">
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              Console output
            </div>
            <Lines text={q.output.join("\n")} />
          </div>
          <p className="text-sm leading-relaxed">{q.explain}</p>
          {q.steps && (
            <div>
              <button
                type="button"
                onClick={() => setShowSteps((v) => !v)}
                className="font-mono text-xs text-accent hover:underline"
              >
                {showSteps ? "Hide" : "Show"} the event loop, step by step
              </button>
              {showSteps && (
                <ol className="mt-2 space-y-1.5">
                  {q.steps.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted">
                      <span className="font-mono text-xs text-accent">{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
          {q.followUp && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm">
              <span className="font-mono text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Follow-up
              </span>
              <p className="mt-0.5 text-muted">{q.followUp}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function OutputPage() {
  const picks = useCodingStore((s) => s.outputPicks);
  const resetOutput = useCodingStore((s) => s.resetOutput);
  const answered = outputQuestions.filter((q) => picks[q.id] !== undefined);
  const right = answered.filter((q) => q.options[picks[q.id]] === q.output.join("\n")).length;
  const ordered = outputTopics.flatMap((t) => outputQuestions.filter((q) => q.topic === t));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="font-mono text-xs text-muted">
        <Link to="/coding" className="hover:text-accent">
          Coding
        </Link>{" "}
        / Predict the output
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Predict the output</h1>
      <p className="mt-2 text-muted">
        The questions frontend interviews love: closures, hoisting, this, the event loop, promises,
        type coercion, classes, getters and generators, and React's render and effect order. Pick what the code prints, then read why.
        Every answer here was checked by running the code (the React ones on real React 19, without
        StrictMode).
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-sm">
        <span>
          {right} / {answered.length} right · {outputQuestions.length - answered.length} to go
        </span>
        {answered.length > 0 && (
          <button
            type="button"
            onClick={resetOutput}
            className="rounded-lg border border-line px-2.5 py-1 text-xs hover:bg-panel-2"
          >
            Start over
          </button>
        )}
      </div>

      {outputTopics.map((topic) => {
        const qs = outputQuestions.filter((q) => q.topic === topic);
        if (qs.length === 0) return null;
        return (
          <section key={topic} className="mt-8 space-y-4">
            <h2 className="font-mono text-sm font-semibold uppercase tracking-wider">{topic}</h2>
            {qs.map((q) => (
              <Question key={q.id} q={q} n={ordered.indexOf(q) + 1} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
