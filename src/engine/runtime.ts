import type { NodeSpec, Packet, PacketKind, Props, PropValue, Tone } from "./types";

export interface Job {
  packet: Packet;
  remaining: number;
  /** App nodes: where the job is in its downstream call. */
  phase?: "work" | "calling" | "waiting";
  attempt?: number;
  child?: Packet;
  startedAt?: number;
  wakeAt?: number;
}

/** Mutable per-node state owned by the simulation. */
export interface RuntimeNode {
  spec: NodeSpec;
  props: Props;
  active: Job[];
  queue: Packet[];
  served: number;
  dropped: number;
  rrIndex: number;
  /** Clients: sim time of the next request. */
  nextSpawnAt: number;
  /** Arrival times of requests, for the arrival rate. */
  arrivals: number[];
  /** Behaviour-specific state (health checks, token buckets, breaker…). */
  mem: Record<string, unknown>;
}

export function num(props: Props, key: string, fallback: number): number {
  const v = props[key];
  return typeof v === "number" ? v : fallback;
}

export function bool(props: Props, key: string): boolean {
  return props[key] === true;
}

export function str(props: Props, key: string, fallback: string): string {
  const v = props[key];
  return typeof v === "string" ? v : fallback;
}

export function bump(ctx: SimContext, counter: string, by = 1) {
  ctx.shared[counter] = ((ctx.shared[counter] as number | undefined) ?? 0) + by;
}

export function isOffline(node: RuntimeNode): boolean {
  return bool(node.props, "down") || bool(node.props, "hidden");
}

/** What a behaviour can ask of the simulation. */
export interface SimContext {
  readonly now: number;
  readonly rng: () => number;
  node(id: string): RuntimeNode;
  nodes(): RuntimeNode[];
  /** Simulation-wide state; numeric entries are shown as counters (lost writes, logouts…). */
  shared: Record<string, unknown>;
  outgoing(id: string): string[];
  travelMs(from: string, to: string): number;
  /** Drop a request with no response; counts as an error for its user. */
  drop(packet: Packet, at: RuntimeNode): void;
  /** Remove a packet silently (health checks, abandoned calls). */
  discard(packet: Packet): void;
  /** Send the packet back the way it came. */
  respond(packet: Packet): void;
  /** Mark failed (429/503) and send back. */
  fail(packet: Packet, at: RuntimeNode): void;
  /** Create a new packet from one node to a neighbour (downstream calls, health checks). */
  send(
    from: string,
    to: string,
    kind: PacketKind,
    parentId?: number,
    extras?: Partial<Pick<Packet, "key" | "op" | "createdAt" | "attempts">>,
  ): Packet;
}

export type ArriveResult = { kind: "forward"; to: string } | { kind: "held" };

export interface Behaviour {
  onArrive(packet: Packet, node: RuntimeNode, ctx: SimContext): ArriveResult;
  /** A packet this node created came back to it. */
  onResponse?(packet: Packet, node: RuntimeNode, ctx: SimContext): void;
  tick?(node: RuntimeNode, dt: number, ctx: SimContext): void;
  /** Called after a prop changes, e.g. to flush work when a server goes down. */
  onPropChange?(node: RuntimeNode, key: string, value: PropValue, ctx: SimContext): void;
  /** A response is passing back through this node on its way to the caller. */
  onPassBack?(packet: Packet, node: RuntimeNode, ctx: SimContext): void;
  /** Optional status pill for the UI. */
  describe?(node: RuntimeNode, ctx: SimContext): { badge: string; tone: Tone } | undefined;
  /** Optional numbers for lesson metrics. */
  extra?(node: RuntimeNode, ctx: SimContext): Record<string, number>;
}
