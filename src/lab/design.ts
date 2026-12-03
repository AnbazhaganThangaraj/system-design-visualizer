import { latency, successRate, throughput } from "../course/metrics";
import type { Lesson } from "../course/types";
import type { EdgeSpec, NodeSpec, NodeType, Props } from "../engine/types";
import { paletteFor, TERMINAL } from "./palette";

export interface Design {
  title: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
}

export const MAX_NODES = 16;

export function designToLesson(design: Design): Lesson {
  return {
    id: "design-lab",
    moduleId: "design-lab",
    title: design.title || "My design",
    summary: "",
    promise: "",
    minutes: 0,
    level: "beginner",
    objectives: [],
    metrics: [successRate(), latency("p50", 800, 1500), latency("p95", 1500, 3000), throughput()],
    nodes: design.nodes.map((n) => ({ ...n, props: { ...n.props } })),
    edges: design.edges.filter(([a, b]) => hasNode(design, a) && hasNode(design, b)),
    controls: [],
    steps: [{ kind: "concept", short: "Run", title: "Run", text: "" }],
    networkMsPerPx: 0.5,
  };
}

const hasNode = (d: Design, id: string) => d.nodes.some((n) => n.id === id);

export function nextId(design: Design, type: NodeType): string {
  let i = 1;
  while (hasNode(design, `${type}${i}`)) i++;
  return `${type}${i}`;
}

function reaches(design: Design, from: string, to: string): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const [a, b] of design.edges) if (a === id) stack.push(b);
  }
  return false;
}

/** Why a connection isn't allowed, or null if it is. */
export function connectError(design: Design, from: string, to: string): string | null {
  const a = design.nodes.find((n) => n.id === from);
  const b = design.nodes.find((n) => n.id === to);
  if (!a || !b) return "Pick two nodes.";
  if (from === to) return "A node can't connect to itself.";
  if (b.type === "client") return "Users send requests; nothing sends requests to them.";
  if (TERMINAL.has(a.type))
    return `A ${paletteFor(a.type).name.toLowerCase()} answers requests itself. Use an App server to call other things.`;
  if (design.edges.some(([x, y]) => x === from && y === to)) return "Already connected.";
  if (reaches(design, to, from)) return "That would make a loop.";
  return null;
}

export interface Warning {
  nodeId: string;
  text: string;
}

/** Things in the design that probably aren't what the user meant. */
export function warnings(design: Design): Warning[] {
  const out: Warning[] = [];
  const outgoing = (id: string) => design.edges.filter(([a]) => a === id).map(([, b]) => b);
  const reached = new Set<string>();
  for (const n of design.nodes.filter((n) => n.type === "client")) {
    const stack = [n.id];
    while (stack.length) {
      const id = stack.pop()!;
      if (reached.has(id)) continue;
      reached.add(id);
      stack.push(...outgoing(id));
    }
  }
  for (const n of design.nodes) {
    const outs = outgoing(n.id);
    const name = n.label;
    if (n.type === "client" && outs.length === 0)
      out.push({ nodeId: n.id, text: `${name} isn't connected to anything.` });
    else if (n.type !== "client" && !reached.has(n.id))
      out.push({ nodeId: n.id, text: `${name} gets no traffic: nothing sends requests to it.` });
    if (
      outs.length === 0 &&
      (n.type === "loadBalancer" || n.type === "cache" || n.type === "rateLimiter")
    )
      out.push({ nodeId: n.id, text: `${name} has nothing behind it, so its requests fail.` });
    if (n.type === "queue" && outs.length === 0)
      out.push({ nodeId: n.id, text: `${name} has no workers, so messages pile up.` });
    if ((n.type === "cache" || n.type === "rateLimiter" || n.type === "app") && outs.length > 1)
      out.push({
        nodeId: n.id,
        text: `${name} only sends to its first connection. Put a load balancer after it to spread requests.`,
      });
  }
  if (!design.nodes.some((n) => n.type === "client"))
    out.push({ nodeId: "", text: "Add Users to send traffic into your design." });
  return out;
}

/** A lesson's diagram as it looks at its last step, ready to edit. */
export function designFromLesson(lesson: Lesson): Design {
  const props = new Map(lesson.nodes.map((n) => [n.id, { ...n.props }]));
  for (const step of lesson.steps)
    for (const [target, value] of Object.entries(step.set ?? {})) {
      const [id, key] = target.split(".");
      const p = props.get(id);
      if (p) p[key] = value;
    }
  const visible = lesson.nodes.filter((n) => props.get(n.id)?.hidden !== true);
  const ids = new Set(visible.map((n) => n.id));
  return {
    title: lesson.title,
    nodes: visible.map((n) => {
      const p = props.get(n.id)!;
      delete p.hidden;
      return {
        id: n.id,
        type: n.type,
        label: n.label,
        pos: [...n.pos] as [number, number],
        props: p,
      };
    }),
    edges: lesson.edges.filter(([a, b]) => ids.has(a) && ids.has(b)),
  };
}

/** Keep numbers from a shared link in a range the simulation can run in real time. */
const LIMITS: Record<string, [number, number]> = {
  rps: [0, 200],
  users: [0, 1000],
  capacity: [1, 1000],
  queueLimit: [0, 5000],
  size: [0, 5000],
  retries: [0, 5],
  maxRetries: [0, 10],
};

export function sanitize(props: Props): Props {
  const out: Props = {};
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === "number") {
      if (!Number.isFinite(v)) continue;
      const [lo, hi] = LIMITS[k] ?? [-1e6, 1e6];
      out[k] = Math.min(hi, Math.max(lo, v));
    } else if (typeof v === "boolean" || (typeof v === "string" && v.length <= 40)) out[k] = v;
  }
  if (typeof out.pollMs === "number" && out.pollMs > 0) out.pollMs = Math.max(100, out.pollMs);
  return out;
}

// Share links: the design as JSON in the URL hash, base64url-encoded.
export function encodeDesign(design: Design): string {
  const json = JSON.stringify({
    t: design.title,
    n: design.nodes.map((n) => [
      n.id,
      n.type,
      n.label,
      Math.round(n.pos[0]),
      Math.round(n.pos[1]),
      n.props,
    ]),
    e: design.edges,
  });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const TYPES = new Set<NodeType>([
  "client",
  "loadBalancer",
  "server",
  "service",
  "app",
  "rateLimiter",
  "cache",
  "queue",
]);

export function decodeDesign(code: string): Design | null {
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const raw = JSON.parse(json) as {
      t: string;
      n: [string, NodeType, string, number, number, Props][];
      e: EdgeSpec[];
    };
    const nodes = raw.n
      .filter(([, type]) => TYPES.has(type))
      .slice(0, MAX_NODES)
      .map(([id, type, label, x, y, props]) => ({
        id: String(id),
        type,
        label: String(label).slice(0, 40),
        pos: [Number(x), Number(y)] as [number, number],
        props: sanitize({ ...paletteFor(type).props, ...props }),
      }));
    const ids = new Set(nodes.map((n) => n.id));
    const edges = raw.e.filter(([a, b]) => ids.has(a) && ids.has(b));
    return { title: String(raw.t ?? "").slice(0, 80), nodes, edges };
  } catch {
    return null;
  }
}
