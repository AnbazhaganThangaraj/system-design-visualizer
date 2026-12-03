import { describe, expect, it } from "vitest";
import { Simulation } from "../Simulation";
import { movedFraction } from "../routing";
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

const client = (props: Props): NodeSpec => ({
  id: "users",
  type: "client",
  label: "",
  pos: [0, 0],
  props,
});
const svc = (id: string, props: Props, y = 0): NodeSpec => ({
  id,
  type: "service",
  label: id,
  pos: [100, y],
  props: { capacity: 8, serviceMs: 100, queueLimit: 10, ...props },
});
const lb = (props: Props): NodeSpec => ({
  id: "lb",
  type: "loadBalancer",
  label: "",
  pos: [50, 0],
  props,
});

describe("sharding", () => {
  it("mod-N hashing moves most keys when a shard is added; consistent hashing moves few", () => {
    const three = ["a", "b", "c"];
    const four = ["a", "b", "c", "d"];
    expect(movedFraction("hash", three, four, 1000, 1)).toBeGreaterThan(0.6);
    expect(movedFraction("consistent", three, four, 1000, 100)).toBeLessThan(0.35);
  });

  it("range sharding with skewed keys overloads the first shard; hashing spreads it", () => {
    const make = (strategy: string) =>
      new Simulation(
        scenario(
          [
            client({ rps: 30, keys: 300, zipf: 1.2 }),
            lb({ strategy, keys: 300 }),
            svc("s1", {}, -40),
            svc("s2", {}, 0),
            svc("s3", {}, 40),
          ],
          [
            ["users", "lb"],
            ["lb", "s1"],
            ["lb", "s2"],
            ["lb", "s3"],
          ],
        ),
      );
    const range = make("range");
    const hash = make("hash");
    run(range, 10_000);
    run(hash, 10_000);
    const r = range.snapshot().nodes;
    const h = hash.snapshot().nodes;
    expect(r.s1.arrivalRate).toBeGreaterThan(r.s3.arrivalRate * 4);
    expect(h.s1.arrivalRate).toBeLessThan(h.s2.arrivalRate * 3);
  });

  it("scatter-gather reads hit every shard", () => {
    const sim = new Simulation(
      scenario(
        [
          client({ rps: 10, keys: 300 }),
          lb({ strategy: "hash", keys: 300, scatterRatio: 1 }),
          svc("s1", {}, -40),
          svc("s2", {}, 40),
        ],
        [
          ["users", "lb"],
          ["lb", "s1"],
          ["lb", "s2"],
        ],
      ),
    );
    run(sim, 10_000);
    const n = sim.snapshot().nodes;
    expect(n.s1.arrivalRate).toBeGreaterThan(8);
    expect(n.s2.arrivalRate).toBeGreaterThan(8);
    expect(sim.snapshot().metrics.successRate).toBe(1);
  });
});

describe("sessions", () => {
  const sessions = (strategy: string) =>
    new Simulation(
      scenario(
        [
          client({ rps: 10, keys: 50, zipf: 0 }),
          lb({ strategy, healthChecks: true }),
          { ...svc("a", { localSessions: true }, -30), type: "server" },
          { ...svc("b", { localSessions: true }, 30), type: "server" },
        ],
        [
          ["users", "lb"],
          ["lb", "a"],
          ["lb", "b"],
        ],
      ),
    );

  it("round robin with in-memory sessions fails often; sticky works", () => {
    const rr = sessions("round-robin");
    const sticky = sessions("sticky");
    run(rr, 10_000);
    run(sticky, 10_000);
    expect(rr.snapshot().metrics.successRate).toBeLessThan(0.85);
    expect(sticky.snapshot().metrics.successRate).toBe(1);
  });

  it("a crashed server logs its users out", () => {
    const sim = sessions("sticky");
    run(sim, 5000);
    sim.setProp("a.down", true);
    run(sim, 5000);
    expect(sim.snapshot().counters.loggedOut).toBeGreaterThan(5);
  });
});

describe("indexes and concurrency", () => {
  it("a missing index makes reads scan the table; extra indexes slow writes", () => {
    const make = (indexes: number, writeRatio = 0) =>
      new Simulation(
        scenario(
          [client({ rps: 2, writeRatio }), svc("db", { rows: 500, indexes, serviceMs: 20 })],
          [["users", "db"]],
        ),
      );
    const scan = make(0);
    const indexed = make(1);
    run(scan, 10_000);
    run(indexed, 10_000);
    expect(scan.snapshot().metrics.p50).toBeGreaterThan(indexed.snapshot().metrics.p50 + 800);
    const fewIdx = make(1, 1);
    const manyIdx = make(6, 1);
    run(fewIdx, 10_000);
    run(manyIdx, 10_000);
    expect(manyIdx.snapshot().metrics.p50).toBeGreaterThan(fewIdx.snapshot().metrics.p50 + 150);
  });

  it("concurrent writes to a hot key lose updates without locking; locks prevent it; optimistic rejects", () => {
    const make = (concurrency: string) =>
      new Simulation(
        scenario(
          [
            client({ rps: 8, keys: 3, zipf: 0, writeRatio: 1 }),
            svc("db", { concurrency, serviceMs: 400, capacity: 8 }),
          ],
          [["users", "db"]],
        ),
      );
    const none = make("none");
    const locks = make("locks");
    const opt = make("optimistic");
    for (const s of [none, locks, opt]) run(s, 10_000);
    expect(none.snapshot().counters.lostUpdates).toBeGreaterThan(10);
    expect(locks.snapshot().counters.lostUpdates ?? 0).toBe(0);
    expect(locks.snapshot().metrics.p50).toBeGreaterThan(none.snapshot().metrics.p50);
    expect(opt.snapshot().counters.conflicts).toBeGreaterThan(10);
  });
});

describe("replication failover", () => {
  const repl = (replication: string) =>
    new Simulation(
      scenario(
        [
          client({ rps: 10, keys: 100, zipf: 0, writeRatio: 0.5 }),
          lb({ primary: "p", autoFailover: true, failoverMs: 2000, healthChecks: true }),
          svc("p", { replication, syncWaitMs: 300 }, -30),
          svc("r", { replicaOf: "p", lagMs: 1500 }, 30),
        ],
        [
          ["users", "lb"],
          ["lb", "p"],
          ["lb", "r"],
        ],
      ),
    );

  it("async loses recent writes on a crash, sync doesn't; a replica is promoted", () => {
    const a = repl("async");
    const s = repl("sync");
    for (const sim of [a, s]) {
      run(sim, 5000);
      sim.setProp("p.down", true);
      run(sim, 5000);
    }
    expect(a.snapshot().counters.lostWrites).toBeGreaterThan(0);
    expect(s.snapshot().counters.lostWrites ?? 0).toBe(0);
    expect(a.getProp("lb.primary")).toBe("r");
    expect(a.snapshot().counters.promotions).toBe(1);
  });

  it("sync replication makes writes slower", () => {
    const a = repl("async");
    const s = repl("sync");
    run(a, 8000);
    run(s, 8000);
    expect(s.snapshot().metrics.p95).toBeGreaterThan(a.snapshot().metrics.p95 + 200);
  });
});

describe("autoscaling", () => {
  it("adds servers under load and removes them when quiet", () => {
    const sim = new Simulation(
      scenario(
        [
          client({ rps: 40 }),
          lb({ autoscale: true, minServers: 1, maxServers: 4, cooldownMs: 2000, bootMs: 2000 }),
          { ...svc("a", { capacity: 4, serviceMs: 300 }, -60), type: "server" },
          { ...svc("b", { capacity: 4, serviceMs: 300, hidden: true }, -20), type: "server" },
          { ...svc("c", { capacity: 4, serviceMs: 300, hidden: true }, 20), type: "server" },
          { ...svc("d", { capacity: 4, serviceMs: 300, hidden: true }, 60), type: "server" },
        ],
        [
          ["users", "lb"],
          ["lb", "a"],
          ["lb", "b"],
          ["lb", "c"],
          ["lb", "d"],
        ],
      ),
    );
    run(sim, 20_000);
    expect(sim.snapshot().nodes.lb.extra!.serving).toBeGreaterThanOrEqual(3);
    sim.setProp("users.rps", 2);
    run(sim, 30_000);
    expect(sim.snapshot().nodes.lb.extra!.serving).toBe(1);
  });
});

describe("cache staleness and pub/sub", () => {
  it("without invalidation the cache serves stale data after writes", () => {
    const make = (invalidation: string) =>
      new Simulation(
        scenario(
          [
            client({ rps: 20, keys: 20, zipf: 0, writeRatio: 0.2 }),
            {
              id: "c",
              type: "cache",
              label: "",
              pos: [50, 0],
              props: { enabled: true, size: 50, ttlMs: 30_000, invalidation },
            },
            svc("db", { capacity: 20 }),
          ],
          [
            ["users", "c"],
            ["c", "db"],
          ],
        ),
      );
    const none = make("none");
    const del = make("delete");
    run(none, 15_000);
    run(del, 15_000);
    expect(none.snapshot().metrics.staleRate).toBeGreaterThan(0.2);
    expect(del.snapshot().metrics.staleRate).toBeLessThan(0.05);
  });

  it("a topic gives every subscriber its own copy; a slow one lags alone; a late one replays", () => {
    const sim = new Simulation(
      scenario(
        [
          client({ rps: 5 }),
          {
            id: "t",
            type: "queue",
            label: "",
            pos: [50, 0],
            props: { fanout: true, queueLimit: 500, retention: 100, replay: true },
          },
          svc("fast", { capacity: 4, serviceMs: 100 }, -30),
          svc("slow", { capacity: 1, serviceMs: 400 }, 0),
          svc("late", { capacity: 8, serviceMs: 50, hidden: true }, 30),
        ],
        [
          ["users", "t"],
          ["t", "fast"],
          ["t", "slow"],
          ["t", "late"],
        ],
      ),
    );
    run(sim, 10_000);
    let x = sim.snapshot().nodes.t.extra!;
    expect(x["lag:fast"]).toBeLessThan(3);
    expect(x["lag:slow"]).toBeGreaterThan(10);
    sim.setProp("late.hidden", false);
    run(sim, 100);
    x = sim.snapshot().nodes.t.extra!;
    expect(x["lag:late"]).toBeGreaterThan(20);
  });
});
