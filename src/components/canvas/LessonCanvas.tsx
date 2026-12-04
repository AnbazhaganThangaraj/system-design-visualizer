import { AnimatePresence } from "framer-motion";
import { usePrefersReducedMotion } from "../../hooks/useReducedMotion";
import { useSimulationStore } from "../../store/simulationStore";
import { EdgeLabel, EdgeView } from "./EdgeView";
import { GroupView } from "./GroupView";
import { NodeView } from "./NodeView";
import { PacketLayer } from "./PacketLayer";
import { PACKET_COLORS } from "./packetColors";
import { VIEW_H, VIEW_W } from "./geometry";

const LEGEND: { label: string; color: string }[] = [
  { label: "request", color: PACKET_COLORS.request },
  { label: "response", color: PACKET_COLORS.response },
  { label: "retry", color: PACKET_COLORS.retry },
  { label: "health check", color: PACKET_COLORS.healthCheck },
  { label: "failed", color: PACKET_COLORS.failed },
  { label: "stale read", color: PACKET_COLORS.stale },
];

export function LessonCanvas() {
  const sim = useSimulationStore((s) => s.sim);
  const snapshot = useSimulationStore((s) => s.snapshot);
  const stepIndex = useSimulationStore((s) => s.stepIndex);
  // Re-render when props change so hidden nodes and labels update at once.
  useSimulationStore((s) => s.propsVersion);
  const reducedMotion = usePrefersReducedMotion();

  if (!sim) return null;
  const { scenario } = sim;
  const highlight = new Set(scenario.steps[stepIndex]?.highlight ?? []);
  const byId = new Map(scenario.nodes.map((n) => [n.id, n]));
  const hidden = (id: string) => sim.node(id).props.hidden === true;

  return (
    <div>
      <div className="relative overflow-x-auto overflow-y-hidden rounded-xl border border-line bg-panel-2/40 [scrollbar-width:thin]">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="block h-auto w-full min-w-[560px]"
          role="img"
          aria-label={`${scenario.title} simulation`}
        >
          <defs>
            <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="var(--grid)" />
            </pattern>
          </defs>
          <rect width={VIEW_W} height={VIEW_H} fill="url(#dots)" />

          {(scenario.groups ?? []).map((g) => (
            <GroupView
              key={g.id}
              label={g.label}
              nodes={g.nodes.filter((id) => !hidden(id)).map((id) => byId.get(id)!)}
            />
          ))}

          {scenario.edges
            .filter(([a, b]) => !hidden(a) && !hidden(b))
            .map(([a, b]) => (
              <EdgeView
                key={`${a}-${b}`}
                from={byId.get(a)!}
                to={byId.get(b)!}
                dimmed={sim.node(b).props.down === true}
              />
            ))}

          {!reducedMotion && <PacketLayer />}

          <AnimatePresence>
            {scenario.nodes
              .filter((n) => !hidden(n.id))
              .map((n) => (
                <NodeView
                  key={n.id}
                  spec={n}
                  snap={snapshot?.nodes[n.id]}
                  props={sim.node(n.id).props}
                  highlighted={highlight.has(n.id)}
                />
              ))}
          </AnimatePresence>

          {scenario.callLabels !== false &&
            scenario.edges
              .filter(([a, b]) => !hidden(a) && !hidden(b))
              .map(([a, b]) => (
                <EdgeLabel
                  key={`label-${a}-${b}`}
                  from={byId.get(a)!}
                  to={byId.get(b)!}
                  fromProps={sim.node(a).props}
                  at={scenario.edgeLabels?.find((l) => l.edge[0] === a && l.edge[1] === b)?.pos}
                />
              ))}
        </svg>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-muted">
        <span className="w-full text-faint sm:hidden">← Swipe the diagram to see all of it →</span>
        {LEGEND.map((l) => (
          <span key={l.label} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
            {l.label}
          </span>
        ))}
        {reducedMotion && (
          <span className="text-faint">Reduced motion: packets hidden, metrics still live</span>
        )}
      </div>
    </div>
  );
}
