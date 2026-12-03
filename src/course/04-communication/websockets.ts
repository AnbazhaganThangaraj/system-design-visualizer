import { busy, successRate, throughput } from "../metrics";
import type { Lesson, LessonMetric } from "../types";

/** How long until a user sees a new message, estimated from the settings (not simulated). */
const delay: LessonMetric = {
  label: "Update delay (est.)",
  text: (ctx) => {
    const poll = Number(ctx.prop("users.pollMs") ?? 0);
    const hold = Number(ctx.prop("server.workMs") ?? 0);
    if (poll > 0 && hold < poll / 2) return `≈ ${(poll / 2000).toFixed(1)} s avg`;
    return "≈ instant";
  },
  tone: (ctx) => {
    const poll = Number(ctx.prop("users.pollMs") ?? 0);
    const hold = Number(ctx.prop("server.workMs") ?? 0);
    return poll > 0 && hold < poll / 2 && poll > 1000 ? "warn" : "good";
  },
};

export const websockets: Lesson = {
  id: "websockets",
  moduleId: "04-communication",
  title: "WebSockets & long polling",
  summary:
    "Polling, long polling and WebSockets for real-time updates, and what each costs the server.",
  promise:
    "Three ways to get real-time updates to the browser, and what each one costs the server.",
  minutes: 8,
  level: "intermediate",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "polling", text: "Short polling: simple, wasteful, delayed" },
    { id: "long", text: "Long polling and held connections" },
    { id: "ws", text: "WebSockets: one connection, server push" },
  ],
  metrics: [delay, throughput("Requests/s"), busy("server", "Server slots"), successRate()],
  nodes: [
    {
      id: "users",
      type: "client",
      label: "Chat users",
      pos: [150, 210],
      props: { users: 40, pollMs: 2000, rps: 0 },
    },
    {
      id: "server",
      type: "app",
      label: "Chat server",
      pos: [600, 210],
      props: { capacity: 8, queueLimit: 20, workMs: 200 },
    },
  ],
  edges: [["users", "server"]],
  controls: [
    { kind: "slider", target: "users.users", label: "Users online", min: 0, max: 400, step: 10 },
    {
      kind: "slider",
      target: "users.pollMs",
      label: "Poll every (0 = push)",
      min: 0,
      max: 10_000,
      step: 250,
      unit: "ms",
    },
    {
      kind: "slider",
      target: "users.rps",
      label: "Messages pushed (push mode)",
      min: 0,
      max: 30,
      unit: "per s",
    },
    {
      kind: "slider",
      target: "server.workMs",
      label: "Time each request is held",
      min: 20,
      max: 10_000,
      step: 20,
      unit: "ms",
    },
    {
      kind: "slider",
      target: "server.capacity",
      label: "Server slots (threads / connections)",
      min: 1,
      max: 500,
    },
  ],
  steps: [
    {
      kind: "concept",
      short: "Polling",
      title: "Short polling",
      text: '40 chat users each ask "anything new?" every 2 s: 20 requests a second, almost all answered "no". New messages wait about 1 s on average until the next poll picks them up.',
      highlight: ["users"],
      set: {
        "users.users": 40,
        "users.pollMs": 2000,
        "users.rps": 0,
        "server.workMs": 200,
        "server.capacity": 8,
      },
      covers: ["polling"],
    },
    {
      kind: "problem",
      short: "Poll faster",
      title: "Poll faster for fresher updates",
      text: "To feel more real-time, poll every 500 ms. Delay drops to about 0.25 s, but requests quadruple to 80 a second and the server, which can handle about 40, falls over. Polling trades server load for freshness.",
      highlight: ["server"],
      set: { "users.pollMs": 500 },
      covers: ["polling"],
      changes: [{ kind: "changed", text: "Poll every 2 s → 0.5 s" }],
    },
    {
      kind: "problem",
      short: "Long poll",
      title: "Long polling on a thread-per-request server",
      text: "Long polling: each request is held open until there's news (here up to 5 s), then answered and re-sent. Updates are instant and requests drop to 8 a second. But every user now holds a server thread the whole time, and 8 threads can't hold 40 users.",
      highlight: ["server"],
      set: { "users.pollMs": 5000, "server.workMs": 5000 },
      covers: ["long"],
      changes: [
        { kind: "changed", text: "Requests held open for up to 5 s" },
        { kind: "changed", text: "Re-poll every 5 s" },
      ],
    },
    {
      kind: "technique",
      short: "Event loop",
      title: "A server built for idle connections",
      text: "An event-driven server (Node.js, Go, nginx) can hold thousands of mostly idle connections cheaply. With 200 slots, all 40 long-polling users fit easily.",
      highlight: ["server"],
      set: { "server.capacity": 200 },
      covers: ["long"],
      changes: [{ kind: "changed", text: "Server slots 8 → 200" }],
    },
    {
      kind: "technique",
      short: "WebSockets",
      title: "WebSockets: push over one connection",
      text: "With WebSockets, each browser opens one long-lived connection and the server pushes messages when they happen. No polling at all: the only traffic is the 3 real messages a second, and they arrive instantly. The cost is 40 open connections to manage, and load balancers and deploys must handle them.",
      highlight: ["server", "users"],
      set: { "users.pollMs": 0, "users.rps": 3, "server.workMs": 20 },
      covers: ["ws"],
      changes: [
        { kind: "removed", text: "Polling" },
        { kind: "added", text: "Server pushes 3 messages/s over open connections" },
      ],
      goodToKnow:
        "Server-Sent Events (SSE) is a simpler one-way alternative over plain HTTP, good when only the server needs to push.",
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Short polling is simple but wastes requests and adds delay. Long polling gives instant updates but holds a connection per user, which needs an event-driven server. WebSockets push over one persistent connection per user: the most efficient for real-time, with connection management as the cost.",
    },
  ],
};
