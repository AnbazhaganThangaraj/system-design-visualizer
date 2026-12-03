# System Design Visualizer

Learn system design by watching it run. Each lesson is a **live simulation**: requests flow through the diagram in real time, and you can change traffic, kill servers or switch strategies while it runs.

Frontend only. Everything runs in the browser, and it deploys free as a static site.

## Course

9 modules, 40 lesson slots. **26 lessons are built:**

| Module                    | Built lessons                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01 Foundations (3/3)      | Client–server & the request lifecycle · Latency vs throughput · Back-of-envelope estimates                                                                                                        |
| 02 Scaling (5/5)          | Single server & vertical scaling · Load balancing · Stateless services & sessions · Auto-scaling · CDN & the edge                                                                                 |
| 03 Data & Storage (11/11) | SQL vs NoSQL · Indexes · Caching · Cache invalidation & eviction · Replication · Read replicas & lag · Sharding · Consistent hashing · Transactions & isolation · Object storage · Search indexes |
| 04 Communication (4/4)    | Sync vs async · Message queues · Pub/sub & event streams · WebSockets & long polling                                                                                                              |
| 05 Reliability (3/4)      | Redundancy & failover · Rate limiting · Timeouts, retries & circuit breakers                                                                                                                      |
| 06–09                     | Coming in Phase 4: Observability, Architecture, Security, Shipping, Whole Systems                                                                                                                 |

Each lesson page has a course sidebar with progress, a live metrics strip, the simulation canvas, a step timeline, and a teaching panel with "Good to know", "What changed" (with a live before → after metric) and objectives. Keyboard: ← → step, R replay, Space pause, ⌘K / Ctrl+K search. **Share** copies a link to the current step with your sandbox settings. Light and dark themes.

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
```

| Script              | What it does                                            |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Dev server with hot reload                              |
| `npm test`          | Vitest in watch mode (`npm test -- --run` for one pass) |
| `npm run lint`      | ESLint                                                  |
| `npm run typecheck` | TypeScript, no emit                                     |
| `npm run build`     | Typecheck and production build to `dist/`               |
| `npm run preview`   | Serve the production build                              |

## How it works

```
course/*/*.ts  ──loads──▶  engine/Simulation  ──snapshot ~10 Hz──▶  Zustand store  ──▶  React UI
                                  │
                                  └──every frame──▶  PacketLayer (SVG via refs, no React renders)
```

- **`src/engine/`**: pure TypeScript, no React. Fixed-step tick loop, packets (request, retry, health check; failed responses come back red), one behaviour per node type, rolling 10 s metrics (success rate, p50/p95/p99, per-client success) and a seeded RNG so runs are repeatable.
  - `client`: sends requests at `rps`
  - `loadBalancer`: round robin / least connections / random; health checks either instant or real pings (`healthCheckMs`, `unhealthyAfter`)
  - `server` / `service`: capacity, queue, service time, optional slow calls and errors; `service` answers 503 instead of dropping
  - `app`: a thread pool that calls a dependency with `timeoutMs`, `retries`, `backoffMs` + `jitter`, and a circuit `breaker`
  - `rateLimiter`: token bucket, shared or per client
  - `cache`: LRU cache with `size` and `ttlMs` in front of the next node; reads hit or miss, writes invalidate
  - `queue`: acks producers, hands messages to workers as they free up (with prefetch), retries failures up to `maxRetries`, then dead-letters; rejects when full
  - Keyed routing on the load balancer: `sticky` sessions, `hash` / `range` / `consistent` sharding (with `vnodes` and a "keys moved" readout), `scatterRatio` for cross-shard queries, `writeTo` / `readTo` targets, `autoscale` (boot time, cooldown, thresholds) and `autoFailover` replica promotion
  - Servers can model `localSessions`, table `rows` and `indexes`, row `concurrency` control (none / locks / optimistic), and `replication` sync vs async with lost writes on a crash
  - Caches support `invalidation` (none / delete / write-through) and `eviction` (LRU / FIFO); queues have a `fanout` topic mode with per-subscriber backlogs, `retention` and `replay`
  - Clients draw record keys from a Zipf distribution (`keys`, `zipf`) and can send writes (`writeRatio`). Replicas (`replicaOf`, `lagMs`) can serve stale reads, and a load balancer with `primary` routes writes to the primary.
- **`src/course/`**: the module and lesson registry. Each lesson is data: nodes, edges, sandbox controls bound to `nodeId.prop`, objectives, headline metrics, and steps (kind, short label, text, what changed, good to know, objectives covered).
- **`src/components/`**: `layout/` (top nav, course sidebar, progress), `lesson/` (header, metrics strip, timeline, teaching panel, objectives, sandbox), `canvas/` (SVG nodes, edges, zones, packets).
- **`src/store/`**: Zustand stores for the simulation, UI (theme, last lesson) and progress, the last two saved in `localStorage`.

### Add a lesson

1. Create `src/course/<module>/myLesson.ts` exporting a `Lesson`.
2. Replace its stub in `src/course/index.ts` with the lesson.
3. If it needs a new node type, add a behaviour in `src/engine/behaviours/` and register it in `behaviours/index.ts`.

`course.test.ts` checks every lesson: edges, controls and steps point at real nodes, every objective is covered by a step, and every step runs.

## Deploy (free)

**Vercel:** push to GitHub, then New Project → import the repo. Vite is detected (build `npm run build`, output `dist`). `vercel.json` rewrites all paths to `index.html` so deep links like `/lesson/load-balancing` work.

**Alternatives:** Cloudflare Pages or Netlify (add `public/_redirects` with `/* /index.html 200`), or GitHub Pages (switch to `HashRouter`).

CI runs lint, typecheck, tests and build on every push and PR. The workflow ships as `ci/ci.yml`; move it into place once:

```bash
mkdir -p .github/workflows && mv ci/ci.yml .github/workflows/ci.yml && rmdir ci
```

## Tech

Vite · React 19 · TypeScript · Framer Motion · Zustand · Tailwind CSS v4 · React Router · Vitest
