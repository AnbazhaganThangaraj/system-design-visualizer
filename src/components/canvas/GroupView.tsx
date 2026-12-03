import type { NodeSpec } from "../../engine/types";
import { NODE_SIZE } from "./geometry";

const PAD = 14;
/** Room above nodes for their load pills. */
const TOP = 24;

export function GroupView({ label, nodes }: { label: string; nodes: NodeSpec[] }) {
  if (nodes.length === 0) return null;
  const xs = nodes.flatMap((n) => [
    n.pos[0] - NODE_SIZE[n.type].w / 2,
    n.pos[0] + NODE_SIZE[n.type].w / 2,
  ]);
  const ys = nodes.flatMap((n) => [
    n.pos[1] - NODE_SIZE[n.type].h / 2,
    n.pos[1] + NODE_SIZE[n.type].h / 2,
  ]);
  const x = Math.min(...xs) - PAD;
  const y = Math.min(...ys) - TOP;
  const w = Math.max(...xs) - x + PAD;
  const h = Math.max(...ys) - y + PAD;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={16}
        fill="var(--panel-2)"
        fillOpacity={0.5}
        stroke="var(--edge)"
        strokeDasharray="5 5"
      />
      <text
        x={x + 6}
        y={y - 7}
        className="fill-faint font-mono text-[11px] uppercase tracking-wider"
      >
        {label}
      </text>
    </g>
  );
}
