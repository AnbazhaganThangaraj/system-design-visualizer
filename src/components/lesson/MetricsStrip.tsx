import { useState } from "react";
import { encodeShare } from "../../course/share";
import type { Lesson } from "../../course/types";
import { useSimulationStore } from "../../store/simulationStore";
import { TONE_BAR, TONE_TEXT } from "./styles";

const SPEEDS = [0.25, 0.5, 1, 2];

export function MetricsStrip({
  lesson,
  shareable = true,
}: {
  lesson: Lesson;
  shareable?: boolean;
}) {
  const snap = useSimulationStore((s) => s.snapshot);
  const sim = useSimulationStore((s) => s.sim);
  const running = useSimulationStore((s) => s.running);
  const speed = useSimulationStore((s) => s.speed);
  const { setRunning, setSpeed, replay } = useSimulationStore.getState();
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");
  if (!snap || !sim) return null;

  const share = async () => {
    const { stepIndex } = useSimulationStore.getState();
    const qs = encodeShare(lesson, stepIndex, (t) => sim.getProp(t));
    const url = `${window.location.origin}/learn/${lesson.id}?${qs}`;
    window.history.replaceState(null, "", `/learn/${lesson.id}?${qs}`);
    try {
      await navigator.clipboard.writeText(url);
      setShareState("copied");
    } catch {
      setShareState("failed");
    }
    setTimeout(() => setShareState("idle"), 2000);
  };
  const baseline = useSimulationStore.getState().baseline;
  const ctx = { snap, baseline, prop: (t: `${string}.${string}`) => sim.getProp(t) };

  return (
    <div className="grid grid-cols-2 items-stretch gap-2 sm:flex sm:flex-wrap">
      {lesson.metrics.map((m) => {
        const tone = m.tone?.(ctx) ?? "neutral";
        return (
          <div
            key={m.label}
            className="relative min-w-0 overflow-hidden rounded-lg sm:min-w-[132px] border border-line bg-panel px-3 py-2 pl-4"
          >
            <span
              className={`absolute inset-y-2 left-1.5 w-[3px] rounded-full ${TONE_BAR[tone]}`}
            />
            <div className="font-mono text-[10px] uppercase tracking-wider text-faint">
              {m.label}
            </div>
            <div
              className={`truncate font-mono text-base font-semibold leading-tight sm:text-lg ${TONE_TEXT[tone]}`}
            >
              {m.text(ctx)}
            </div>
          </div>
        );
      })}
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:ml-auto">
        {shareable && (
          <button
            onClick={share}
            title="Copy a link to this step with your sandbox settings"
            className="w-[92px] whitespace-nowrap rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
          >
            {shareState === "copied"
              ? "✓ Copied"
              : shareState === "failed"
                ? "URL updated"
                : "⤴ Share"}
          </button>
        )}
        <button
          onClick={replay}
          title="Replay this step (R)"
          className="whitespace-nowrap rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
        >
          ↺ Replay
        </button>
        <button
          onClick={() => setRunning(!running)}
          title="Pause or play (Space)"
          className="w-[84px] whitespace-nowrap rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
        >
          {running ? "❚❚ Pause" : "▶ Play"}
        </button>
        <div className="ml-auto flex overflow-hidden rounded-lg border border-line font-mono text-[11px] sm:ml-0">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`px-2 py-1.5 ${s === speed ? "bg-accent text-accent-ink" : "text-muted hover:bg-panel-2"}`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
