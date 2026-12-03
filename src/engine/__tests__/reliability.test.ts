import { describe, expect, it } from "vitest";
import { Simulation } from "../Simulation";
import type { Props, Scenario } from "../types";

function run(sim: Simulation, ms: number) {
  for (let t = 0; t < ms; t += 16) sim.step(16);
}

const checkout = (order: Props, payments: Props, rps = 10): Scenario => ({
  id: "t-checkout",
  title: "",
  summary: "",
  nodes: [
    { id: "users", type: "client", label: "Users", pos: [0, 0], props: { rps } },
    {
      id: "order",
      type: "app",
      label: "Order",
      pos: [50, 0],
      props: { capacity: 20, queueLimit: 10, workMs: 20, ...order },
    },
    {
      id: "payments",
      type: "service",
      label: "Payments",
      pos: [100, 0],
      props: { capacity: 20, queueLimit: 20, serviceMs: 150, ...payments },
    },
  ],
  edges: [
    ["users", "order"],
    ["order", "payments"],
  ],
  controls: [],
  steps: [],
});

describe("app node: timeouts, retries, breaker", () => {
  it("passes downstream results through to users", () => {
    const sim = new Simulation(checkout({}, {}));
    run(sim, 10_000);
    const m = sim.snapshot().metrics;
    expect(m.successRate).toBe(1);
    expect(m.throughput).toBeGreaterThan(7);
  });

  it("a slow dependency without a timeout exhausts the thread pool", () => {
    const sim = new Simulation(checkout({}, { slowRate: 1, slowMs: 5000 }, 15));
    run(sim, 15_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.order.active).toBe(20);
    expect(metrics.successRate).toBeLessThan(0.3);
  });

  it("a timeout frees threads and fails fast", () => {
    const sim = new Simulation(
      checkout({ timeoutMs: 600 }, { slowRate: 0.3, slowMs: 5000, capacity: 80 }, 15),
    );
    run(sim, 15_000);
    const { metrics, nodes } = sim.snapshot();
    expect(nodes.order.active).toBeLessThan(20);
    expect(metrics.successRate).toBeGreaterThan(0.55);
    expect(metrics.successRate).toBeLessThan(0.85);
  });

  it("one retry turns most random blips into successes", () => {
    const sim = new Simulation(
      checkout({ timeoutMs: 600, retries: 1 }, { slowRate: 0.3, slowMs: 5000, capacity: 80 }, 15),
    );
    run(sim, 15_000);
    expect(sim.snapshot().metrics.successRate).toBeGreaterThan(0.85);
  });

  it("retries multiply load on a struggling dependency", () => {
    const base = new Simulation(checkout({ timeoutMs: 600 }, { failRate: 0.6 }, 15));
    const storm = new Simulation(checkout({ timeoutMs: 600, retries: 3 }, { failRate: 0.6 }, 15));
    run(base, 10_000);
    run(storm, 10_000);
    expect(storm.snapshot().nodes.payments.arrivalRate).toBeGreaterThan(
      base.snapshot().nodes.payments.arrivalRate * 1.8,
    );
  });

  it("the circuit breaker opens and sheds load from a failing dependency", () => {
    const sim = new Simulation(
      checkout({ timeoutMs: 600, breaker: true, breakerCooldownMs: 3000 }, { failRate: 0.9 }, 15),
    );
    run(sim, 10_000);
    const { nodes } = sim.snapshot();
    expect(["breaker OPEN", "breaker half-open"]).toContain(nodes.order.badge);
    expect(nodes.payments.arrivalRate).toBeLessThan(5);
  });

  it("the breaker closes again once the dependency recovers", () => {
    const sim = new Simulation(
      checkout({ timeoutMs: 600, breaker: true, breakerCooldownMs: 1000 }, { failRate: 0.9 }, 15),
    );
    run(sim, 6000);
    sim.setProp("payments.failRate", 0);
    run(sim, 8000);
    expect(sim.snapshot().nodes.order.badge).toBe("breaker closed");
  });
});

describe("rate limiter", () => {
  const limited = (props: Props): Scenario => ({
    id: "t-rl",
    title: "",
    summary: "",
    nodes: [
      { id: "users", type: "client", label: "Users", pos: [0, 0], props: { rps: 4 } },
      { id: "bot", type: "client", label: "Bot", pos: [0, 40], props: { rps: 30 } },
      { id: "rl", type: "rateLimiter", label: "Limiter", pos: [50, 20], props },
      {
        id: "api",
        type: "server",
        label: "API",
        pos: [100, 20],
        props: { capacity: 40, serviceMs: 100, queueLimit: 10 },
      },
    ],
    edges: [
      ["users", "rl"],
      ["bot", "rl"],
      ["rl", "api"],
    ],
    controls: [],
    steps: [],
  });

  it("off: everything passes", () => {
    const sim = new Simulation(limited({ enabled: false }));
    run(sim, 10_000);
    expect(sim.snapshot().metrics.successRate).toBe(1);
  });

  it("shared limit: the bot uses up tokens and real users get 429s", () => {
    const sim = new Simulation(
      limited({ enabled: true, limitRps: 10, burst: 10, perClient: false }),
    );
    run(sim, 10_000);
    expect(sim.snapshot().metrics.byOrigin.users.successRate).toBeLessThan(0.6);
  });

  it("per-client limit: users are fine, the bot is throttled", () => {
    const sim = new Simulation(limited({ enabled: true, limitRps: 6, burst: 6, perClient: true }));
    run(sim, 10_000);
    const by = sim.snapshot().metrics.byOrigin;
    expect(by.users.successRate).toBeGreaterThan(0.95);
    expect(by.bot.successRate).toBeLessThan(0.35);
  });
});

describe("health-check failover", () => {
  const zones = (lb: Props): Scenario => ({
    id: "t-hc",
    title: "",
    summary: "",
    nodes: [
      { id: "users", type: "client", label: "Users", pos: [0, 0], props: { rps: 10 } },
      { id: "lb", type: "loadBalancer", label: "LB", pos: [100, 0], props: lb },
      {
        id: "a",
        type: "server",
        label: "A",
        pos: [200, -50],
        props: { capacity: 8, serviceMs: 100 },
      },
      {
        id: "b",
        type: "server",
        label: "B",
        pos: [200, 50],
        props: { capacity: 8, serviceMs: 100 },
      },
    ],
    edges: [
      ["users", "lb"],
      ["lb", "a"],
      ["lb", "b"],
    ],
    controls: [],
    steps: [],
  });

  it("removes a dead server only after missed checks, then errors stop", () => {
    const sim = new Simulation(
      zones({
        strategy: "round-robin",
        healthChecks: true,
        healthCheckMs: 1000,
        unhealthyAfter: 2,
      }),
    );
    run(sim, 3000);
    sim.setProp("a.down", true);
    run(sim, 1000);
    expect(sim.snapshot().nodes.lb.badge).toBe("2/2 in rotation"); // not detected yet
    run(sim, 3000);
    expect(sim.snapshot().nodes.lb.badge).toBe("1/2 in rotation");
    const droppedAtDetection = sim.snapshot().nodes.a.dropped;
    expect(droppedAtDetection).toBeGreaterThan(0);
    run(sim, 5000);
    expect(sim.snapshot().nodes.a.dropped).toBe(droppedAtDetection);
  });

  it("puts a recovered server back in rotation", () => {
    const sim = new Simulation(
      zones({ strategy: "round-robin", healthChecks: true, healthCheckMs: 500, unhealthyAfter: 2 }),
    );
    sim.setProp("a.down", true);
    run(sim, 4000);
    expect(sim.snapshot().nodes.lb.badge).toBe("1/2 in rotation");
    sim.setProp("a.down", false);
    run(sim, 2000);
    expect(sim.snapshot().nodes.lb.badge).toBe("2/2 in rotation");
  });
});
