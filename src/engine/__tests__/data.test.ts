import { describe, expect, it } from "vitest";
import { Simulation } from "../Simulation";
import { createRng } from "../rng";
import { sampleKey } from "../keys";
import type { Props, Scenario } from "../types";

function run(sim: Simulation, ms: number) {
  for (let t = 0; t < ms; t += 16) sim.step(16);
}

describe("zipf keys", () => {
  it("makes low keys far more popular than high ones", () => {
    const rng = createRng(1);
    const counts = new Array(100).fill(0);
    for (let i = 0; i < 20_000; i++) counts[sampleKey(rng, 100, 1)]++;
    expect(counts[0]).toBeGreaterThan(counts[50] * 20);
  });
});

const cached = (cacheProps: Props, rps = 20): Scenario => ({
  id: "t-cache",
  title: "",
  summary: "",
  nodes: [
    {
      id: "users",
      type: "client",
      label: "Users",
      pos: [0, 0],
      props: { rps, keys: 1000, zipf: 1.1 },
    },
    { id: "cache", type: "cache", label: "Cache", pos: [50, 0], props: cacheProps },
    {
      id: "db",
      type: "service",
      label: "DB",
      pos: [100, 0],
      props: { capacity: 4, serviceMs: 300, queueLimit: 10 },
    },
  ],
  edges: [
    ["users", "cache"],
    ["cache", "db"],
  ],
  controls: [],
  steps: [],
});

describe("cache", () => {
  it("off: every request reaches the database", () => {
    const sim = new Simulation(cached({ enabled: false }));
    run(sim, 10_000);
    const { nodes } = sim.snapshot();
    expect(nodes.db.arrivalRate).toBeGreaterThan(15);
    expect(nodes.cache.badge).toBe("cache off");
  });

  it("on: popular keys hit, database load drops, users stop failing", () => {
    const off = new Simulation(cached({ enabled: false }));
    const on = new Simulation(cached({ enabled: true, size: 100, ttlMs: 30_000 }));
    run(off, 20_000);
    run(on, 20_000);
    const offSnap = off.snapshot();
    const onSnap = on.snapshot();
    expect(onSnap.nodes.cache.extra!.hitRate).toBeGreaterThan(0.5);
    expect(onSnap.nodes.db.arrivalRate).toBeLessThan(offSnap.nodes.db.arrivalRate / 2);
    expect(onSnap.metrics.successRate).toBeGreaterThan(offSnap.metrics.successRate);
  });

  it("a smaller cache or shorter TTL hits less often", () => {
    const big = new Simulation(cached({ enabled: true, size: 200, ttlMs: 30_000 }));
    const small = new Simulation(cached({ enabled: true, size: 10, ttlMs: 30_000 }));
    const shortTtl = new Simulation(cached({ enabled: true, size: 200, ttlMs: 500 }));
    for (const s of [big, small, shortTtl]) run(s, 20_000);
    const hr = (s: Simulation) => s.snapshot().nodes.cache.extra!.hitRate;
    expect(hr(small)).toBeLessThan(hr(big));
    expect(hr(shortTtl)).toBeLessThan(hr(big));
  });

  it("restarting the cache empties it", () => {
    const sim = new Simulation(cached({ enabled: true, size: 100, ttlMs: 30_000 }));
    run(sim, 10_000);
    expect(sim.snapshot().nodes.cache.extra!.entries).toBeGreaterThan(10);
    sim.setProp("cache.down", true);
    sim.setProp("cache.down", false);
    expect(sim.snapshot().nodes.cache.extra!.entries).toBe(0);
  });
});

const queued = (rps: number, workerProps: Props = {}, queueProps: Props = {}): Scenario => ({
  id: "t-queue",
  title: "",
  summary: "",
  nodes: [
    { id: "orders", type: "client", label: "Orders", pos: [0, 0], props: { rps } },
    {
      id: "q",
      type: "queue",
      label: "Queue",
      pos: [50, 0],
      props: { queueLimit: 200, maxRetries: 3, ...queueProps },
    },
    {
      id: "w1",
      type: "service",
      label: "W1",
      pos: [100, -20],
      props: { capacity: 2, serviceMs: 400, queueLimit: 0, ...workerProps },
    },
    {
      id: "w2",
      type: "service",
      label: "W2",
      pos: [100, 20],
      props: { capacity: 2, serviceMs: 400, queueLimit: 0, ...workerProps },
    },
  ],
  edges: [
    ["orders", "q"],
    ["q", "w1"],
    ["q", "w2"],
  ],
  controls: [],
  steps: [],
});

describe("queue", () => {
  it("acks producers instantly and workers keep up with normal traffic", () => {
    const sim = new Simulation(queued(5));
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(metrics.successRate).toBe(1);
    expect(metrics.p95).toBeLessThan(250); // just the trip to the queue and back
    expect(nodes.q.extra!.depth).toBeLessThan(5);
    expect(nodes.q.extra!.processedPerSec).toBeGreaterThan(3.5);
  });

  it("a spike builds a backlog instead of errors", () => {
    const sim = new Simulation(queued(20));
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(metrics.successRate).toBe(1);
    expect(nodes.q.extra!.depth).toBeGreaterThan(50);
    expect(nodes.q.extra!.oldestMs).toBeGreaterThan(2000);
  });

  it("a full queue pushes back with 503s", () => {
    const sim = new Simulation(queued(30, {}, { queueLimit: 20 }));
    run(sim, 10_000);
    expect(sim.snapshot().metrics.successRate).toBeLessThan(0.6);
  });

  it("failed deliveries are retried, then dead-lettered", () => {
    const sim = new Simulation(queued(4, { failRate: 0.5 }, { maxRetries: 1 }));
    run(sim, 20_000);
    const q = sim.snapshot().nodes.q;
    expect(q.extra!.deadLetters).toBeGreaterThan(3);
    expect(q.served).toBeGreaterThan(q.extra!.deadLetters);
  });
});

const replicated = (lb: Props, lagMs: number): Scenario => ({
  id: "t-repl",
  title: "",
  summary: "",
  nodes: [
    {
      id: "users",
      type: "client",
      label: "Users",
      pos: [0, 0],
      props: { rps: 20, keys: 20, zipf: 0, writeRatio: 0.2 },
    },
    {
      id: "router",
      type: "loadBalancer",
      label: "Router",
      pos: [50, 0],
      props: { primary: "primary", ...lb },
    },
    {
      id: "primary",
      type: "service",
      label: "Primary",
      pos: [100, -30],
      props: { capacity: 20, serviceMs: 100 },
    },
    {
      id: "r1",
      type: "service",
      label: "R1",
      pos: [100, 30],
      props: { capacity: 20, serviceMs: 100, replicaOf: "primary", lagMs },
    },
  ],
  edges: [
    ["users", "router"],
    ["router", "primary"],
    ["router", "r1"],
  ],
  controls: [],
  steps: [],
});

describe("replication", () => {
  it("sends writes to the primary and reads to the replica", () => {
    const sim = new Simulation(replicated({}, 0));
    run(sim, 10_000);
    const { nodes } = sim.snapshot();
    expect(nodes.primary.arrivalRate).toBeGreaterThan(2);
    expect(nodes.primary.arrivalRate).toBeLessThan(6);
    expect(nodes.r1.arrivalRate).toBeGreaterThan(13);
  });

  it("lag makes some reads stale", () => {
    const none = new Simulation(replicated({}, 0));
    const lagged = new Simulation(replicated({}, 3000));
    run(none, 15_000);
    run(lagged, 15_000);
    expect(none.snapshot().metrics.staleRate).toBe(0);
    expect(lagged.snapshot().metrics.staleRate).toBeGreaterThan(0.1);
  });

  it("reading recently written keys from the primary removes stale reads", () => {
    const sim = new Simulation(replicated({ stickyAfterWriteMs: 4000 }, 3000));
    run(sim, 15_000);
    expect(sim.snapshot().metrics.staleRate).toBe(0);
  });
});
