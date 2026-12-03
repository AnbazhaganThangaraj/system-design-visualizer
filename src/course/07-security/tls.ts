import { busy, latency, successRate } from "../metrics";
import type { Lesson } from "../types";

export const tls: Lesson = {
  id: "tls",
  moduleId: "07-security",
  title: "TLS & encryption",
  summary:
    "What HTTPS protects, what the TLS handshake costs, and how connection reuse makes it cheap.",
  promise:
    "What HTTPS protects, what the handshake costs, and how reusing connections makes it nearly free.",
  minutes: 7,
  level: "beginner",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "why", text: "What TLS protects against" },
    { id: "cost", text: "The cost of a full TLS handshake" },
    { id: "reuse", text: "Keep-alive and session resumption" },
    { id: "where", text: "Where to terminate TLS" },
  ],
  metrics: [
    latency("p50", 400, 800),
    latency("p95", 600, 1200),
    busy("web", "Web server busy"),
    successRate(),
  ],
  nodes: [
    { id: "users", type: "client", label: "Browsers", pos: [120, 212], props: { rps: 15 } },
    {
      id: "lb",
      type: "loadBalancer",
      label: "Load balancer",
      pos: [360, 212],
      props: { strategy: "round-robin" },
    },
    {
      id: "web",
      type: "service",
      label: "Web server (TLS)",
      pos: [620, 212],
      props: { capacity: 8, serviceMs: 50, queueLimit: 20, handshakeRatio: 0, handshakeMs: 300 },
    },
  ],
  edges: [
    ["users", "lb"],
    ["lb", "web"],
  ],
  controls: [
    { kind: "slider", target: "users.rps", label: "Requests", min: 0, max: 60, unit: "req/s" },
    {
      kind: "slider",
      target: "web.handshakeRatio",
      label: "Requests needing a new handshake",
      min: 0,
      max: 1,
      step: 0.05,
    },
    {
      kind: "slider",
      target: "web.handshakeMs",
      label: "Handshake cost",
      min: 0,
      max: 600,
      step: 25,
      unit: "ms",
    },
  ],
  steps: [
    {
      kind: "concept",
      short: "Plain HTTP",
      title: "Plain HTTP: anyone can read it",
      text: "Without TLS, every request crosses Wi-Fi, ISPs and routers in plain text. Anyone on the path can read passwords and cookies, or quietly change the page. It's fast, but it's not acceptable for anything.",
      highlight: ["users"],
      set: { "users.rps": 15, "web.handshakeRatio": 0, "web.handshakeMs": 300 },
      covers: ["why"],
      goodToKnow:
        "TLS gives three things: encryption (nobody can read it), integrity (nobody can change it) and authentication (the certificate proves you're talking to the real site).",
    },
    {
      kind: "problem",
      short: "Handshakes",
      title: "HTTPS with a new connection every time",
      text: "Turn on TLS, but open a new connection for every request. Each one starts with a handshake: extra round trips to agree on keys, plus public-key crypto on the server. Here that's about 300 ms per request, so latency jumps and the server gets much busier.",
      highlight: ["web"],
      set: { "web.handshakeRatio": 1 },
      covers: ["cost"],
      changes: [{ kind: "added", text: "Full TLS handshake on every request" }],
    },
    {
      kind: "technique",
      short: "Reuse",
      title: "Reuse connections",
      text: "Browsers keep connections open (keep-alive, HTTP/2 multiplexing) and resume earlier sessions, so only about 5% of requests need a full handshake. TLS overhead almost disappears.",
      highlight: ["web"],
      set: { "web.handshakeRatio": 0.05 },
      covers: ["reuse"],
      changes: [{ kind: "changed", text: "New handshakes 100% → 5% of requests" }],
      goodToKnow:
        "TLS 1.3 also cuts a full handshake from two round trips to one, and resumed sessions can send data immediately (0-RTT).",
    },
    {
      kind: "concept",
      short: "Where",
      title: "Where to terminate TLS",
      text: 'Often the load balancer or CDN decrypts traffic ("terminates TLS") and holds the certificates in one place. Traffic inside your network is then either plain (simpler, trusting the network) or re-encrypted to each server (zero trust, mutual TLS). Most modern setups encrypt internally too.',
      highlight: ["lb"],
      covers: ["where"],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "TLS encrypts, protects and authenticates traffic, and today it's mandatory. Its cost is mostly the handshake, so reuse connections and use TLS 1.3. Decide deliberately where TLS ends, and encrypt inside your network too.",
    },
  ],
};
