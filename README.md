# System Design Visualizer

Learn system design by watching it run. Each lesson is a **live simulation**: requests flow through the diagram in real time, and you can change traffic, kill servers or switch strategies while it runs.

Frontend only. Everything runs in the browser, and it deploys free as a static site.

## Course

9 modules, **47 lessons:**

| Module                    | Built lessons                                                                                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01 Foundations (4/4)      | Client–server & the request lifecycle · A request's journey through the network (OSI layers) · Latency vs throughput · Back-of-envelope estimates                                                                     |
| 02 Scaling (5/5)          | Single server & vertical scaling · Load balancing · Stateless services & sessions · Auto-scaling · CDN & the edge                                                                                                     |
| 03 Data & Storage (12/12) | SQL vs NoSQL · Indexes · Caching · Cache invalidation & eviction · Replication · Read replicas & lag · CAP & consistency · Sharding · Consistent hashing · Transactions & isolation · Object storage · Search indexes |
| 04 Communication (5/5)    | Sync vs async · Message queues · Pub/sub & event streams · WebSockets & long polling · API design                                                                                                                     |
| 05 Reliability (4/4)      | Redundancy & failover · Rate limiting · Timeouts, retries & circuit breakers · Observability                                                                                                                          |
| 06 Architecture (4/4)     | Monolith vs microservices · API gateway & BFF · Event-driven & CQRS · Consensus & leader election (Raft)                                                                                                              |
| 07 Security (4/4)         | Authentication & authorization · TLS & encryption · DDoS & abuse protection · OWASP Top 10 (2025)                                                                                                                     |
| 08 Shipping (2/2)         | Deployments: rolling, blue-green, canary · Feature flags & rollback                                                                                                                                                   |
| 09 Whole Systems (7/7)    | URL shortener · Chat app · News feed · Video streaming · Rate limiter · Notification system · Typeahead                                                                                                               |

Each lesson page has a course sidebar with progress, a live metrics strip, the simulation canvas, a step timeline, and a teaching panel with "Good to know", "What changed" (with a live before → after metric) and objectives. Keyboard: ← → step, R replay, Space pause, ⌘K / Ctrl+K search. **Share** copies a link to the current step with your sandbox settings. Light and dark themes.

## Coding (DSA)

`/coding` groups interview problems by pattern, in JavaScript. Each problem has the statement in plain words, the path from brute force to the optimal idea, an animated walkthrough synced to the solution's code, common mistakes, follow-ups and how to explain it out loud. **Try it yourself** runs your code against tests in a Web Worker (stopped after 3 s, so infinite loops are safe). Problems you submitted yourself also show your solution with a review.

So far: **JavaScript: polyfills & utilities** (debounce, throttle, Promise.all, bind, Array.prototype.map and reduce, deep clone, memoize, curry, an event emitter; timer and promise tests run on a virtual clock, so they finish instantly and deterministically), **JavaScript: async control & utilities** (Promise.allSettled, race and any, a concurrency limiter, retry with exponential backoff, call and apply, lodash-style get, an LRU cache, pipe and compose), **React: custom hooks** (usePrevious, useDebounce, useInterval, useLocalStorage, useFetch with abort; in the browser they run on a small hooks runtime in the worker, and `reactHooks.test.ts` runs every test case on that runtime and on real React and requires the same results), **Predict the output** (38 questions: 15 on closures, hoisting, this, the event loop, promises and coercion, 11 on classes, getters and generators, and 12 on React render and effect order, batching, keys, lazy state and memo; every answer is verified by running the code, the React ones by compiling the JSX and rendering it on real React 19), **Array & string basics** (13 classic JavaScript interview programs: find and remove duplicates, second largest, missing number, min and max, move zeros, max consecutive 1s, flatten, sum, reverse a string, palindrome, longest word, character frequency), **Arrays & hashing** (Valid Anagram, Two Sum, Contains Duplicate, First Unique Character, Majority Element, Group Anagrams, Intersection of Two Arrays, Length of Last Word) and **Two pointers** (Valid Palindrome, Two Sum II, Remove Duplicates from Sorted Array, Squares of a Sorted Array, Merge Sorted Array, Container With Most Water, 3Sum) and **Sliding window** (Maximum Average Subarray, Best Time to Buy and Sell Stock, Longest Substring Without Repeating Characters, Max Consecutive Ones III, Longest Repeating Character Replacement, Minimum Size Subarray Sum, Permutation in String, Minimum Window Substring), **Stack & monotonic stack** (Valid Parentheses, Next Greater Element, Daily Temperatures, Min Stack) and **Binary search** (Binary Search, First and Last Position via lower bound, Search in Rotated Sorted Array, and binary search on the answer with Koko Eating Bananas). Code lives in `src/coding/`; `coding.test.ts` checks every reference solution, example and walkthrough.

## Databases (PostgreSQL + MongoDB)

`/databases` teaches queries in both databases on one online-shop dataset (users, products, orders with items, reviews, employees, logins), loaded into each:

- **PostgreSQL** is real PostgreSQL compiled to WebAssembly ([PGlite](https://pglite.dev)), loaded only on the first SQL run. Every run is wrapped in a transaction that's rolled back, so writes never change the data.
- **MongoDB** queries use mongosh syntax (`db.orders.find(…)`, `aggregate([…])`) on an in-memory engine ([mingo](https://github.com/kofrasa/mingo)) in a Web Worker. Aggregations can be stepped through stage by stage. Indexes and `explain()` are taught, not executed.

Sections: **MongoDB basics** (4 lessons for MongoDB from zero), **Practice** (29 questions in 6 levels: basics, aggregates, joins, subqueries/CTEs, window functions, indexes and EXPLAIN; answered in both databases with explanations; results are checked against the reference, and the index questions are checked on the real query plan over a 100,000-row table), **Interview FAQ** (47 questions with an answer to say out loud, runnable examples and the likely follow-up) and a **Playground**. Code lives in `src/databases/`; `databases.test.ts` proves every SQL and MongoDB answer returns the same rows and every FAQ and dictionary example runs.

## Private work section (local only)

The app can show a private **Work** section built from your own project notes, with an on/off switch in the top bar. The content never enters this repo or any deployment:

- It lives **outside** the repo, in `../private-notes/work/` (set `WORK_PROJECTS_DIR` to use another folder), with an `index.ts` exporting `work` (see `src/work/types.ts`). Imports there may only use `@app/...` and relative paths.
- `npm run dev` includes it when the folder exists. `npm run build` never does, unless you set `WORK_PROJECTS=on` (never deploy that build). `WORK_PROJECTS=off` in `.env.local` hides it locally too.
- On Vercel and in CI the folder doesn't exist, so the section, its route and the switch aren't built at all.
- `npm run build` ends with `scripts/check-confidential.mjs`, which fails if the private marker string, or any term listed in the private folder's `forbidden-terms.txt`, appears in `dist/`.
- `npm run typecheck:work` type-checks the private content; `src/work/work.test.ts` runs its simulations when present.

## Practice, Design Lab, Cheatsheets

- **Practice** (`/practice`): 18 challenges, each a failing system built on a lesson's simulation, such as "a bot is eating the API" or "roll back, fast". You get only the relevant controls; every goal must hold for 10 seconds of simulated time to pass. Hints and a one-click solution are included. There's also a short multiple-choice quiz for each module, with explanations that link back to the lessons.
- **Design Lab** (`/design-lab`): a blank canvas running the same engine. Add users, load balancers, servers, app servers, databases, caches, queues and rate limiters; drag to move, drag from a node's dot to connect, and tune each node while it runs. It warns about designs that won't work (nothing behind a cache, unreachable nodes) and refuses loops. Designs save in the browser and can be shared as a link. Start from a template, or open any lesson's diagram with **Open in Design Lab** on its last step.
- **Cheatsheets** (`/cheatsheets`): one printable page per module with numbers to know, rules of thumb, trade-offs and interview talking points.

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
  - Load balancers can also require a write `quorum`, route by blue-green `activeColor` or `canaryPercent`, run a rolling deploy (`rolloutTo`, `rolloutStepMs`, `restartMs`) and give version-2 servers a failure rate (`v2FailRate`)
  - Apps model `auth` (session lookups vs JWTs with `tokenTtlMs`, and a revoked client), feature flags (`flagPercent`, `flagFailRate`, `flagExtraMs`) and report time spent per node for trace-style spans; servers add a TLS handshake cost (`handshakeRatio`, `handshakeMs`)
  - Rate limiters can key by IP and add a WAF (`waf`, `wafDetectRate`, `wafFalsePositive`) against a botnet client
- **`src/course/`**: the module and lesson registry. Each lesson is data: nodes, edges, sandbox controls bound to `nodeId.prop`, objectives, headline metrics, and steps (kind, short label, text, what changed, good to know, objectives covered).
- **`src/practice/`**: challenges (a lesson, a broken starting state, allowed controls, goals, hints, a solution) and module quizzes. `practice.test.ts` checks that every challenge fails as given and passes with its solution.
- **`src/lab/`**: Design Lab palette, templates, design ↔ simulation conversion, validation and share-link encoding (values from links are clamped).
- **`src/cheatsheets/`**: cheatsheet content per module.
- **`src/components/`**: `layout/` (top nav, course sidebar, progress), `lesson/` (header, metrics strip, timeline, teaching panel, objectives, sandbox), `canvas/` (SVG nodes, edges, zones, packets), `lab/` (editable canvas, properties panel).
- **`src/store/`**: Zustand stores for the simulation, UI (theme, last lesson), progress (lessons, challenges, quiz scores), the Design Lab and challenge tracking. UI, progress and your design are saved in `localStorage`.

### Add a lesson

1. Create `src/course/<module>/myLesson.ts` exporting a `Lesson`.
2. Replace its stub in `src/course/index.ts` with the lesson.
3. If it needs a new node type, add a behaviour in `src/engine/behaviours/` and register it in `behaviours/index.ts`.

`course.test.ts` checks every lesson: edges, controls and steps point at real nodes, every objective is covered by a step, and every step runs.

## Deploy (free)

**Vercel:** push to GitHub, then New Project → import the repo. Vite is detected (build `npm run build`, output `dist`). `vercel.json` rewrites all paths to `index.html` so deep links like `/learn/load-balancing` work.

**Alternatives:** Cloudflare Pages or Netlify (add `public/_redirects` with `/* /index.html 200`), or GitHub Pages (switch to `HashRouter`).

CI runs lint, typecheck, tests and build on every push and PR. The workflow ships as `ci/ci.yml`; move it into place once:

```bash
mkdir -p .github/workflows && mv ci/ci.yml .github/workflows/ci.yml && rmdir ci
```

## Tech

Vite · React 19 · TypeScript · Framer Motion · Zustand · Tailwind CSS v4 · React Router · Vitest · PGlite · mingo
