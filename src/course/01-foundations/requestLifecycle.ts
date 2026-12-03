import { busy, latency, loadOn, successRate } from "../metrics";
import type { Lesson } from "../types";

export const requestLifecycle: Lesson = {
  id: "request-lifecycle",
  moduleId: "01-foundations",
  title: "Client–server & the request lifecycle",
  summary:
    "Follow one request from the browser to the database and back, and see where the time goes.",
  promise:
    "Follow a request from the browser to the database and back, and see where the time goes.",
  minutes: 6,
  level: "beginner",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "path", text: "The hops a web request takes" },
    { id: "roles", text: "What the load balancer, app server and database each do" },
    { id: "time", text: "Where response time is spent" },
  ],
  metrics: [
    latency("p50", 800, 1500),
    successRate(),
    busy("web", "App threads"),
    loadOn("db", "Load on database"),
  ],
  nodes: [
    { id: "browser", type: "client", label: "Browser", pos: [100, 260], props: { rps: 3 } },
    {
      id: "lb",
      type: "loadBalancer",
      label: "Load balancer",
      pos: [300, 260],
      props: { strategy: "round-robin" },
    },
    {
      id: "web",
      type: "app",
      label: "App server",
      pos: [510, 260],
      props: { capacity: 20, queueLimit: 20, workMs: 80 },
    },
    {
      id: "db",
      type: "service",
      label: "Database",
      pos: [690, 100],
      props: { capacity: 8, serviceMs: 120, queueLimit: 20 },
    },
  ],
  edges: [
    ["browser", "lb"],
    ["lb", "web"],
    ["web", "db"],
  ],
  callLabels: false,
  controls: [
    { kind: "slider", target: "browser.rps", label: "Requests", min: 0, max: 40, unit: "req/s" },
    {
      kind: "slider",
      target: "web.workMs",
      label: "App work per request",
      min: 10,
      max: 1000,
      step: 10,
      unit: "ms",
    },
    {
      kind: "slider",
      target: "db.serviceMs",
      label: "Database query time",
      min: 10,
      max: 2000,
      step: 10,
      unit: "ms",
    },
    { kind: "slider", target: "db.capacity", label: "Database connections", min: 1, max: 20 },
  ],
  steps: [
    {
      kind: "concept",
      short: "Request",
      title: "A request leaves the browser",
      text: "You open a page. The browser looks up the site's IP address (DNS), opens a connection (TCP, then TLS for HTTPS) and sends an HTTP request. Each blue dot is one request.",
      highlight: ["browser"],
      set: { "browser.rps": 3, "web.workMs": 80, "db.serviceMs": 120, "db.capacity": 8 },
      covers: ["path"],
      goodToKnow:
        "Browsers reuse connections, so DNS and the TCP/TLS handshake are mostly paid on the first request to a site.",
    },
    {
      kind: "concept",
      short: "Load balancer",
      title: "The load balancer picks a server",
      text: "The request reaches the load balancer, the site's public front door. It forwards the request to one of the app servers behind it. Here there's only one.",
      highlight: ["lb"],
      covers: ["path", "roles"],
    },
    {
      kind: "concept",
      short: "App server",
      title: "The app server does the work",
      text: "The app server runs your code: checks who you are, decides what to show, and asks the database for the data it needs. It holds one thread for the request the whole time.",
      highlight: ["web"],
      covers: ["roles"],
    },
    {
      kind: "concept",
      short: "Database",
      title: "The database answers the query",
      text: "The database finds the rows and sends them back. The app builds the page, and the response (green) travels back along the same path to the browser.",
      highlight: ["db"],
      covers: ["roles"],
    },
    {
      kind: "problem",
      short: "Slow query",
      title: "Where the time goes",
      text: "The database query now takes 800 ms. Page response time jumps by about the same amount, and app threads stay busy longer while they wait. Most slow pages are slow because of one step like this.",
      highlight: ["db", "web"],
      set: { "db.serviceMs": 800 },
      covers: ["time"],
      changes: [{ kind: "changed", text: "Database query 120 → 800 ms" }],
      goodToKnow:
        "Response time is the sum of every hop on the path. Find the biggest one first: tracing tools show this breakdown for real requests.",
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "A request goes browser → load balancer → app server → database and back. Each hop adds time, and the slowest step usually dominates. The rest of the course is about making each of these hops faster, bigger, or more reliable.",
      set: { "db.serviceMs": 120 },
    },
  ],
};
