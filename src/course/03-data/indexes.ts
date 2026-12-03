import { busy, latency, successRate, throughput } from "../metrics";
import type { Lesson } from "../types";

export const indexes: Lesson = {
  id: "indexes",
  moduleId: "03-data",
  title: "Indexes",
  summary:
    "Why queries slow down as tables grow, how an index fixes it, and what indexes cost writes.",
  promise:
    "Why queries slow down as a table grows, how an index fixes it, and what each index costs your writes.",
  minutes: 7,
  level: "beginner",
  networkMsPerPx: 0.3,
  objectives: [
    { id: "scan", text: "Full table scans and why they get slower as data grows" },
    { id: "index", text: "How an index finds rows directly" },
    { id: "cost", text: "The write cost of every extra index" },
  ],
  metrics: [latency("p50", 400, 1500), successRate(), busy("db", "DB connections"), throughput()],
  nodes: [
    {
      id: "app",
      type: "client",
      label: "App",
      pos: [150, 210],
      props: { rps: 6, writeRatio: 0.1 },
    },
    {
      id: "db",
      type: "service",
      label: "orders table",
      pos: [600, 210],
      props: {
        capacity: 8,
        serviceMs: 20,
        queueLimit: 20,
        rows: 50,
        indexes: 0,
        scanMsPerKRows: 2,
        indexCostMs: 40,
      },
    },
  ],
  edges: [["app", "db"]],
  controls: [
    { kind: "slider", target: "app.rps", label: "Queries", min: 0, max: 40, unit: "req/s" },
    { kind: "slider", target: "db.rows", label: "Rows (thousands)", min: 10, max: 2000, step: 10 },
    { kind: "slider", target: "db.indexes", label: "Indexes", min: 0, max: 8 },
    {
      kind: "slider",
      target: "app.writeRatio",
      label: "Share of writes",
      min: 0,
      max: 1,
      step: 0.05,
    },
  ],
  steps: [
    {
      kind: "concept",
      short: "Small table",
      title: "A small table",
      text: "The app looks up orders by customer: SELECT * FROM orders WHERE customer_id = ?. With no index, the database reads every row to find the matches. With 50,000 rows that's still quick (about 120 ms here).",
      highlight: ["db"],
      set: { "app.rps": 6, "db.rows": 50, "db.indexes": 0, "app.writeRatio": 0.1 },
      covers: ["scan"],
    },
    {
      kind: "problem",
      short: "Grows",
      title: "The table grows",
      text: "A year later there are a million rows. Every lookup scans all of them, which takes about 2 s. Connections stay busy, the queue fills, and queries start failing, with no change to the code or the traffic.",
      highlight: ["db"],
      set: { "db.rows": 1000 },
      covers: ["scan"],
      changes: [{ kind: "changed", text: "Rows 50k → 1M" }],
    },
    {
      kind: "technique",
      short: "Add index",
      title: "Add an index",
      text: "CREATE INDEX ON orders (customer_id). The index is a sorted structure (a B-tree) that points straight to the matching rows, so a lookup touches a handful of pages instead of a million rows. Queries are fast again however big the table gets.",
      highlight: ["db"],
      set: { "db.indexes": 1 },
      covers: ["index"],
      changes: [{ kind: "added", text: "Index on customer_id" }],
      goodToKnow:
        "An index helps only queries that filter or sort on its leading columns. WHERE name LIKE '%smith%' can't use a normal index; that needs full-text search.",
    },
    {
      kind: "tradeoff",
      short: "Too many",
      title: "Every index has a cost",
      text: 'Half the queries are now writes, and someone added 6 indexes "just in case". Every insert must update all 6, so writes take several times longer and response times climb. Index what you query, and drop indexes nothing uses.',
      highlight: ["db"],
      set: { "db.indexes": 6, "app.writeRatio": 0.5 },
      covers: ["cost"],
      changes: [
        { kind: "changed", text: "Indexes 1 → 6" },
        { kind: "changed", text: "Writes 10% → 50%" },
      ],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Without an index, queries scan the whole table and slow down as it grows. An index on the columns you filter by keeps lookups fast at any size. Each index slows writes and takes space, so add the ones your queries need, not every one possible.",
      set: { "db.indexes": 1, "app.writeRatio": 0.1 },
    },
  ],
};
