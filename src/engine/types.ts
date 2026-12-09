export type NodeType =
  "client" | "loadBalancer" | "server" | "app" | "service" | "rateLimiter" | "cache" | "queue";

export type PropValue = number | string | boolean;
export type Props = Record<string, PropValue>;

/** A node as written in a scenario file. */
export interface NodeSpec {
  id: string;
  type: NodeType;
  label: string;
  pos: [number, number];
  props?: Props;
}

export type EdgeSpec = [from: string, to: string];

export type ControlTarget = `${string}.${string}`;

export interface SliderControl {
  kind: "slider";
  target: ControlTarget;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Extra props set to the same value, e.g. every worker. */
  also?: ControlTarget[];
}

export interface ToggleControl {
  kind: "toggle";
  target: ControlTarget;
  label: string;
  /** Show the toggle as "on" when the prop is false (e.g. "Server 2 online" ↔ down). */
  invert?: boolean;
  /** Extra props set to the same value, e.g. every server in a zone. */
  also?: ControlTarget[];
}

export interface SelectControl {
  kind: "select";
  target: ControlTarget;
  label: string;
  options: { value: string; label: string }[];
}

export type Control = SliderControl | ToggleControl | SelectControl;

export interface Step {
  title: string;
  text: string;
  highlight?: string[];
  set?: Record<ControlTarget, PropValue>;
}

export interface Scenario {
  id: string;
  title: string;
  summary: string;
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  controls: Control[];
  steps: Step[];
  /** Dashed boxes drawn around related nodes, e.g. availability zones. */
  groups?: { id: string; label: string; nodes: string[] }[];
  /** Set false to hide timeout/retry labels on calls (when a lesson isn\'t about them). */
  callLabels?: boolean;
  /** Where to draw an edge's call-settings label, when the automatic spot is crowded. */
  edgeLabels?: { edge: EdgeSpec; pos: [number, number] }[];
  /** Network delay per pixel of edge length; lower = faster packets. Default 2. */
  networkMsPerPx?: number;
  /** Smallest travel time for one hop, in ms (default 60). */
  networkMinMs?: number;
}

export type PacketStatus = "request" | "response";
export type PacketKind = "request" | "retry" | "healthCheck";

/** One request travelling through the graph. */
export interface Packet {
  id: number;
  /** Nodes visited on the way in, starting where the packet was created. */
  route: string[];
  /** Index in `route` of the node the packet is leaving. */
  hop: number;
  /** 0 → 1 along the current edge. */
  progress: number;
  status: PacketStatus;
  kind: PacketKind;
  /** False once something failed it (429, 503, timeout). Shown red on the way back. */
  ok: boolean;
  createdAt: number;
  /** Set on calls a service makes on behalf of an incoming request. */
  parentId?: number;
  /** The caller gave up on this call (timeout); its response is ignored. */
  abandoned?: boolean;
  /** Which record the request touches (drawn from the client's key distribution). */
  key?: number;
  op?: "read" | "write";
  /** Answered from a cache. */
  hit?: boolean;
  /** Answered by a replica that hadn't caught up with the latest write to this key. */
  stale?: boolean;
  /** Queues: delivery attempts so far. */
  attempts?: number;
  /** The client node that started the request, carried through downstream calls. */
  origin?: string;
}

export type Tone = "good" | "warn" | "bad" | "neutral";

export interface NodeSnapshot {
  id: string;
  type: NodeType;
  down: boolean;
  hidden: boolean;
  /** Busy slots ÷ capacity, 0–1. */
  utilization: number;
  active: number;
  capacity: number;
  queued: number;
  queueLimit: number;
  served: number;
  dropped: number;
  /** Requests arriving per second (last 5 s). */
  arrivalRate: number;
  /** Node-specific numbers, e.g. hitRate, oldestMs, processedPerSec, deadLetters. */
  extra?: Record<string, number>;
  /** Short status pill, e.g. "breaker OPEN" or "3/4 healthy". */
  badge?: string;
  badgeTone?: Tone;
}

export interface OriginMetrics {
  ok: number;
  failed: number;
  successRate: number;
  p50: number;
  p95: number;
}

export interface Metrics {
  /** Successful requests per second over the window. */
  throughput: number;
  /** Requests sent per second over the window. */
  offered: number;
  p50: number;
  p95: number;
  p99: number;
  /** Failed ÷ all finished requests, 0–1. */
  errorRate: number;
  /** Successful ÷ all finished requests, 0–1 (1 when nothing finished yet). */
  successRate: number;
  inFlight: number;
  /** Stale reads ÷ successful reads, 0–1. */
  staleRate: number;
  byOrigin: Record<string, OriginMetrics>;
}

export interface Snapshot {
  time: number;
  /** Simulation-wide counters, e.g. lostWrites, loggedOut, lostUpdates. */
  counters: Record<string, number>;
  nodes: Record<string, NodeSnapshot>;
  metrics: Metrics;
}
