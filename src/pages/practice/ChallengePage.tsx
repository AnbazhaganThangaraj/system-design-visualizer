import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LessonCanvas } from "../../components/canvas/LessonCanvas";
import { MetricsStrip } from "../../components/lesson/MetricsStrip";
import { SandboxPanel } from "../../components/lesson/SandboxPanel";
import { getLesson } from "../../course";
import type { ControlTarget } from "../../engine/types";
import { useSimulationLoop } from "../../hooks/useSimulationLoop";
import {
  challenges,
  evaluate,
  expandSet,
  getChallenge,
  HOLD_MS,
  lessonFor,
  WARMUP_MS,
} from "../../practice";
import type { Challenge } from "../../practice/types";
import { trackChallenge, usePracticeStore } from "../../store/practiceStore";
import { useProgressStore } from "../../store/progressStore";
import { useSimulationStore } from "../../store/simulationStore";
import { NotFound } from "../NotFound";

function ChallengeView({ ch }: { ch: Challenge }) {
  const lesson = useMemo(() => lessonFor(ch), [ch]);
  const load = useSimulationStore((s) => s.load);
  const loaded = useSimulationStore((s) => s.lesson);
  const snap = useSimulationStore((s) => s.snapshot);
  const sim = useSimulationStore((s) => s.sim);
  const { holdStart, changedAt, passed } = usePracticeStore();
  const markSolved = useProgressStore((s) => s.markSolved);
  const wasSolved = useProgressStore((s) => !!s.solved[ch.id]);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);

  useEffect(() => {
    load(lesson);
    return trackChallenge(ch, () => markSolved(ch.id));
  }, [ch, lesson, load, markSolved]);
  useSimulationLoop();

  if (loaded !== lesson || !snap || !sim) return null;
  const evaluation = evaluate(ch, { snap, holdStart, prop: (t) => sim.getProp(t) });
  const warming = snap.time - changedAt < WARMUP_MS;
  const allPass = evaluation.allPass && !warming;
  const held = holdStart && allPass ? snap.time - holdStart.time : 0;
  const base = getLesson(ch.lessonId)!;
  const index = challenges.indexOf(ch);
  const next = challenges[index + 1];

  const reset = () => {
    usePracticeStore.getState().reset();
    setShowSolution(false);
    useSimulationStore.getState().replay();
  };
  const applySolution = () => {
    setShowSolution(true);
    const store = useSimulationStore.getState();
    for (const [t, v] of expandSet(lesson, ch.solution)) store.setProp(t as ControlTarget, v);
  };

  return (
    <div className="grid gap-4 p-3 sm:gap-5 sm:p-5 xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[auto_1fr]">
      <div className="min-w-0 xl:col-start-1 xl:row-start-1">
        <section className="space-y-4 rounded-2xl border border-line bg-panel p-3 sm:p-5">
          <div>
            <p className="font-mono text-xs text-muted">
              <Link to="/practice" className="hover:text-accent">
                Practice
              </Link>{" "}
              / Challenge {index + 1} of {challenges.length} · based on{" "}
              <Link to={`/learn/${base.id}`} className="text-accent hover:underline">
                {base.title}
              </Link>
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{ch.title}</h1>
          </div>
          <MetricsStrip lesson={lesson} shareable={false} />
          <LessonCanvas />
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-[4.75rem] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
        <section className="rounded-xl border border-line bg-panel p-5">
          <span className="rounded-full border border-rose-500/50 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] text-rose-700 dark:text-rose-300">
            {ch.level}
          </span>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{ch.brief}</p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">Goals</h2>
          <ul className="mt-3 space-y-2">
            {evaluation.results.map((r) => (
              <li key={r.label} className="flex items-center gap-2.5 text-sm">
                <span
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${
                    r.pass ? "border-emerald-500 bg-emerald-500 text-white" : "border-rose-500/70"
                  }`}
                >
                  {r.pass ? "✓" : ""}
                </span>
                <span className={r.pass ? "text-ink" : "text-muted"}>{r.label}</span>
                <span className="ml-auto font-mono text-xs text-faint">{r.value}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-200"
                style={{ width: `${passed ? 100 : Math.min(100, (held / HOLD_MS) * 100)}%` }}
              />
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-faint">
              {passed
                ? "Passed"
                : warming
                  ? "Settling after your last change…"
                  : allPass
                    ? `Holding… ${Math.ceil((HOLD_MS - held) / 1000)} s to go`
                    : "All goals must hold for 10 s"}
            </p>
          </div>
        </section>

        {passed && (
          <section className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-5">
            <h2 className="font-semibold text-emerald-700 dark:text-emerald-300">
              {showSolution ? "That's the fix" : "Solved!"}
            </h2>
            <p className="mt-2 text-sm text-muted">{ch.explanation}</p>
            {next && (
              <Link
                to={`/practice/${next.id}`}
                className="mt-3 inline-block font-mono text-sm text-accent hover:underline"
              >
                Next: {next.title} →
              </Link>
            )}
          </section>
        )}

        <section className="space-y-3 rounded-xl border border-line bg-panel p-5">
          {ch.hints.slice(0, hintsShown).map((h, i) => (
            <p key={i} className="text-sm text-muted">
              <span className="font-mono text-xs text-accent">Hint {i + 1}</span> {h}
            </p>
          ))}
          <div className="flex flex-wrap gap-2">
            {hintsShown < ch.hints.length && (
              <button
                onClick={() => setHintsShown(hintsShown + 1)}
                className="rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
              >
                {hintsShown === 0 ? "Show a hint" : "Another hint"}
              </button>
            )}
            <button
              onClick={applySolution}
              className="rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
            >
              Show solution
            </button>
            <button
              onClick={reset}
              className="rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
            >
              ↺ Start over
            </button>
          </div>
          {showSolution && !passed && (
            <p className="text-sm text-muted">
              Solution applied. Watch the goals go green: {ch.explanation}
            </p>
          )}
          {wasSolved && !passed && (
            <p className="font-mono text-[11px] text-faint">You've solved this one before.</p>
          )}
        </section>
      </aside>
      <div className="min-w-0 xl:col-start-1 xl:row-start-2">
        <SandboxPanel
          lesson={lesson}
          title="Your controls"
          subtitle="traffic and hardware are fixed"
          alwaysOpen
        />
      </div>
    </div>
  );
}

export function ChallengePage() {
  const { id } = useParams();
  const ch = getChallenge(id);
  return ch ? <ChallengeView key={ch.id} ch={ch} /> : <NotFound />;
}
