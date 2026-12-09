import { behaviours } from "./behaviours";
import { MetricsRecorder } from "./metrics";
import { sampleKey } from "./keys";
import { createRng, nextArrivalMs } from "./rng";
import type { RuntimeNode, SimContext } from "./runtime";
import { bool, isOffline, num } from "./runtime";
import type { ControlTarget, NodeSnapshot, Packet, PropValue, Scenario, Snapshot } from "./types";

export const STEP_MS = 16;
/** Network travel time per pixel of edge length (sim ms). */
export const MS_PER_PX = 2;
export const MAX_PACKETS = 600;

export interface SimulationOptions {
  seed?: number;
}

/**
 * Discrete-time simulation of requests moving through a scenario's graph.
 * Pure TypeScript: no DOM, no React. The UI reads `packets` every frame and `snapshot()` a few times a second.
 */
export class Simulation {
  readonly scenario: Scenario;
  time = 0;
  speed = 1;
  /** Packets travelling along an edge (not those sitting in a server). */
  packets: Packet[] = [];

  private nodes = new Map<string, RuntimeNode>();
  private out = new Map<string, string[]>();
  private edgeMs = new Map<string, number>();
  private metrics = new MetricsRecorder();
  private rng: () => number;
  private seed: number;
  private nextId = 1;
  private shared: Record<string, unknown> = {};
  private accumulator = 0;
  private ctx: SimContext;

  constructor(scenario: Scenario, options: SimulationOptions = {}) {
    this.scenario = scenario;
    this.seed = options.seed ?? 42;
    this.rng = createRng(this.seed);
    this.ctx = this.createContext();
    this.load();
  }

  private load() {
    this.nodes.clear();
    this.out.clear();
    this.edgeMs.clear();
    for (const spec of this.scenario.nodes) {
      this.nodes.set(spec.id, {
        spec,
        props: { ...spec.props },
        active: [],
        queue: [],
        served: 0,
        dropped: 0,
        rrIndex: 0,
        nextSpawnAt: 0,
        arrivals: [],
        mem: {},
      });
      this.out.set(spec.id, []);
    }
    for (const [from, to] of this.scenario.edges) {
      const a = this.node(from);
      const b = this.node(to);
      this.out.get(from)!.push(to);
      const dist = Math.hypot(b.spec.pos[0] - a.spec.pos[0], b.spec.pos[1] - a.spec.pos[1]);
      this.edgeMs.set(
        edgeKey(from, to),
        Math.max(
          this.scenario.networkMinMs ?? 60,
          dist * (this.scenario.networkMsPerPx ?? MS_PER_PX),
        ),
      );
    }
    for (const n of this.nodes.values()) {
      if (n.spec.type === "client") n.nextSpawnAt = nextArrivalMs(this.rng, clientRate(n));
    }
  }

  /** Back to t=0 with the scenario's original props. */
  reset() {
    this.time = 0;
    this.packets = [];
    this.nextId = 1;
    this.accumulator = 0;
    this.rng = createRng(this.seed);
    this.metrics.reset();
    this.shared = {};
    this.load();
  }

  node(id: string): RuntimeNode {
    const n = this.nodes.get(id);
    if (!n) throw new Error(`Unknown node "${id}"`);
    return n;
  }

  /** Travel time of the edge between two nodes, in either direction. */
  travelMs(from: string, to: string): number {
    return this.edgeMs.get(edgeKey(from, to)) ?? this.edgeMs.get(edgeKey(to, from)) ?? 400;
  }

  getProp(target: ControlTarget): PropValue | undefined {
    const [id, key] = splitTarget(target);
    return this.node(id).props[key];
  }

  setProp(target: ControlTarget, value: PropValue) {
    const [id, key] = splitTarget(target);
    const node = this.node(id);
    const before = node.props[key];
    node.props[key] = value;
    if (before === value) return;
    if (node.spec.type === "client" && (key === "rps" || key === "users" || key === "pollMs")) {
      node.nextSpawnAt = this.time + nextArrivalMs(this.rng, clientRate(node));
    }
    behaviours[node.spec.type].onPropChange?.(node, key, value, this.ctx);
  }

  /** Advance by real elapsed time; runs whole fixed steps scaled by `speed`. */
  advance(realMs: number) {
    this.accumulator += Math.min(realMs, 100) * this.speed;
    while (this.accumulator >= STEP_MS) {
      this.step(STEP_MS);
      this.accumulator -= STEP_MS;
    }
  }

  /** One fixed step of `dt` sim ms. */
  step(dt: number) {
    this.time += dt;
    for (const n of this.nodes.values()) {
      if (n.spec.type === "client") this.spawnDue(n);
      behaviours[n.spec.type].tick?.(n, dt, this.ctx);
    }
    this.move(dt);
  }

  private spawnDue(client: RuntimeNode) {
    const rps = clientRate(client);
    while (client.nextSpawnAt <= this.time) {
      client.nextSpawnAt += nextArrivalMs(this.rng, rps);
      const next = this.out.get(client.spec.id)?.[0];
      if (!next) return;
      this.metrics.recordSent(this.time);
      if (this.packets.length >= MAX_PACKETS) {
        this.metrics.recordError(this.time, client.spec.id);
        client.dropped++;
        continue;
      }
      this.packets.push({
        id: this.nextId++,
        route: [client.spec.id, next],
        hop: 0,
        progress: 0,
        status: "request",
        kind: "request",
        ok: true,
        createdAt: this.time,
        origin: client.spec.id,
        key: sampleKey(this.rng, num(client.props, "keys", 1000), num(client.props, "zipf", 1)),
        op: this.rng() < num(client.props, "writeRatio", 0) ? "write" : "read",
      });
    }
  }

  private move(dt: number) {
    const moving = this.packets;
    this.packets = [];
    const still: Packet[] = [];
    for (const p of moving) {
      const [from, to] = packetEdge(p);
      p.progress += dt / this.travelMs(from, to);
      if (p.progress < 1) {
        still.push(p);
        continue;
      }
      p.progress = 0;
      if (p.status === "request") {
        p.hop++;
        const node = this.node(to);
        if (p.kind !== "healthCheck") node.arrivals.push(this.time);
        const result = behaviours[node.spec.type].onArrive(p, node, this.ctx);
        if (result.kind === "forward") {
          // A node with nowhere to send the request (e.g. a cache with no database behind it) fails it.
          if (!result.to || !this.nodes.has(result.to)) {
            this.ctx.fail(p, node);
            continue;
          }
          p.route.push(result.to);
          still.push(p);
        }
      } else {
        p.hop--;
        if (p.hop > 0) {
          const via = this.node(p.route[p.hop]);
          behaviours[via.spec.type].onPassBack?.(p, via, this.ctx);
          still.push(p);
          continue;
        }
        const origin = this.node(p.route[0]);
        if (origin.spec.type === "client") {
          this.metrics.recordCompletion(this.time, this.time - p.createdAt, p.ok, origin.spec.id, {
            read: p.op !== "write",
            stale: p.stale,
          });
        } else {
          behaviours[origin.spec.type].onResponse?.(p, origin, this.ctx);
        }
      }
    }
    // Behaviours may have queued new packets (responses, calls) while we moved.
    this.packets = still.concat(this.packets);
  }

  private createContext(): SimContext {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const sim = this;
    const respond = (packet: Packet) => {
      packet.status = "response";
      packet.progress = 0;
      // The packet sits at the last node of its route; walk back from there.
      packet.hop = packet.route.length - 1;
      sim.packets.push(packet);
    };
    return {
      get now() {
        return sim.time;
      },
      get rng() {
        return sim.rng;
      },
      node: (id) => sim.node(id),
      nodes: () => [...sim.nodes.values()],
      get shared() {
        return sim.shared;
      },
      outgoing: (id) => sim.out.get(id) ?? [],
      travelMs: (from, to) => sim.travelMs(from, to),
      drop: (packet, at) => {
        at.dropped++;
        const origin = sim.node(packet.route[0]);
        // Calls made by a service get no answer; only the caller's timeout can rescue them.
        if (origin.spec.type === "client") sim.metrics.recordError(sim.time, origin.spec.id);
      },
      discard: () => {},
      respond,
      fail: (packet, at) => {
        at.dropped++;
        packet.ok = false;
        respond(packet);
      },
      setProp: (target, value) => sim.setProp(target, value),
      send: (from, to, kind, parentId, extras) => {
        const packet: Packet = {
          id: sim.nextId++,
          route: [from, to],
          hop: 0,
          progress: 0,
          status: "request",
          kind,
          ok: true,
          createdAt: sim.time,
          parentId,
          ...extras,
        };
        sim.packets.push(packet);
        return packet;
      },
    };
  }

  snapshot(): Snapshot {
    const nodes: Record<string, NodeSnapshot> = {};
    let held = 0;
    const cutoff = this.time - ARRIVAL_WINDOW_MS;
    const span = Math.max(1, Math.min(this.time, ARRIVAL_WINDOW_MS)) / 1000;
    for (const n of this.nodes.values()) {
      held += n.active.length + n.queue.length;
      while (n.arrivals.length && n.arrivals[0] < cutoff) n.arrivals.shift();
      const capacity = num(n.props, "capacity", 1);
      const status = behaviours[n.spec.type].describe?.(n, this.ctx);
      nodes[n.spec.id] = {
        id: n.spec.id,
        type: n.spec.type,
        down: isOffline(n),
        hidden: bool(n.props, "hidden"),
        utilization: HAS_CAPACITY.has(n.spec.type) ? Math.min(1, n.active.length / capacity) : 0,
        active: n.active.length,
        capacity,
        queued: n.queue.length,
        queueLimit: num(n.props, "queueLimit", 0),
        served: n.served,
        dropped: n.dropped,
        arrivalRate: n.arrivals.length / span,
        extra: behaviours[n.spec.type].extra?.(n, this.ctx),
        badge: status?.badge,
        badgeTone: status?.tone,
      };
    }
    const counters: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.shared)) if (typeof v === "number") counters[k] = v;
    return {
      time: this.time,
      counters,
      nodes,
      metrics: this.metrics.read(this.time, this.packets.length + held),
    };
  }
}

const ARRIVAL_WINDOW_MS = 5000;
const HAS_CAPACITY = new Set(["server", "service", "app"]);

/** Requests per second a client sends: `rps`, or `users` each polling every `pollMs`. */
export function clientRate(client: RuntimeNode): number {
  const pollMs = num(client.props, "pollMs", 0);
  if (pollMs > 0) return (num(client.props, "users", 0) * 1000) / pollMs;
  return num(client.props, "rps", 0);
}

export function edgeKey(from: string, to: string) {
  return `${from}->${to}`;
}

/** The edge a packet is on right now, as [from, to]. */
export function packetEdge(p: Packet): [string, string] {
  return p.status === "request"
    ? [p.route[p.hop], p.route[p.hop + 1]]
    : [p.route[p.hop], p.route[p.hop - 1]];
}

function splitTarget(target: ControlTarget): [string, string] {
  const dot = target.indexOf(".");
  return [target.slice(0, dot), target.slice(dot + 1)];
}
