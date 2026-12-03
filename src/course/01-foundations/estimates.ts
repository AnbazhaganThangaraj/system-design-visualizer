import { busy, latency, successRate, throughput } from "../metrics";
import type { Lesson } from "../types";

const server = { capacity: 5, serviceMs: 200, queueLimit: 10 };

export const estimates: Lesson = {
  id: "estimates",
  moduleId: "01-foundations",
  title: "Back-of-envelope estimates",
  summary: "Turn daily users into requests per second, then into servers, with simple arithmetic.",
  promise:
    'Turn "a million users" into requests per second, servers and storage with quick arithmetic.',
  minutes: 7,
  level: "beginner",
  networkMsPerPx: 0.5,
  objectives: [
    { id: "rps", text: "From daily users to average and peak requests per second" },
    { id: "servers", text: "From peak load to a server count, with headroom" },
    { id: "storage", text: "Estimating storage and bandwidth" },
  ],
  metrics: [successRate(), busy("s1", "Server 1"), latency("p95", 600, 1200), throughput()],
  nodes: [
    { id: "users", type: "client", label: "Users (×10)", pos: [100, 210], props: { rps: 23 } },
    {
      id: "lb",
      type: "loadBalancer",
      label: "Load balancer",
      pos: [320, 210],
      props: { strategy: "round-robin" },
    },
    { id: "s1", type: "server", label: "Server 1", pos: [620, 55], props: { ...server } },
    { id: "s2", type: "server", label: "Server 2", pos: [620, 160], props: { ...server } },
    {
      id: "s3",
      type: "server",
      label: "Server 3",
      pos: [620, 265],
      props: { ...server, hidden: true },
    },
    {
      id: "s4",
      type: "server",
      label: "Server 4",
      pos: [620, 370],
      props: { ...server, hidden: true },
    },
  ],
  edges: [
    ["users", "lb"],
    ["lb", "s1"],
    ["lb", "s2"],
    ["lb", "s3"],
    ["lb", "s4"],
  ],
  controls: [
    {
      kind: "slider",
      target: "users.rps",
      label: "Traffic (1 dot = 10 real req/s)",
      min: 0,
      max: 100,
      unit: "req/s",
    },
    {
      kind: "toggle",
      target: "s3.hidden",
      label: "Servers 3 and 4 added",
      invert: true,
      also: ["s4.hidden"],
    },
    {
      kind: "slider",
      target: "s1.capacity",
      label: "Cores per server",
      min: 1,
      max: 16,
      also: ["s2.capacity", "s3.capacity", "s4.capacity"],
    },
  ],
  steps: [
    {
      kind: "concept",
      short: "Average",
      title: "From users to requests per second",
      text: "Say 1 million people use the app daily and each makes about 20 requests. That's 20 million a day ÷ 86,400 s ≈ 230 requests a second on average. Here each request you see stands for 10 real ones, so 23 a second.",
      highlight: ["users"],
      set: {
        "users.rps": 23,
        "s3.hidden": true,
        "s4.hidden": true,
        "s1.capacity": 5,
        "s2.capacity": 5,
        "s3.capacity": 5,
        "s4.capacity": 5,
      },
      covers: ["rps"],
      goodToKnow:
        "A day has 86,400 seconds; round to 100,000 for mental maths. 1 million requests a day ≈ 10–12 a second.",
    },
    {
      kind: "problem",
      short: "Peak",
      title: "Plan for the peak, not the average",
      text: "Traffic isn't flat: evenings or launches bring 3× the average or more, so plan for about 700 a second (70 here). Each server handles 5 cores ÷ 0.2 s = 25 (250 real). Two servers top out at 50: not enough.",
      highlight: ["s1", "s2"],
      set: { "users.rps": 70 },
      covers: ["rps", "servers"],
      changes: [{ kind: "changed", text: "Traffic 23 → 70 (peak)" }],
    },
    {
      kind: "technique",
      short: "Size it",
      title: "Size for the peak, with headroom",
      text: "Peak 70 ÷ 25 per server = 2.8 servers at 100% busy. Running at about 70% to keep latency low means 70 ÷ (25 × 0.7) ≈ 4 servers. Add the other two and the peak fits.",
      highlight: ["s3", "s4"],
      set: { "s3.hidden": false, "s4.hidden": false },
      covers: ["servers"],
      changes: [{ kind: "added", text: "Servers 3 and 4" }],
      goodToKnow:
        "Add one more server than the maths says (N+1), so you can lose one, or deploy one at a time, without dropping below the peak.",
    },
    {
      kind: "concept",
      short: "Storage",
      title: "Storage and bandwidth",
      text: "Same method for data: 1 million users each uploading 2 photos a day at 500 KB is 1 TB a day, about 365 TB a year before copies. Serving those photos at the 700 requests/s peak, at 500 KB each, needs about 350 MB/s (2.8 Gbit/s) of bandwidth. Numbers like these tell you early that you'll need object storage and a CDN.",
      highlight: ["lb"],
      covers: ["storage"],
    },
    {
      kind: "recap",
      short: "Recap",
      title: "Recap",
      text: "Daily users × requests per user ÷ 86,400 gives average load; multiply by 3 or more for the peak. Divide the peak by one server's capacity, aim for about 70% busy, and add one spare. Do the same for storage and bandwidth. Being within 2× is good enough to make decisions.",
      set: { "users.rps": 23 },
    },
  ],
};
