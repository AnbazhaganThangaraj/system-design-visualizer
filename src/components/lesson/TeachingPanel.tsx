import { AnimatePresence, motion } from "framer-motion";
import type { Lesson } from "../../course/types";
import { useSimulationStore } from "../../store/simulationStore";
import { KIND_LABEL, KIND_STYLE, TONE_TEXT } from "./styles";
import { Kbd, Pill } from "./ui";

const CHANGE_ICON = { added: "+", changed: "~", removed: "−" };
const CHANGE_STYLE = {
  added: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  changed: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  removed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

function HeadlineChange({ lesson }: { lesson: Lesson }) {
  const snap = useSimulationStore((s) => s.snapshot);
  const baseline = useSimulationStore((s) => s.baseline);
  const sim = useSimulationStore((s) => s.sim);
  if (!snap || !sim) return null;
  const metric = lesson.metrics[0];
  const prop = (t: `${string}.${string}`) => sim.getProp(t);
  const now = metric.text({ snap, prop });
  const raw = baseline ? metric.text({ snap: baseline, prop }) : null;
  const before = raw && raw !== "—" ? raw : null;
  const tone = metric.tone?.({ snap, prop }) ?? "neutral";
  return (
    <li className="flex items-center gap-2">
      <span className="grid h-4 w-4 place-items-center rounded bg-sky-500/15 font-mono text-[10px] text-sky-700 dark:text-sky-300">
        ≈
      </span>
      <span>
        {metric.label} {before && <span className="font-mono text-muted">{before} →</span>}{" "}
        <span className={`font-mono font-semibold ${TONE_TEXT[tone]}`}>{now}</span>
        <span className="ml-1 text-xs text-faint">(live)</span>
      </span>
    </li>
  );
}

export function TeachingPanel({ lesson }: { lesson: Lesson }) {
  const stepIndex = useSimulationStore((s) => s.stepIndex);
  const goToStep = useSimulationStore((s) => s.goToStep);
  const step = lesson.steps[stepIndex];
  const next = lesson.steps[stepIndex + 1];
  if (!step) return null;

  return (
    <section className="flex flex-col rounded-xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-semibold tracking-wider">
          STEP {stepIndex + 1} / {lesson.steps.length}
        </span>
        <Pill className={`font-semibold uppercase ${KIND_STYLE[step.kind]}`}>
          {KIND_LABEL[step.kind]}
        </Pill>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={stepIndex}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="mt-3"
        >
          <h2 className="text-xl font-bold tracking-tight">{step.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>

          {step.goodToKnow && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Good to know
              </div>
              <p className="mt-1 text-sm leading-relaxed">{step.goodToKnow}</p>
            </div>
          )}

          <div className="mt-4">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-faint">
              What changed
            </div>
            <ul className="mt-2 space-y-1.5 text-sm">
              {(step.changes ?? []).map((c) => (
                <li key={c.text} className="flex items-center gap-2">
                  <span
                    className={`grid h-4 w-4 place-items-center rounded font-mono text-[11px] ${CHANGE_STYLE[c.kind]}`}
                  >
                    {CHANGE_ICON[c.kind]}
                  </span>
                  {c.text}
                </li>
              ))}
              <HeadlineChange lesson={lesson} />
            </ul>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-6 flex gap-2">
        <button
          onClick={() => goToStep(stepIndex - 1)}
          disabled={stepIndex === 0}
          className="rounded-lg border border-line px-3 py-2 font-mono text-sm hover:bg-panel-2 disabled:opacity-40"
        >
          ← Back
        </button>
        <button
          onClick={() => goToStep(stepIndex + 1)}
          disabled={!next}
          className="flex flex-1 items-center justify-between rounded-lg bg-accent px-3 py-2 font-mono text-sm font-semibold text-accent-ink disabled:opacity-40"
        >
          <span className="truncate">{next ? `Next: ${next.short}` : "Lesson complete"}</span>
          <span>→</span>
        </button>
      </div>
      <p className="mt-2 hidden flex-wrap [@media(hover:hover)]:flex items-center justify-center gap-1 text-[11px] text-faint">
        <Kbd>←</Kbd>
        <Kbd>→</Kbd> step · <Kbd>R</Kbd> replay · <Kbd>Space</Kbd> pause
      </p>
    </section>
  );
}
