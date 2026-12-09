import { useEffect, useMemo, useState } from "react";
import type { ArrayView, Frame, Problem, StoreView } from "../../coding/types";
import { CodeBlock } from "./CodeBlock";

const SPEEDS = [0.5, 1, 2] as const;

function Cells({ view }: { view: ArrayView }) {
  const pointerAt = new Map<number, string[]>();
  for (const [name, idx] of Object.entries(view.pointers ?? {})) {
    pointerAt.set(idx, [...(pointerAt.get(idx) ?? []), name]);
  }
  return (
    <div>
      <div className="mb-1 font-mono text-[11px] text-muted">{view.label}</div>
      <div className="flex flex-wrap gap-1">
        {view.items.map((item, i) => {
          const isPointer = pointerAt.has(i);
          const isDone = view.done?.includes(i);
          const isMarked = view.marked?.includes(i);
          return (
            <div key={i} className="flex w-9 flex-col items-center">
              <span className="h-4 font-mono text-[10px] text-accent">
                {pointerAt.get(i)?.join(",")}
              </span>
              <span
                className={`grid h-9 w-9 place-items-center rounded-md border font-mono text-sm transition-colors ${
                  isMarked
                    ? "border-emerald-500 bg-emerald-500/20 text-ink"
                    : isPointer
                      ? "border-accent bg-accent/15 text-ink"
                      : isDone
                        ? "border-line text-faint"
                        : "border-line bg-panel text-ink"
                }`}
              >
                {item}
              </span>
              <span className="font-mono text-[10px] text-faint">{i}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Store({ store }: { store: StoreView }) {
  return (
    <div>
      <div className="mb-1 font-mono text-[11px] text-muted">
        {store.label} <span className="text-faint">({store.kind === "map" ? "Map" : "Set"})</span>
      </div>
      <div className="flex min-h-9 flex-wrap gap-1.5 rounded-lg border border-dashed border-line p-1.5">
        {store.entries.length === 0 && (
          <span className="px-1 font-mono text-xs text-faint">empty</span>
        )}
        {store.entries.map(([k, v]) => (
          <span
            key={k}
            className={`rounded-md border px-2 py-1 font-mono text-xs transition-colors ${
              store.highlight === k
                ? "border-accent bg-accent/20 text-ink"
                : "border-line bg-panel text-muted"
            }`}
          >
            {k}
            {store.kind === "map" && <span className="text-faint"> → </span>}
            {store.kind === "map" && <span className="text-ink">{v}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

export function StepPlayer({ problem }: { problem: Problem }) {
  const [exampleIndex, setExampleIndex] = useState(0);
  const example = problem.examples[exampleIndex];
  const frames: Frame[] = useMemo(
    () => problem.trace(...(structuredClone(example.args) as never[])),
    [problem, example],
  );
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const frame = frames[Math.min(step, frames.length - 1)];
  const atEnd = step >= frames.length - 1;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      const next = Math.min(step + 1, frames.length - 1);
      setStep(next);
      if (next >= frames.length - 1) setPlaying(false);
    }, 900 / speed);
    return () => clearTimeout(t);
  }, [playing, step, frames.length, speed]);

  const pick = (i: number) => {
    setExampleIndex(i);
    setStep(0);
    setPlaying(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {problem.examples.map((ex, i) => (
          <button
            key={i}
            onClick={() => pick(i)}
            className={`max-w-full truncate rounded-lg border px-2.5 py-1 font-mono text-xs ${
              i === exampleIndex
                ? "border-accent bg-accent/10 text-ink"
                : "border-line text-muted hover:bg-panel-2"
            }`}
          >
            {ex.input}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <CodeBlock
          code={problem.solution}
          activeLine={frame.line}
          className="order-2 lg:order-none"
        />
        <div className="space-y-4 rounded-xl border border-line bg-panel p-4">
          {frame.arrays?.map((a) => (
            <Cells key={a.label} view={a} />
          ))}
          {frame.store && <Store store={frame.store} />}
          {frame.vars && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
              {Object.entries(frame.vars).map(([k, v]) => (
                <span key={k}>
                  <span className="text-muted">{k}</span> = <span className="text-ink">{v}</span>
                </span>
              ))}
            </div>
          )}
          <p className="min-h-[3rem] text-sm leading-relaxed" aria-live="polite">
            {frame.note}
          </p>
          {frame.result !== undefined && (
            <p className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 py-2 font-mono text-sm">
              return {frame.result}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            setStep(0);
            setPlaying(false);
          }}
          className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-xs hover:bg-panel-2"
          aria-label="First step"
        >
          ⏮
        </button>
        <button
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-xs hover:bg-panel-2 disabled:opacity-40"
          aria-label="Previous step"
        >
          ◀
        </button>
        <button
          onClick={() => {
            if (atEnd) setStep(0);
            setPlaying(!playing || atEnd);
          }}
          className="w-24 rounded-lg bg-accent px-3 py-1.5 font-mono text-xs font-semibold text-accent-ink"
        >
          {playing ? "❚❚ Pause" : atEnd ? "↺ Replay" : "▶ Play"}
        </button>
        <button
          onClick={() => setStep((s) => Math.min(frames.length - 1, s + 1))}
          disabled={atEnd}
          className="rounded-lg border border-line px-2.5 py-1.5 font-mono text-xs hover:bg-panel-2 disabled:opacity-40"
          aria-label="Next step"
        >
          ▶
        </button>
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={step}
          onChange={(e) => {
            setStep(Number(e.target.value));
            setPlaying(false);
          }}
          className="min-w-[120px] flex-1 accent-sky-500"
          aria-label="Step"
        />
        <span className="font-mono text-[11px] text-faint">
          {step + 1}/{frames.length}
        </span>
        <div className="flex overflow-hidden rounded-lg border border-line font-mono text-[11px]">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`px-2 py-1.5 ${speed === s ? "bg-accent text-accent-ink" : "text-muted hover:bg-panel-2"}`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
