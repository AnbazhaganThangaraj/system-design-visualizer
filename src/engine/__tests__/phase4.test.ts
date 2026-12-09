import { describe, expect, it } from "vitest";
import { Simulation } from "../Simulation";
import type { NodeSpec, Props, Scenario } from "../types";

function run(sim: Simulation, ms: number) {
  for (let t = 0; t < ms; t += 16) sim.step(16);
}

const scenario = (nodes: NodeSpec[], edges: [string, string][]): Scenario => ({
  id: "t",
  title: "",
  summary: "",
  nodes,
  edges,
  controls: [],
  steps: [],
});
const node = (id: string, type: NodeSpec["type"], props: Props, y = 0): NodeSpec => ({
  id,
  type,
  label: id,
  pos: [100, y],
  props,
});

describe("consensus quorum", () => {
  const cluster = () =>
    new Simulation(
      scenario(
        [
          node("users", "client", { rps: 10, keys: 100, zipf: 0, writeRatio: 0.5 }),
          node("lb", "loadBalancer", {
            primary: "a",
            quorum: true,
            autoFailover: true,
            failoverMs: 1000,
            healthChecks: true,
          }),
          node(
            "a",
            "service",
            { capacity: 10, serviceMs: 50, replication: "sync", syncWaitMs: 100 },
            -60,
          ),
          node("b", "service", { capacity: 10, serviceMs: 50, replicaOf: "a" }, -20),
          node("c", "service", { capacity: 10, serviceMs: 50, replicaOf: "a" }, 20),
          node("d", "service", { capacity: 10, serviceMs: 50, replicaOf: "a" }, 60),
          node("e", "service", { capacity: 10, serviceMs: 50, replicaOf: "a" }, 100),
        ],
        [
          ["users", "lb"],
          ["lb", "a"],
          ["lb", "b"],
          ["lb", "c"],
          ["lb", "d"],
          ["lb", "e"],
        ],
      ),
    );

  it("elects a new leader when the leader dies, if a majority is alive", () => {
    const sim = cluster();
    run(sim, 3000);
    sim.setProp("a.down", true);
    run(sim, 5000);
    expect(sim.getProp("lb.primary")).not.toBe("a");
    expect(sim.snapshot().metrics.successRate).toBeGreaterThan(0.85);
  });

  it("refuses writes without a majority", () => {
    const sim = cluster();
    run(sim, 2000);
    sim.setProp("c.down", true);
    sim.setProp("d.down", true);
    sim.setProp("e.down", true);
    run(sim, 5000);
    expect(sim.snapshot().counters.noQuorum).toBeGreaterThan(10);
    expect(sim.snapshot().nodes.lb.extra!.quorum).toBe(0);
  });
});

describe("deployments", () => {
  const fleet = (lb: Props, versions = [1, 1, 1, 1]) =>
    new Simulation(
      scenario(
        [
          node("users", "client", { rps: 10 }),
          node("lb", "loadBalancer", { healthChecks: true, v2FailRate: 0.5, ...lb }),
          ...versions.map((v, i) =>
            node(
              `s${i}`,
              "server",
              { capacity: 6, serviceMs: 100, version: v, color: i < 2 ? "blue" : "green" },
              i * 40,
            ),
          ),
        ],
        [["users", "lb"], ...versions.map((_, i) => ["lb", `s${i}`] as [string, string])],
      ),
    );

  it("a rolling deploy moves every server to the new version, one at a time", () => {
    const sim = fleet({ rolloutTo: 2, rolloutStepMs: 500, restartMs: 500, v2FailRate: 0 });
    run(sim, 1200);
    const midway = sim.snapshot().nodes.lb.extra!.v2;
    expect(midway).toBeGreaterThanOrEqual(1);
    expect(midway).toBeLessThan(4);
    run(sim, 6000);
    expect(sim.snapshot().nodes.lb.extra!.v2).toBe(4);
  });

  it("a canary sends only a small share of traffic to the buggy version", () => {
    const sim = fleet({ canaryPercent: 0.1 }, [1, 1, 1, 2]);
    run(sim, 15_000);
    const err = 1 - sim.snapshot().metrics.successRate;
    expect(err).toBeGreaterThan(0.01);
    expect(err).toBeLessThan(0.12);
  });

  it("blue-green routes only to the active colour", () => {
    const sim = fleet({ activeColor: "blue" }, [1, 1, 2, 2]);
    run(sim, 8000);
    const n = sim.snapshot().nodes;
    expect(n.s2.arrivalRate).toBe(0);
    expect(n.s0.arrivalRate).toBeGreaterThan(3);
  });
});

describe("auth, flags, TLS, WAF", () => {
  const api = (app: Props) =>
    new Simulation(
      scenario(
        [
          node("users", "client", { rps: 8 }),
          node("attacker", "client", { rps: 2 }, 40),
          node("api", "app", { capacity: 20, workMs: 20, revokedClient: "attacker", ...app }),
          node("store", "service", { capacity: 10, serviceMs: 50 }, 80),
        ],
        [
          ["users", "api"],
          ["attacker", "api"],
          ["api", "store"],
        ],
      ),
    );

  it("sessions block a revoked token at once; JWTs only after they expire", () => {
    const session = api({ auth: "session" });
    const jwt = api({ auth: "jwt", tokenTtlMs: 60_000 });
    for (const s of [session, jwt]) s.setProp("api.revoked", true);
    run(session, 8000);
    run(jwt, 8000);
    expect(session.snapshot().metrics.byOrigin.attacker.successRate).toBe(0);
    expect(jwt.snapshot().metrics.byOrigin.attacker.successRate).toBe(1);
    expect(jwt.snapshot().nodes.store.arrivalRate).toBe(0);
    const shortJwt = api({ auth: "jwt", tokenTtlMs: 2000 });
    shortJwt.setProp("api.revoked", true);
    run(shortJwt, 14_000);
    expect(shortJwt.snapshot().metrics.byOrigin.attacker.successRate).toBe(0);
  });

  it("a feature flag exposes only its share of traffic to the new code", () => {
    const sim = api({ callTarget: "none", flagPercent: 0.2, flagFailRate: 1 });
    run(sim, 10_000);
    const ok = sim.snapshot().metrics.byOrigin.users.successRate;
    expect(ok).toBeGreaterThan(0.7);
    expect(ok).toBeLessThan(0.9);
  });

  it("TLS handshakes add latency unless connections are reused", () => {
    const make = (handshakeRatio: number) =>
      new Simulation(
        scenario(
          [
            node("users", "client", { rps: 5 }),
            node("lb", "service", {
              capacity: 20,
              serviceMs: 10,
              handshakeRatio,
              handshakeMs: 300,
            }),
          ],
          [["users", "lb"]],
        ),
      );
    const fresh = make(1);
    const reused = make(0.05);
    run(fresh, 8000);
    run(reused, 8000);
    expect(fresh.snapshot().metrics.p50).toBeGreaterThan(reused.snapshot().metrics.p50 + 250);
  });

  it("per-IP limits stop one IP but not a botnet; a WAF catches the botnet", () => {
    const make = (botKeys: number, rl: Props) =>
      new Simulation(
        scenario(
          [
            node("users", "client", { rps: 5, keys: 500, zipf: 0 }),
            node("bot", "client", { rps: 30, keys: botKeys, zipf: 0 }, 40),
            node("edge", "rateLimiter", {
              enabled: true,
              keyBy: "ip",
              limitRps: 2,
              burst: 4,
              botClient: "bot",
              ...rl,
            }),
            node("origin", "service", { capacity: 50, serviceMs: 50, queueLimit: 50 }, 80),
          ],
          [
            ["users", "edge"],
            ["bot", "edge"],
            ["edge", "origin"],
          ],
        ),
      );
    const oneIp = make(1, {});
    const botnet = make(5000, {});
    const waf = make(5000, { waf: true, wafDetectRate: 0.95 });
    for (const s of [oneIp, botnet, waf]) run(s, 10_000);
    expect(oneIp.snapshot().metrics.byOrigin.bot.successRate).toBeLessThan(0.15);
    expect(botnet.snapshot().metrics.byOrigin.bot.successRate).toBeGreaterThan(0.9);
    expect(waf.snapshot().metrics.byOrigin.bot.successRate).toBeLessThan(0.1);
  });

  it("records how long requests spend in each node", () => {
    const sim = api({ auth: "session" });
    run(sim, 5000);
    expect(sim.snapshot().nodes.store.extra!.p50Ms).toBeGreaterThanOrEqual(50);
    expect(sim.snapshot().nodes.api.extra!.p50Ms).toBeGreaterThan(
      sim.snapshot().nodes.store.extra!.p50Ms,
    );
  });
});

describe("API design: duplicates and response size", () => {
  const scenario = (props: Props): Scenario => ({
    id: "api",
    title: "api",
    summary: "",
    controls: [],
    steps: [],
    nodes: [
      {
        id: "c",
        type: "client" as const,
        label: "c",
        pos: [0, 0] as [number, number],
        props: { rps: 10, keys: 500, writeRatio: 0.5 },
      },
      {
        id: "api",
        type: "app" as const,
        label: "api",
        pos: [100, 0] as [number, number],
        props: { capacity: 40, workMs: 10, timeoutMs: 500, retries: 2, backoffMs: 50 },
      },
      {
        id: "db",
        type: "service" as const,
        label: "db",
        pos: [200, 0] as [number, number],
        props: {
          capacity: 20,
          serviceMs: 50,
          queueLimit: 50,
          slowRate: 0.3,
          slowMs: 1500,
          trackDuplicates: true,
          ...props,
        },
      },
    ],
    edges: [
      ["c", "api"],
      ["api", "db"],
    ] as [string, string][],
  });
  const run = (props: Props) => {
    const sim = new Simulation(scenario(props));
    for (let t = 0; t < 15_000; t += 16) sim.step(16);
    return sim.snapshot();
  };

  it("retried writes that already succeeded count as duplicates", () => {
    expect(run({}).counters.duplicates ?? 0).toBeGreaterThan(0);
  });

  it("idempotency keys stop duplicates", () => {
    const snap = run({ idempotencyKeys: true });
    expect(snap.counters.duplicates ?? 0).toBe(0);
    expect(snap.counters.deduped ?? 0).toBeGreaterThan(0);
  });

  it("big list responses take longer", () => {
    const fast = run({ slowRate: 0, itemsPerResponse: 50, msPerItem: 1 });
    const slow = run({ slowRate: 0, itemsPerResponse: 2000, msPerItem: 1 });
    expect(slow.metrics.p50).toBeGreaterThan(fast.metrics.p50 + 500);
  });
});

describe("content-based routing", () => {
  const scenario = (down: boolean): Scenario => ({
    id: "r",
    title: "r",
    summary: "",
    controls: [],
    steps: [],
    nodes: [
      { id: "a", type: "client", label: "a", pos: [0, 0], props: { rps: 10 } },
      { id: "b", type: "client", label: "b", pos: [0, 100], props: { rps: 10 } },
      {
        id: "hub",
        type: "loadBalancer",
        label: "hub",
        pos: [100, 50],
        props: { healthChecks: true, routes: "a:r1,b:r2", fallbacks: "r1:r3" },
      },
      {
        id: "r1",
        type: "service",
        label: "r1",
        pos: [200, 0],
        props: { capacity: 10, serviceMs: 50, down },
      },
      {
        id: "r2",
        type: "service",
        label: "r2",
        pos: [200, 100],
        props: { capacity: 10, serviceMs: 50 },
      },
      {
        id: "r3",
        type: "service",
        label: "r3",
        pos: [200, 200],
        props: { capacity: 10, serviceMs: 50 },
      },
    ],
    edges: [
      ["a", "hub"],
      ["b", "hub"],
      ["hub", "r1"],
      ["hub", "r2"],
      ["hub", "r3"],
    ],
  });
  const run = (down: boolean) => {
    const sim = new Simulation(scenario(down));
    for (let t = 0; t < 8000; t += 16) sim.step(16);
    return sim.snapshot();
  };
  it("sends each client to its route", () => {
    const s = run(false);
    expect(s.nodes.r1.arrivalRate).toBeGreaterThan(5);
    expect(s.nodes.r2.arrivalRate).toBeGreaterThan(5);
    expect(s.nodes.r3.arrivalRate).toBe(0);
  });
  it("fails over to the fallback when the route is down", () => {
    const s = run(true);
    expect(s.nodes.r3.arrivalRate).toBeGreaterThan(5);
    expect(s.counters.rerouted ?? 0).toBeGreaterThan(0);
  });
});
