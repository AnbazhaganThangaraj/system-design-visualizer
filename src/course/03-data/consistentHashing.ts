import { extraNum, hottest, successRate, throughput } from "../metrics";
import type { Lesson } from "../types";

const node = { capacity: 6, serviceMs: 200, queueLimit: 10 };

export const consistentHashing: Lesson = {
  id: "consistent-hashing",
  moduleId: "03-data",
  title: "Consistent hashing",
  summary:
    "Place keys and servers on a ring so adding or removing a server moves only a small share of keys.",
  promise:
    "Put keys and servers on a ring so adding or removing a server moves only a small share of the data.",
  minutes: 8,
  level: "advanced",
  objectives: [
    { id: "ring", text: "How a hash ring assigns keys to servers" },
    { id: "vnodes", text: "Virtual nodes for even load" },
    { id: "moves", text: "Why only about 1/N of keys move when servers change" },
  ],
  metrics: [
    hottest(["n1", "n2", "n3", "n4"], "Busiest node"),
    extraNum(
      "router",
      "movedPct",
      "Keys moved",
      (v) => `${Math.round(v * 100)}%`,
      (v) => (v > 0.5 ? "bad" : v > 0 ? "warn" : "good"),
    ),
    successRate(),
    throughput(),
  ],
  nodes: [
    {
      id: "app",
      type: "client",
      label: "App",
      pos: [100, 212],
      props: { rps: 45, keys: 2000, zipf: 0 },
    },
    {
      id: "router",
      type: "loadBalancer",
      label: "Ring router",
      pos: [320, 212],
      props: { strategy: "consistent", keys: 2000, vnodes: 1 },
    },
    { id: "n1", type: "service", label: "Cache node A", pos: [620, 55], props: { ...node } },
    { id: "n2", type: "service", label: "Cache node B", pos: [620, 160], props: { ...node } },
    { id: "n3", type: "service", label: "Cache node C", pos: [620, 265], props: { ...node } },
    {
      id: "n4",
      type: "service",
      label: "Cache node D",
      pos: [620, 370],
      props: { ...node, hidden: true },
    },
  ],
  edges: [
    ["app", "router"],
    ["router", "n1"],
    ["router", "n2"],
    ["router", "n3"],
    ["router", "n4"],
  ],
  controls: [
    {
      kind: "select",
      target: "router.strategy",
      label: "Placement",
      options: [
        { value: "consistent", label: "Consistent hashing (ring)" },
        { value: "hash", label: "Hash mod N" },
      ],
    },
    {
      kind: "slider",
      target: "router.vnodes",
      label: "Virtual nodes per server",
      min: 1,
      max: 200,
    },
    { kind: "toggle", target: "n4.hidden", label: "Node D added", invert: true },
    { kind: "toggle", target: "n2.hidden", label: "Node B in the ring", invert: true },
    { kind: "slider", target: "app.rps", label: "Requests", min: 0, max: 60, unit: "req/s" },
  ],
  steps: [
    {
      kind: "concept",
      short: "Ring",
      title: "A ring of hashes",
      text: "Imagine the range of hash values bent into a circle. Each server is hashed to a point on it. Each key is hashed too and belongs to the next server clockwise. With one point per server, the gaps between them are uneven, so one node gets far more keys than the others.",
      highlight: ["router"],
      set: {
        "router.strategy": "consistent",
        "router.vnodes": 1,
        "n4.hidden": true,
        "n2.hidden": false,
        "app.rps": 45,
      },
      covers: ["ring"],
    },
    {
      kind: "technique",
      short: "Vnodes",
      title: "Virtual nodes",
      text: "Give each server 100 points on the ring (virtual nodes). The many small gaps average out, and every server gets close to a third of the keys.",
      highlight: ["n1", "n2", "n3"],
      set: { "router.vnodes": 100 },
      covers: ["vnodes"],
      changes: [{ kind: "changed", text: "Virtual nodes per server 1 → 100" }],
    },
    {
      kind: "technique",
      short: "Add node",
      title: "Add a node, move a quarter",
      text: "Node D joins. It takes over small slices of the ring from each existing node, about 25% of keys in total. Everything else stays put. With mod-N hashing, the same change moves about 75%.",
      highlight: ["n4", "router"],
      set: { "n4.hidden": false },
      covers: ["moves"],
      changes: [{ kind: "added", text: "Cache node D" }],
    },
    {
      kind: "technique",
      short: "Remove node",
      title: "Lose a node, move only its keys",
      text: "Node B leaves the ring. Only the keys it owned move, spread over the remaining nodes. For a cache, that means only B's share of entries go cold instead of nearly all of them.",
      highlight: ["n2"],
      set: { "n2.hidden": true },
      covers: ["moves"],
      changes: [{ kind: "removed", text: "Cache node B" }],
    },
    {
      kind: "tradeoff",
      short: "Compare",
      title: "Compare with mod N",
      text: 'Switch placement to "Hash mod N", then toggle Node D in the sandbox and watch Keys moved jump to about 75% or more. Consistent hashing is why Cassandra, DynamoDB and memcached clients can add capacity without reshuffling everything.',
      highlight: ["router"],
      set: { "n2.hidden": false, "router.strategy": "hash" },
      covers: ["moves"],
      changes: [
        { kind: "added", text: "Cache node B back" },
        { kind: "changed", text: "Placement: ring → hash mod N" },
      ],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Consistent hashing places servers and keys on a ring; each key belongs to the next server clockwise. Virtual nodes even out the load. Adding or removing a server moves only about 1/N of the keys, so clusters can grow and shrink smoothly.",
      set: { "router.strategy": "consistent" },
    },
  ],
};
