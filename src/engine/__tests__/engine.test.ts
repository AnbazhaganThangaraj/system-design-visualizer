import { describe, expect, it } from "vitest";
import { Simulation } from "../Simulation";
import { percentile, MetricsRecorder } from "../metrics";
import { pickTarget } from "../routing";
import { createRng } from "../rng";
import type { Scenario } from "../types";

function run(sim: Simulation, ms: number) {
  for (let t = 0; t < ms; t += 16) sim.step(16);
}

const single = (rps: number, capacity = 2, serviceMs = 200): Scenario => ({
  id: "t-single",
  title: "",
  summary: "",
  nodes: [
    { id: "client", type: "client", label: "Client", pos: [0, 0], props: { rps } },
    {
      id: "s1",
      type: "server",
      label: "Server",
      pos: [100, 0],
      props: { capacity, serviceMs, queueLimit: 5 },
    },
  ],
  edges: [["client", "s1"]],
  controls: [],
  steps: [],
});

const balanced = (strategy: string, healthChecks: boolean): Scenario => ({
  id: "t-lb",
  title: "",
  summary: "",
  nodes: [
    { id: "client", type: "client", label: "Client", pos: [0, 0], props: { rps: 10 } },
    {
      id: "lb",
      type: "loadBalancer",
      label: "LB",
      pos: [100, 0],
      props: { strategy, healthChecks },
    },
    {
      id: "s1",
      type: "server",
      label: "S1",
      pos: [200, -50],
      props: { capacity: 8, serviceMs: 100 },
    },
    {
      id: "s2",
      type: "server",
      label: "S2",
      pos: [200, 50],
      props: { capacity: 8, serviceMs: 100 },
    },
  ],
  edges: [
    ["client", "lb"],
    ["lb", "s1"],
    ["lb", "s2"],
  ],
  controls: [],
  steps: [],
});

describe("rng", () => {
  it("is deterministic for a seed", () => {
    const a = createRng(7);
    const b = createRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("routing", () => {
  it("round-robin cycles through candidates", () => {
    const state = { rrIndex: 0 };
    const c = [
      { id: "a", load: 0 },
      { id: "b", load: 0 },
    ];
    const picks = [1, 2, 3, 4].map(() => pickTarget("round-robin", c, state, Math.random));
    expect(picks).toEqual(["a", "b", "a", "b"]);
  });

  it("least-connections picks the least loaded", () => {
    const c = [
      { id: "a", load: 3 },
      { id: "b", load: 1 },
      { id: "c", load: 2 },
    ];
    expect(pickTarget("least-connections", c, { rrIndex: 0 }, Math.random)).toBe("b");
  });

  it("returns null with no candidates", () => {
    expect(pickTarget("round-robin", [], { rrIndex: 0 }, Math.random)).toBeNull();
  });
});

describe("metrics", () => {
  it("computes percentiles", () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(sorted, 50)).toBe(50);
    expect(percentile(sorted, 95)).toBe(95);
    expect(percentile([], 95)).toBe(0);
  });

  it("drops samples outside the window", () => {
    const m = new MetricsRecorder(1000);
    m.recordCompletion(0, 100);
    m.recordCompletion(1500, 300);
    const r = m.read(2000, 0);
    expect(r.p50).toBe(300);
    expect(r.throughput).toBeCloseTo(1, 5);
  });
});

describe("simulation", () => {
  it("serves light traffic with no errors", () => {
    const sim = new Simulation(single(2));
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.s1.served).toBeGreaterThan(10);
    expect(metrics.errorRate).toBe(0);
    // Latency = 2 trips of 200 ms (100 px × 2 ms) + 200 ms service.
    expect(metrics.p50).toBeGreaterThanOrEqual(580);
    expect(metrics.p50).toBeLessThan(700);
  });

  it("queues and then drops when overloaded", () => {
    const sim = new Simulation(single(40, 1, 300));
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.s1.dropped).toBeGreaterThan(0);
    expect(metrics.errorRate).toBeGreaterThan(0.5);
    // One slot at 300 ms caps throughput near 3.3 req/s.
    expect(metrics.throughput).toBeLessThan(4);
  });

  it("vertical scaling (more capacity) removes errors", () => {
    const sim = new Simulation(single(10, 1, 300));
    sim.setProp("s1.capacity", 8);
    run(sim, 10_000);
    expect(sim.snapshot().metrics.errorRate).toBe(0);
  });

  it("round-robin spreads load evenly", () => {
    const sim = new Simulation(balanced("round-robin", true));
    run(sim, 20_000);
    const { s1, s2 } = sim.snapshot().nodes;
    expect(Math.abs(s1.served - s2.served)).toBeLessThanOrEqual(2);
  });

  it("without health checks, a dead server causes errors", () => {
    const sim = new Simulation(balanced("round-robin", false));
    sim.setProp("s2.down", true);
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.s2.dropped).toBeGreaterThan(0);
    expect(metrics.errorRate).toBeGreaterThan(0.3);
  });

  it("with health checks, traffic fails over to the healthy server", () => {
    const sim = new Simulation(balanced("round-robin", true));
    sim.setProp("s2.down", true);
    run(sim, 10_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.s2.served).toBe(0);
    expect(metrics.errorRate).toBe(0);
  });

  it("reset restores the original props", () => {
    const sim = new Simulation(single(2));
    sim.setProp("client.rps", 30);
    run(sim, 2000);
    sim.reset();
    expect(sim.time).toBe(0);
    expect(sim.getProp("client.rps")).toBe(2);
    expect(sim.packets).toHaveLength(0);
  });

  it("is deterministic for the same seed", () => {
    const a = new Simulation(single(8), { seed: 1 });
    const b = new Simulation(single(8), { seed: 1 });
    run(a, 5000);
    run(b, 5000);
    expect(a.snapshot()).toEqual(b.snapshot());
  });
});
