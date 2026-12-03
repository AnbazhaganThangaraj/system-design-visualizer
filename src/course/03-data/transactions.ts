import { counter, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

export const transactions: Lesson = {
  id: "transactions",
  moduleId: "03-data",
  title: "Transactions & isolation",
  summary:
    "What happens when two buyers update the same row at once, and how locks and versions prevent lost updates.",
  promise:
    "What happens when two people update the same row at once, and how locks and version checks prevent lost updates.",
  minutes: 8,
  level: "advanced",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "lost", text: "Lost updates from concurrent read-modify-write" },
    { id: "locks", text: "Pessimistic locking and contention" },
    { id: "optimistic", text: "Optimistic concurrency with version checks" },
  ],
  metrics: [
    counter("lostUpdates", "Lost updates"),
    counter("conflicts", "Rejected (conflict)", false),
    latency("p95", 1500, 3000),
    successRate(),
  ],
  nodes: [
    {
      id: "buyers",
      type: "client",
      label: "Ticket buyers",
      pos: [150, 210],
      props: { rps: 8, keys: 3, zipf: 0, writeRatio: 1 },
    },
    {
      id: "db",
      type: "service",
      label: "tickets table",
      pos: [600, 210],
      props: { capacity: 8, serviceMs: 300, queueLimit: 30, concurrency: "none" },
    },
  ],
  edges: [["buyers", "db"]],
  controls: [
    { kind: "slider", target: "buyers.rps", label: "Purchases", min: 0, max: 30, unit: "req/s" },
    {
      kind: "select",
      target: "db.concurrency",
      label: "Concurrency control",
      options: [
        { value: "none", label: "None (read, then write)" },
        { value: "locks", label: "Row locks (SELECT … FOR UPDATE)" },
        { value: "optimistic", label: "Optimistic (version check)" },
      ],
    },
    { kind: "slider", target: "buyers.keys", label: "Events on sale (rows)", min: 1, max: 100 },
  ],
  steps: [
    {
      kind: "problem",
      short: "Lost update",
      title: "Lost updates",
      text: "Each purchase reads the seats left, subtracts one and writes it back. When two purchases for the same event overlap, both read 100 and both write 99: one sale vanishes. With 3 events and 8 purchases a second, it keeps happening.",
      highlight: ["db"],
      set: { "buyers.rps": 8, "db.concurrency": "none", "buyers.keys": 3 },
      covers: ["lost"],
      goodToKnow:
        "Here a single UPDATE … SET seats = seats − 1 would be safe. The problem is reading in one step and writing in another, which is how most application code is written.",
    },
    {
      kind: "technique",
      short: "Locks",
      title: "Row locks",
      text: "Each purchase now locks the row it reads (SELECT … FOR UPDATE) until it commits. A second purchase for the same event waits. No more lost updates, but waiting purchases hold a connection and latency rises.",
      highlight: ["db"],
      set: { "db.concurrency": "locks" },
      covers: ["locks"],
      changes: [{ kind: "changed", text: "Concurrency: none → row locks" }],
    },
    {
      kind: "problem",
      short: "Contention",
      title: "Contention",
      text: "A big on-sale doubles purchases to 15 a second, all on 3 rows. Locks force them through one at a time per row, so waits pile up, connections run out and purchases fail.",
      highlight: ["db"],
      set: { "buyers.rps": 15 },
      covers: ["locks"],
      changes: [{ kind: "changed", text: "Purchases 8 → 15 per second" }],
    },
    {
      kind: "technique",
      short: "Optimistic",
      title: "Optimistic concurrency",
      text: "Back to 8 a second. No locks: each row has a version number, and a write only succeeds if the version hasn't changed since it was read (UPDATE … WHERE version = 7). The loser gets a conflict and must retry. Nobody waits, nothing is lost, but under contention many writes are rejected.",
      highlight: ["db"],
      set: { "buyers.rps": 8, "db.concurrency": "optimistic" },
      covers: ["optimistic"],
      changes: [
        { kind: "changed", text: "Purchases 15 → 8 per second" },
        { kind: "changed", text: "Concurrency: row locks → optimistic" },
      ],
    },
    {
      kind: "tradeoff",
      short: "Spread out",
      title: "Less contention, fewer conflicts",
      text: "With 60 events on sale instead of 3, purchases rarely touch the same row at the same time. Conflicts become rare, which is when optimistic concurrency shines.",
      highlight: ["buyers"],
      set: { "buyers.keys": 60 },
      covers: ["optimistic"],
      changes: [{ kind: "changed", text: "Events on sale 3 → 60" }],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Concurrent read-modify-write loses updates unless something stops it. Locks make others wait: safe, but slow under contention. Optimistic version checks never wait but reject conflicts, so they suit data that's rarely updated at the same moment.",
    },
  ],
};
