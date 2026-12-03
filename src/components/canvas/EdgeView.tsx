import type { NodeSpec, Props } from "../../engine/types";
import { NODE_SIZE, edgePoint } from "./geometry";

interface EdgeProps {
  from: NodeSpec;
  to: NodeSpec;
  fromProps: Props;
  dimmed: boolean;
}

/** Caller-side call settings, shown on edges leaving an app node (one or two lines). */
function callLabel(p: Props): string[] {
  const timeout = Number(p.timeoutMs ?? 0);
  const retries = Number(p.retries ?? 0);
  const backoff = Number(p.backoffMs ?? 0);
  const lines = [timeout > 0 ? `timeout ${timeout} ms` : "no timeout"];
  if (retries > 0) {
    const r = `${retries} ${retries === 1 ? "retry" : "retries"}`;
    lines.push(
      backoff > 0 ? `${r} · backoff ${backoff}${p.jitter ? " + jitter" : ""}` : `${r}, no delay`,
    );
  }
  return lines;
}

export function EdgeView({ from, to, dimmed }: Omit<EdgeProps, "fromProps">) {
  const [x1, y1] = edgePoint(from.pos, to.pos, NODE_SIZE[from.type]);
  const [x2, y2] = edgePoint(to.pos, from.pos, NODE_SIZE[to.type]);

  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="var(--edge)"
        strokeWidth={1.5}
        strokeDasharray={dimmed ? "4 6" : undefined}
        opacity={dimmed ? 0.5 : 1}
      />
    </g>
  );
}

/** Call settings pill beside an edge leaving an app node, offset to the upper side of the line. */
export function EdgeLabel({
  from,
  to,
  fromProps,
  at,
}: Omit<EdgeProps, "dimmed"> & { at?: [number, number] }) {
  if (from.type !== "app") return null;
  const lines = callLabel(fromProps);
  const w = Math.max(...lines.map((l) => l.length)) * 6.2 + 22;
  const h = lines.length * 14 + 10;
  let cx: number;
  let cy: number;
  if (at) {
    [cx, cy] = at;
  } else {
    const [x1, y1] = edgePoint(from.pos, to.pos, NODE_SIZE[from.type]);
    const [x2, y2] = edgePoint(to.pos, from.pos, NODE_SIZE[to.type]);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    // Unit normal pointing up (negative y).
    let nx = -(y2 - y1) / len;
    let ny = (x2 - x1) / len;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const offset = 14 + Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2);
    cx = (x1 + x2) / 2 + nx * offset;
    cy = (y1 + y2) / 2 + ny * offset;
  }
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={10}
        fill="var(--panel)"
        stroke="var(--line)"
      />
      {lines.map((l, i) => (
        <text
          key={i}
          textAnchor="middle"
          y={-h / 2 + 17 + i * 14}
          className={`fill-ink font-mono text-[10.5px] ${i === 0 ? "font-semibold" : ""}`}
        >
          {l}
        </text>
      ))}
    </g>
  );
}
