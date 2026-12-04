import { useRef, useState, type PointerEvent } from "react";
import type { NodeSpec } from "../../engine/types";
import { usePrefersReducedMotion } from "../../hooks/useReducedMotion";
import { TERMINAL } from "../../lab/palette";
import { useLabStore } from "../../store/labStore";
import { useSimulationStore } from "../../store/simulationStore";
import { EdgeView } from "../canvas/EdgeView";
import { NodeView } from "../canvas/NodeView";
import { PacketLayer } from "../canvas/PacketLayer";
import { NODE_SIZE, VIEW_H, VIEW_W } from "../canvas/geometry";

type Drag = { id: string; offset: [number, number]; pos: [number, number]; moved: boolean };
type Link = { from: string; to: [number, number] };

function hit(nodes: NodeSpec[], [x, y]: [number, number]): NodeSpec | undefined {
  return [...nodes].reverse().find((n) => {
    const { w, h } = NODE_SIZE[n.type];
    return Math.abs(x - n.pos[0]) <= w / 2 && Math.abs(y - n.pos[1]) <= h / 2;
  });
}

export function DesignCanvas() {
  const sim = useSimulationStore((s) => s.sim);
  const snapshot = useSimulationStore((s) => s.snapshot);
  useSimulationStore((s) => s.propsVersion);
  const selected = useLabStore((s) => s.selected);
  const { select, moveNode, connect } = useLabStore.getState();
  const reducedMotion = usePrefersReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [link, setLink] = useState<Link | null>(null);

  if (!sim) return null;
  const nodes = sim.scenario.nodes.map((n) =>
    drag && n.id === drag.id ? { ...n, pos: drag.pos } : n,
  );
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const toSvg = (e: PointerEvent): [number, number] => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [p.x, p.y];
  };

  const startDrag = (e: PointerEvent, n: NodeSpec) => {
    e.stopPropagation();
    select(n.id);
    const [x, y] = toSvg(e);
    svgRef.current!.setPointerCapture(e.pointerId);
    setDrag({ id: n.id, offset: [x - n.pos[0], y - n.pos[1]], pos: n.pos, moved: false });
  };

  const startLink = (e: PointerEvent, n: NodeSpec) => {
    e.stopPropagation();
    select(n.id);
    svgRef.current!.setPointerCapture(e.pointerId);
    setLink({ from: n.id, to: toSvg(e) });
  };

  const onMove = (e: PointerEvent) => {
    if (drag) {
      const [x, y] = toSvg(e);
      const pos: [number, number] = [x - drag.offset[0], y - drag.offset[1]];
      const moved = drag.moved || Math.hypot(pos[0] - drag.pos[0], pos[1] - drag.pos[1]) > 2;
      setDrag({ ...drag, pos, moved });
    } else if (link) setLink({ ...link, to: toSvg(e) });
  };

  const onUp = (e: PointerEvent) => {
    if (drag) {
      if (drag.moved) moveNode(drag.id, drag.pos);
      setDrag(null);
    } else if (link) {
      const target = hit(nodes, toSvg(e));
      if (target && target.id !== link.from) connect(link.from, target.id);
      setLink(null);
    }
  };

  const linkFrom = link && byId.get(link.from);

  return (
    <div className="relative overflow-x-auto overflow-y-hidden rounded-xl border border-line bg-panel-2/40 [scrollbar-width:thin]">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="block h-auto w-full min-w-[560px] touch-pan-x touch-pan-y select-none"
        role="application"
        aria-label="Design canvas"
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          setDrag(null);
          setLink(null);
        }}
      >
        <defs>
          <pattern id="lab-dots" width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="var(--grid)" />
          </pattern>
        </defs>
        <rect
          width={VIEW_W}
          height={VIEW_H}
          fill="url(#lab-dots)"
          onPointerDown={() => select(null)}
        />

        {sim.scenario.edges.map(([a, b]) => (
          <EdgeView
            key={`${a}-${b}`}
            from={byId.get(a)!}
            to={byId.get(b)!}
            dimmed={sim.node(b).props.down === true}
          />
        ))}

        {!reducedMotion && !drag && <PacketLayer />}

        {nodes.map((n) => (
          <NodeView
            key={n.id}
            spec={n}
            snap={snapshot?.nodes[n.id]}
            props={sim.node(n.id).props}
            highlighted={selected === n.id}
          />
        ))}

        {/* Interaction layer: drag a node to move it, drag its handle to connect it. */}
        {nodes.map((n) => {
          const { w, h } = NODE_SIZE[n.type];
          const canLink = !TERMINAL.has(n.type);
          return (
            <g key={`hit-${n.id}`}>
              <rect
                x={n.pos[0] - w / 2}
                y={n.pos[1] - h / 2}
                width={w}
                height={h}
                rx={12}
                fill="transparent"
                className="cursor-grab active:cursor-grabbing"
                style={{ touchAction: "none" }}
                onPointerDown={(e) => startDrag(e, n)}
              />
              {canLink && (
                <g
                  className="cursor-crosshair"
                  style={{ touchAction: "none" }}
                  onPointerDown={(e) => startLink(e, n)}
                  aria-label={`Connect ${n.label}`}
                >
                  <circle cx={n.pos[0] + w / 2} cy={n.pos[1]} r={12} fill="transparent" />
                  <circle
                    cx={n.pos[0] + w / 2}
                    cy={n.pos[1]}
                    r={6.5}
                    fill="var(--accent)"
                    stroke="var(--panel)"
                    strokeWidth={2}
                    opacity={selected === n.id || link?.from === n.id ? 1 : 0.55}
                  />
                </g>
              )}
            </g>
          );
        })}

        {linkFrom && link && (
          <line
            x1={linkFrom.pos[0] + NODE_SIZE[linkFrom.type].w / 2}
            y1={linkFrom.pos[1]}
            x2={link.to[0]}
            y2={link.to[1]}
            stroke="var(--accent)"
            strokeWidth={2}
            strokeDasharray="6 5"
            pointerEvents="none"
          />
        )}
      </svg>
      <p className="pointer-events-none sticky left-0 px-3 pb-2 font-mono text-[11px] text-faint sm:hidden">
        Drag nodes to move them; swipe empty space to pan.
      </p>
      {sim.scenario.nodes.length <= 1 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-mono text-[11px] text-faint">
          Add components from the left, then drag from a node's blue dot to connect it.
        </p>
      )}
    </div>
  );
}
