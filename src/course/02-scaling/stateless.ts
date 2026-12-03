import { counter, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

const server = { capacity: 6, serviceMs: 200, queueLimit: 10, localSessions: true, down: false };

export const stateless: Lesson = {
  id: "stateless",
  moduleId: "02-scaling",
  title: "Stateless services & sessions",
  summary:
    "Why session data in server memory breaks load balancing, and how a shared store fixes it.",
  promise:
    "Why keeping sessions in server memory fights load balancing, and how a shared store fixes it.",
  minutes: 8,
  level: "beginner",
  objectives: [
    { id: "state", text: "Why state in server memory breaks load balancing" },
    { id: "sticky", text: "Sticky sessions and their downsides" },
    { id: "stateless", text: "Stateless servers with a shared session store" },
  ],
  metrics: [
    successRate(),
    counter("sessionMisses", '"Log in again"'),
    counter("loggedOut", "Sessions lost"),
    latency("p95", 1500, 2500),
  ],
  nodes: [
    {
      id: "users",
      type: "client",
      label: "Users",
      pos: [100, 210],
      props: { rps: 10, keys: 60, zipf: 0 },
    },
    {
      id: "lb",
      type: "loadBalancer",
      label: "Load balancer",
      pos: [310, 210],
      props: { strategy: "round-robin", healthChecks: true },
    },
    { id: "s1", type: "server", label: "Server 1", pos: [530, 75], props: { ...server } },
    { id: "s2", type: "server", label: "Server 2", pos: [530, 210], props: { ...server } },
    { id: "s3", type: "server", label: "Server 3", pos: [530, 345], props: { ...server } },
    {
      id: "store",
      type: "cache",
      label: "Session store",
      pos: [712, 210],
      props: { enabled: false, size: 0, hidden: true, decorative: true },
    },
  ],
  edges: [
    ["users", "lb"],
    ["lb", "s1"],
    ["lb", "s2"],
    ["lb", "s3"],
    ["s1", "store"],
    ["s2", "store"],
    ["s3", "store"],
  ],
  controls: [
    {
      kind: "select",
      target: "lb.strategy",
      label: "Load balancing",
      options: [
        { value: "round-robin", label: "Round robin" },
        { value: "sticky", label: "Sticky sessions" },
      ],
    },
    {
      kind: "toggle",
      target: "s1.localSessions",
      label: "Sessions in server memory",
      also: ["s2.localSessions", "s3.localSessions"],
    },
    { kind: "toggle", target: "store.hidden", label: "Shared session store", invert: true },
    { kind: "toggle", target: "s2.down", label: "Server 2 online", invert: true },
    { kind: "slider", target: "users.rps", label: "Traffic", min: 0, max: 40, unit: "req/s" },
  ],
  steps: [
    {
      kind: "problem",
      short: "In memory",
      title: "Sessions live in server memory",
      text: "When you log in, the server that handled it remembers you in its own memory. Round robin sends your next request to a different server, which has never heard of you, so it asks you to log in again (red).",
      highlight: ["s1", "s2", "s3"],
      set: {
        "lb.strategy": "round-robin",
        "s1.localSessions": true,
        "s2.localSessions": true,
        "s3.localSessions": true,
        "store.hidden": true,
        "s2.down": false,
        "users.rps": 10,
      },
      covers: ["state"],
    },
    {
      kind: "technique",
      short: "Sticky",
      title: "Sticky sessions",
      text: "The load balancer now sends each user to the same server every time (by hashing their user ID). After logging in once more on that server, everyone stays logged in.",
      highlight: ["lb"],
      set: { "lb.strategy": "sticky" },
      covers: ["sticky"],
      changes: [{ kind: "changed", text: "Load balancing: round robin → sticky" }],
    },
    {
      kind: "problem",
      short: "Server dies",
      title: "A server dies, its sessions die with it",
      text: "Server 2 crashes. Its users are moved to other servers, but their sessions were only in Server 2's memory, so every one of them is logged out. Sticky routing also stops the load balancer from evening out load.",
      highlight: ["s2"],
      set: { "s2.down": true },
      covers: ["sticky"],
      changes: [{ kind: "removed", text: "Server 2 (crashed)" }],
      goodToKnow:
        "The same thing happens on every deploy: restarting a server logs out its users unless you drain it slowly.",
    },
    {
      kind: "technique",
      short: "Shared store",
      title: "Stateless servers, shared session store",
      text: "Sessions move to a shared store (like Redis) that every server reads. Servers keep nothing between requests, so any server can handle any request. Round robin is back, and nobody is asked to log in again.",
      highlight: ["store"],
      set: {
        "store.hidden": false,
        "s1.localSessions": false,
        "s2.localSessions": false,
        "s3.localSessions": false,
        "lb.strategy": "round-robin",
        "s2.down": false,
      },
      covers: ["stateless"],
      changes: [
        { kind: "added", text: "Shared session store" },
        { kind: "changed", text: "Load balancing: sticky → round robin" },
      ],
      goodToKnow:
        "Another option is to keep the session in a signed cookie or token (e.g. a JWT), so the client carries it and servers need no lookup.",
    },
    {
      kind: "technique",
      short: "Crash again",
      title: "Lose a server, lose nothing",
      text: "Server 2 crashes again. Its in-flight requests fail, but no sessions are lost: the other servers carry on with the same users. Stateless servers can be added, removed and restarted freely, which is what makes auto-scaling possible.",
      highlight: ["s2"],
      set: { "s2.down": true },
      covers: ["stateless"],
      changes: [{ kind: "removed", text: "Server 2 (crashed)" }],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "State in server memory ties users to servers. Sticky sessions hide the problem until a server dies or restarts. Move state out (a shared store, a database or a signed token) and servers become interchangeable.",
      set: { "s2.down": false },
    },
  ],
};
