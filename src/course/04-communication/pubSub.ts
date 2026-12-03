import { extraNum, successRate } from "../metrics";
import type { Lesson } from "../types";

const lagTone = (v: number) => (v >= 50 ? "bad" : v >= 10 ? "warn" : "good");
const msgs = (v: number) => `${v} behind`;

export const pubSub: Lesson = {
  id: "pub-sub",
  moduleId: "04-communication",
  title: "Pub/sub & event streams",
  summary: "Publish an event once and let any number of services react, each at its own pace.",
  promise:
    "Publish an event once and let any number of services react to it, each at its own pace.",
  minutes: 8,
  level: "intermediate",
  networkMsPerPx: 1,
  objectives: [
    { id: "fanout", text: "Fan-out: every subscriber gets every event" },
    { id: "isolation", text: "Slow subscribers fall behind without affecting others" },
    { id: "replay", text: "Retention and replay in event streams" },
  ],
  metrics: [
    successRate("Events published"),
    extraNum("topic", "lag:email", "Email lag", msgs, lagTone),
    extraNum("topic", "lag:analytics", "Analytics lag", msgs, lagTone),
    extraNum("topic", "lag:audit", "Audit lag", msgs, lagTone),
  ],
  nodes: [
    { id: "orders", type: "client", label: "Order service", pos: [100, 212], props: { rps: 5 } },
    {
      id: "topic",
      type: "queue",
      label: "orders topic",
      pos: [320, 212],
      props: { fanout: true, queueLimit: 400, retention: 300, replay: true, maxRetries: 3 },
    },
    {
      id: "email",
      type: "service",
      label: "Email",
      pos: [620, 55],
      props: { capacity: 4, serviceMs: 300, queueLimit: 2 },
    },
    {
      id: "inventory",
      type: "service",
      label: "Inventory",
      pos: [620, 160],
      props: { capacity: 4, serviceMs: 150, queueLimit: 2 },
    },
    {
      id: "analytics",
      type: "service",
      label: "Analytics",
      pos: [620, 265],
      props: { capacity: 1, serviceMs: 400, queueLimit: 1 },
    },
    {
      id: "audit",
      type: "service",
      label: "Audit log",
      pos: [620, 370],
      props: { capacity: 6, serviceMs: 100, queueLimit: 3, hidden: true },
    },
  ],
  edges: [
    ["orders", "topic"],
    ["topic", "email"],
    ["topic", "inventory"],
    ["topic", "analytics"],
    ["topic", "audit"],
  ],
  controls: [
    { kind: "slider", target: "orders.rps", label: "Orders", min: 0, max: 30, unit: "per s" },
    { kind: "slider", target: "analytics.capacity", label: "Analytics consumers", min: 1, max: 8 },
    { kind: "toggle", target: "audit.hidden", label: "Audit log subscribed", invert: true },
    { kind: "toggle", target: "topic.replay", label: "New subscribers replay history" },
  ],
  steps: [
    {
      kind: "concept",
      short: "Fan-out",
      title: "Publish once, deliver to many",
      text: "The order service publishes an OrderPlaced event to a topic and moves on. Email, Inventory and Analytics each subscribe and get their own copy of every event. The order service doesn't know or care who's listening.",
      highlight: ["topic"],
      set: { "orders.rps": 5, "analytics.capacity": 1, "audit.hidden": true, "topic.replay": true },
      covers: ["fanout"],
    },
    {
      kind: "problem",
      short: "Slow one",
      title: "A slow subscriber",
      text: "Analytics can only handle about 2.5 events a second, so it falls further and further behind (Analytics lag). Email and Inventory are unaffected: each subscriber has its own position in the stream.",
      highlight: ["analytics"],
      covers: ["isolation"],
      goodToKnow:
        "With a plain queue, one slow consumer slows everyone sharing it. With a topic, each subscriber group reads independently.",
    },
    {
      kind: "technique",
      short: "Scale it",
      title: "Scale the slow subscriber",
      text: "Run 4 analytics consumers instead of 1. They work through the backlog and keep up from then on. Only the slow subscriber needed scaling.",
      highlight: ["analytics"],
      set: { "analytics.capacity": 4 },
      covers: ["isolation"],
      changes: [{ kind: "changed", text: "Analytics consumers 1 → 4" }],
    },
    {
      kind: "concept",
      short: "Replay",
      title: "A new subscriber replays history",
      text: "A new Audit service subscribes. Because the stream keeps the last 300 events, Audit starts from the beginning and processes the history before catching up to live events. That's an event stream (Kafka, Kinesis), not just a message queue.",
      highlight: ["audit", "topic"],
      set: { "audit.hidden": false },
      covers: ["replay"],
      changes: [{ kind: "added", text: "Audit log subscriber (replays history)" }],
      goodToKnow:
        "Replay is powerful: rebuild a broken read model, backfill a new feature, or debug by re-running yesterday's events. Retention (time or size) decides how far back you can go.",
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Pub/sub decouples producers from consumers: publish once, and any number of subscribers react independently. Each falls behind or catches up on its own. Event streams also keep history, so new or recovering consumers can replay it.",
    },
  ],
};
