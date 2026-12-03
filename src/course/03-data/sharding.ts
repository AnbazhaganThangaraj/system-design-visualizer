import { extraNum, hottest, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

const shard = { capacity: 6, serviceMs: 200, queueLimit: 10 };

export const sharding: Lesson = {
  id: "sharding",
  moduleId: "03-data",
  title: "Sharding",
  summary: "Split data across machines by key, avoid hot shards, and see what resharding costs.",
  promise:
    "Split data across machines by key, avoid hot shards, and see what adding a shard costs.",
  minutes: 9,
  level: "intermediate",
  objectives: [
    { id: "split", text: "Splitting data by key across shards" },
    { id: "hot", text: "Range vs hash sharding, and hot shards" },
    { id: "reshard", text: "Why adding a shard with mod-N hashing moves most data" },
  ],
  metrics: [
    successRate(),
    hottest(["s1", "s2", "s3", "s4"], "Hottest shard"),
    extraNum(
      "router",
      "movedPct",
      "Keys moved",
      (v) => `${Math.round(v * 100)}%`,
      (v) => (v > 0.5 ? "bad" : v > 0 ? "warn" : "good"),
    ),
    latency("p95", 1800, 2800),
  ],
  nodes: [
    {
      id: "app",
      type: "client",
      label: "App",
      pos: [100, 212],
      props: { rps: 42, keys: 300, zipf: 1.1 },
    },
    {
      id: "router",
      type: "loadBalancer",
      label: "Shard router",
      pos: [320, 212],
      props: { strategy: "range", keys: 300 },
    },
    { id: "s1", type: "service", label: "Shard 1", pos: [620, 55], props: { ...shard } },
    { id: "s2", type: "service", label: "Shard 2", pos: [620, 160], props: { ...shard } },
    { id: "s3", type: "service", label: "Shard 3", pos: [620, 265], props: { ...shard } },
    {
      id: "s4",
      type: "service",
      label: "Shard 4",
      pos: [620, 370],
      props: { ...shard, hidden: true },
    },
  ],
  edges: [
    ["app", "router"],
    ["router", "s1"],
    ["router", "s2"],
    ["router", "s3"],
    ["router", "s4"],
  ],
  controls: [
    { kind: "slider", target: "app.rps", label: "Queries", min: 0, max: 60, unit: "req/s" },
    {
      kind: "select",
      target: "router.strategy",
      label: "Shard by",
      options: [
        { value: "range", label: "Key range" },
        { value: "hash", label: "Hash of key (mod N)" },
      ],
    },
    { kind: "slider", target: "app.zipf", label: "Popularity skew", min: 0, max: 2, step: 0.1 },
    { kind: "toggle", target: "s4.hidden", label: "Shard 4 added", invert: true },
  ],
  steps: [
    {
      kind: "problem",
      short: "Range",
      title: "Sharding by key range",
      text: "Users 0–99 live on Shard 1, 100–199 on Shard 2, 200–299 on Shard 3. Simple, and range queries stay on one shard. But the oldest, most active users have the lowest IDs, so Shard 1 is overloaded while the others idle.",
      highlight: ["s1"],
      set: { "app.rps": 42, "router.strategy": "range", "app.zipf": 1.1, "s4.hidden": true },
      covers: ["split", "hot"],
    },
    {
      kind: "technique",
      short: "Hash",
      title: "Shard by hash",
      text: "Hash each user ID and take it mod 3. Popular users are scattered across all shards, so load evens out. The cost: queries over a range of IDs now have to ask every shard.",
      highlight: ["router"],
      set: { "router.strategy": "hash" },
      covers: ["hot"],
      changes: [{ kind: "changed", text: "Shard by: range → hash" }],
    },
    {
      kind: "problem",
      short: "Hot key",
      title: "A celebrity key",
      text: "One account goes viral and gets a huge share of all traffic. Hashing can't split a single key, so its shard runs hot again.",
      highlight: ["router"],
      set: { "app.zipf": 1.8 },
      covers: ["hot"],
      changes: [{ kind: "changed", text: "Popularity skew 1.1 → 1.8" }],
      goodToKnow:
        "Fixes for hot keys: cache them, add replicas for reads, or split one key into several (user42#1 … user42#8) and combine the results.",
    },
    {
      kind: "problem",
      short: "Add shard",
      title: "Adding a shard",
      text: "Back to normal traffic, and a 4th shard is added. With hash mod N, changing N from 3 to 4 changes the owner of about 75% of keys (see Keys moved). All that data must be copied between shards while they're serving traffic.",
      highlight: ["s4", "router"],
      set: { "app.zipf": 1.1, "s4.hidden": false },
      covers: ["reshard"],
      changes: [{ kind: "added", text: "Shard 4" }],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Sharding splits data so each machine holds and serves part of it. Range sharding keeps neighbours together but creates hot spots; hashing spreads load but scatters ranges. Hot keys need special handling, and mod-N hashing makes adding shards expensive, which the next lesson fixes.",
    },
  ],
};
