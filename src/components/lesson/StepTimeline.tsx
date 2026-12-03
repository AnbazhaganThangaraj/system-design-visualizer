import type { Lesson } from "../../course/types";
import { useSimulationStore } from "../../store/simulationStore";

export function StepTimeline({ lesson }: { lesson: Lesson }) {
  const stepIndex = useSimulationStore((s) => s.stepIndex);
  const goToStep = useSimulationStore((s) => s.goToStep);
  const steps = lesson.steps;

  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="mb-3 flex justify-between font-mono text-xs">
        <span className="font-semibold uppercase tracking-wider">In this lesson</span>
        <span className="text-muted">
          Step {stepIndex + 1} of {steps.length}
        </span>
      </div>
      <ol className="flex overflow-x-auto pb-1">
        {steps.map((s, i) => {
          const done = i < stepIndex;
          const current = i === stepIndex;
          return (
            <li key={i} className="relative flex min-w-[78px] flex-1 flex-col items-center">
              {i > 0 && (
                <span
                  className={`absolute top-[13px] right-1/2 h-[2px] w-full ${i <= stepIndex ? "bg-emerald-500/70" : "bg-line"}`}
                />
              )}
              <button
                onClick={() => goToStep(i)}
                aria-current={current ? "step" : undefined}
                aria-label={`Step ${i + 1}: ${s.title}`}
                className={`relative z-10 grid h-7 w-7 place-items-center rounded-full border-2 font-mono text-[11px] font-semibold transition ${
                  current
                    ? "border-accent bg-accent text-accent-ink"
                    : done
                      ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "border-line bg-panel text-muted hover:border-faint"
                }`}
              >
                {i + 1}
              </button>
              <span
                className={`mt-1.5 px-1 text-center font-mono text-[10.5px] leading-tight ${current ? "font-semibold text-ink" : "text-muted"}`}
              >
                {s.short}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
