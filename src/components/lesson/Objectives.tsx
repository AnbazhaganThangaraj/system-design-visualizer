import type { Lesson } from "../../course/types";
import { useSimulationStore } from "../../store/simulationStore";

export function Objectives({ lesson }: { lesson: Lesson }) {
  const stepIndex = useSimulationStore((s) => s.stepIndex);
  const reached = new Set(lesson.steps.slice(0, stepIndex + 1).flatMap((s) => s.covers ?? []));

  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider">You'll learn</h3>
      <ul className="mt-3 space-y-2">
        {lesson.objectives.map((o) => {
          const done = reached.has(o.id);
          return (
            <li key={o.id} className="flex gap-2.5 text-sm">
              <span
                className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${
                  done ? "border-emerald-500 bg-emerald-500 text-white" : "border-line"
                }`}
              >
                {done ? "✓" : ""}
              </span>
              <span className={done ? "text-ink" : "text-muted"}>{o.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
