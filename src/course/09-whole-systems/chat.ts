import { extraNum, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

const lagTone = (v: number) => (v >= 50 ? "bad" : v >= 10 ? "warn" : "good");
const msgs = (v: number) => `${v} behind`;

export const chat: Lesson = {
  id: "chat",
  moduleId: "09-whole-systems",
  title: "Chat app",
  summary: "Design WhatsApp or Slack: persistent connections, fan-out, and slow side effects.",
  promise:
    "Combine WebSockets and pub/sub so messages arrive instantly, even when parts of the system are slow or down.",
  minutes: 10,
  level: "intermediate",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "connections", text: "Gateways holding WebSocket connections" },
    { id: "inline", text: "Why slow work can't sit on the send path" },
    { id: "fanout", text: "Fanning messages out through a topic" },
    { id: "isolation", text: "One subscriber failing without hurting the rest" },
  ],
  metrics: [
    successRate("Messages sent"),
    latency("p95", 800, 2000),
    extraNum("topic", "lag:delivery", "Delivery lag", msgs, lagTone),
    extraNum("topic", "lag:push", "Push lag", msgs, lagTone),
  ],
  nodes: [
    { id: "users", type: "client", label: "Senders", pos: [90, 212], props: { rps: 10 } },
    {
      id: "gateway",
      type: "app",
      label: "WebSocket gateway",
      pos: [270, 212],
      props: { capacity: 30, queueLimit: 20, workMs: 30, callTarget: "push", timeoutMs: 3000 },
    },
    {
      id: "topic",
      type: "queue",
      label: "Messages topic",
      pos: [470, 212],
      props: {
        fanout: true,
        queueLimit: 1000,
        retention: 1000,
        replay: true,
        maxRetries: 3,
        hidden: true,
      },
    },
    {
      id: "delivery",
      type: "service",
      label: "Live delivery",
      pos: [700, 60],
      props: { capacity: 6, serviceMs: 100, queueLimit: 3 },
    },
    {
      id: "history",
      type: "service",
      label: "History DB",
      pos: [700, 212],
      props: { capacity: 4, serviceMs: 150, queueLimit: 3 },
    },
    {
      id: "push",
      type: "service",
      label: "Push notifications",
      pos: [700, 365],
      props: { capacity: 2, serviceMs: 600, queueLimit: 4, down: false },
    },
  ],
  edges: [
    ["users", "gateway"],
    ["gateway", "push"],
    ["gateway", "topic"],
    ["topic", "delivery"],
    ["topic", "history"],
    ["topic", "push"],
  ],
  callLabels: false,
  controls: [
    { kind: "slider", target: "users.rps", label: "Messages", min: 0, max: 30, unit: "msg/s" },
    {
      kind: "select",
      target: "gateway.callTarget",
      label: "On send",
      options: [
        { value: "push", label: "Call push service and wait" },
        { value: "topic", label: "Publish to the topic" },
      ],
    },
    { kind: "toggle", target: "topic.hidden", label: "Messages topic", invert: true },
    { kind: "toggle", target: "push.down", label: "Push service online", invert: true },
  ],
  steps: [
    {
      kind: "concept",
      short: "Connections",
      title: "Everyone stays connected",
      text: "Each user's app keeps a WebSocket open to a gateway server, so messages can be pushed to them the instant they arrive, without polling. Sending a message is one frame up that connection.",
      highlight: ["users", "gateway"],
      set: {
        "users.rps": 2,
        "gateway.callTarget": "push",
        "topic.hidden": true,
        "push.down": false,
      },
      covers: ["connections"],
      goodToKnow:
        "One gateway server can hold tens of thousands of idle connections. A registry (often Redis) records which gateway each user is connected to.",
    },
    {
      kind: "problem",
      short: "Inline",
      title: "Doing everything inline",
      text: "The first version sends the phone push notification before confirming the message. Push providers are slow (about 600 ms) and this one handles about 3 a second. At 10 messages a second, sends start timing out and failing.",
      highlight: ["push", "gateway"],
      set: { "users.rps": 10 },
      covers: ["inline"],
      changes: [{ kind: "changed", text: "Messages 2 → 10 per second" }],
    },
    {
      kind: "technique",
      short: "Topic",
      title: "Publish once, fan out",
      text: "The gateway now publishes each message to a topic and confirms straight away. Delivery to online users, saving to history and push notifications each read the topic at their own pace. Sends are fast again; only push falls behind.",
      highlight: ["topic"],
      set: { "topic.hidden": false, "gateway.callTarget": "topic" },
      covers: ["fanout"],
      changes: [
        { kind: "added", text: "Messages topic with three subscribers" },
        { kind: "changed", text: "Gateway publishes instead of waiting for push" },
      ],
      goodToKnow: "Partition the topic by conversation id so messages in one chat stay in order.",
    },
    {
      kind: "problem",
      short: "Push down",
      title: "Push goes down",
      text: "The push provider has an outage. Messages still send, arrive and get saved. Push notifications pile up in the topic and go out when it recovers; turn it back on in the sandbox to watch the backlog drain.",
      highlight: ["push"],
      set: { "push.down": true },
      covers: ["isolation"],
      changes: [{ kind: "removed", text: "Push notifications (outage)" }],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Keep a WebSocket per user on stateless gateways. Put only the essential work on the send path; publish everything else to a topic so delivery, history and push scale and fail independently.",
    },
  ],
};
