import { useEffect, useMemo, useState } from "react";
import { usePrefersReducedMotion } from "../../hooks/useReducedMotion";
import type { DiagramBlock, DiagramNode } from "../../work/types";

const ZONE_TONE: Record<string, string> = {
  external: "border-sky-500/30 bg-sky-500/5",
  edge: "border-amber-500/30 bg-amber-500/5",
  platform: "border-violet-500/30 bg-violet-500/5",
  integration: "border-teal-500/30 bg-teal-500/5",
  core: "border-emerald-500/30 bg-emerald-500/5",
};
const ZONE_LABEL: Record<string, string> = {
  external: "text-sky-500",
  edge: "text-amber-500",
  platform: "text-violet-500",
  integration: "text-teal-500",
  core: "text-emerald-500",
};

const STEP_MS = 750;

/** Swimlane workflow diagram: zones stacked top to bottom, nodes left to right,
 *  with scenarios that animate a request along a path. */
export function WorkflowDiagram({ block }: { block: DiagramBlock }) {
  const reduced = usePrefersReducedMotion();
  const scenarios = block.scenarios ?? [];
  const nodes = useMemo(() => block.zones.flatMap((z) => z.nodes), [block]);
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? "");
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const scenario = scenarios.find((s) => s.id === scenarioId);
  const path = scenario?.path ?? [];
  const done = path.length > 0 && step >= path.length - 1;
  const playing = running && !done;

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, step]);

  const play = (id = scenarioId) => {
    const len = scenarios.find((s) => s.id === id)?.path.length ?? 0;
    setScenarioId(id);
    setSelected(null);
    setStep(reduced ? len - 1 : 0);
    setRunning(!reduced);
  };

  const visited = new Set(path.slice(0, step + 1));
  const current = step >= 0 ? path[step] : undefined;
  const stopsAt = done && scenario?.outcome.tone === "warn" ? path[path.length - 1] : undefined;
  const focusId = selected ?? current;
  const focus = nodes.find((n) => n.id === focusId);

  return (
    <section>
      {block.title && (
        <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider">
          {block.title}
        </h2>
      )}

      {scenarios.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => play(s.id)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                s.id === scenarioId
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-line text-muted hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => play()}
            className="ml-auto rounded-md border border-line px-3 py-1 font-mono text-xs text-muted hover:text-ink"
          >
            {playing ? "Playing…" : step < 0 ? "▶ Play" : "↺ Replay"}
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-0">
          {block.zones.map((zone, zi) => {
            const fan = zone.layout === "fan";
            return (
              <div key={zone.label}>
                {zi > 0 && <Connector vertical lit={zone.nodes.some((n) => visited.has(n.id))} />}
                <div className={`rounded-xl border p-3 ${ZONE_TONE[zone.tone ?? "platform"]}`}>
                  <div
                    className={`mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                      ZONE_LABEL[zone.tone ?? "platform"]
                    }`}
                  >
                    {zone.label}
                    {fan && (
                      <span className="ml-2 font-normal normal-case text-faint">
                        routes to one of
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col items-stretch gap-0 sm:flex-row sm:flex-wrap sm:items-start sm:gap-y-3">
                    {zone.nodes.map((n, ni) => (
                      <div
                        key={n.id}
                        className="flex flex-col items-stretch sm:flex-row sm:items-start"
                      >
                        {ni > 0 &&
                          (fan ? (
                            <span className="h-2 w-3" />
                          ) : (
                            <Connector lit={visited.has(n.id)} />
                          ))}
                        <NodeCard
                          node={n}
                          state={
                            n.id === stopsAt
                              ? "stopped"
                              : n.id === current && !done
                                ? "active"
                                : visited.has(n.id)
                                  ? "visited"
                                  : "idle"
                          }
                          selected={n.id === selected}
                          onClick={() => setSelected(n.id === selected ? null : n.id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="sticky top-14 z-10 order-first space-y-2 bg-bg py-1 lg:top-20 lg:order-none lg:space-y-3 lg:self-start lg:bg-transparent lg:py-0">
          <div className="rounded-xl border border-line bg-panel p-3 lg:p-4" aria-live="polite">
            {focus ? (
              <>
                <div className="font-mono text-[10px] uppercase tracking-wider text-faint">
                  {selected ? "Selected" : `Step ${step + 1} of ${path.length}`}
                </div>
                <h3 className="mt-1 font-semibold">{focus.label}</h3>
                {focus.sub && <div className="font-mono text-[11px] text-faint">{focus.sub}</div>}
                <p className="mt-1 text-sm text-muted lg:mt-2">{focus.text}</p>
                {focus.blocks && (
                  <p className="mt-2 text-xs text-rose-500">✕ Stops: {focus.blocks}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted">
                Pick a scenario to send a request through, or click any box to read about it.
              </p>
            )}
          </div>
          {done && scenario && (
            <div
              className={`rounded-xl border p-3 text-sm lg:p-4 ${
                scenario.outcome.tone === "good"
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-rose-500/40 bg-rose-500/10"
              }`}
            >
              <div className="font-semibold">
                {scenario.outcome.tone === "good" ? "✓ Delivered" : "✕ Stopped"}
              </div>
              <p className="mt-1 text-muted">{scenario.outcome.text}</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

type NodeState = "idle" | "active" | "visited" | "stopped";

const NODE_STATE: Record<NodeState, string> = {
  idle: "border-line bg-panel",
  active: "border-accent bg-accent/15 ring-2 ring-accent/50 scale-[1.03]",
  visited: "border-accent/70 bg-accent/5",
  stopped: "border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/40",
};

function NodeCard({
  node,
  state,
  selected,
  onClick,
}: {
  node: DiagramNode;
  state: NodeState;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`w-full rounded-lg border px-3 py-2 text-left transition duration-300 sm:w-32 ${
        NODE_STATE[state]
      } ${selected ? "outline outline-2 outline-offset-2 outline-accent" : ""}`}
    >
      <div className="text-sm font-semibold leading-tight">{node.label}</div>
      {node.sub && (
        <div className="mt-0.5 truncate font-mono text-[10px] text-faint">{node.sub}</div>
      )}
      {node.blocks && (
        <div
          className={`mt-1.5 truncate rounded px-1.5 py-0.5 text-[10px] ${
            state === "stopped" ? "bg-rose-500/20 text-rose-500" : "bg-rose-500/10 text-rose-500/80"
          }`}
        >
          ✕ {node.blocks}
        </div>
      )}
    </button>
  );
}

function Connector({ vertical = false, lit }: { vertical?: boolean; lit: boolean }) {
  const color = lit ? "bg-accent" : "bg-line";
  if (vertical)
    return (
      <div className="flex justify-center py-1" aria-hidden>
        <div className="flex flex-col items-center">
          <div className={`h-4 w-0.5 transition-colors ${color}`} />
          <div className={`text-[10px] leading-none ${lit ? "text-accent" : "text-faint"}`}>▼</div>
        </div>
      </div>
    );
  return (
    <div className="flex items-center justify-center py-1 sm:h-12 sm:px-1 sm:py-0" aria-hidden>
      <div className={`h-3 w-0.5 transition-colors sm:hidden ${color}`} />
      <div className={`hidden h-0.5 w-4 transition-colors sm:block ${color}`} />
      <span className={`hidden text-[10px] sm:inline ${lit ? "text-accent" : "text-faint"}`}>
        ▶
      </span>
    </div>
  );
}
