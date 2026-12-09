export interface Cheatsheet {
  moduleId: string;
  intro: string;
  /** Numbers worth knowing by heart. */
  numbers?: { label: string; value: string }[];
  sections: { title: string; points: string[] }[];
  /** Phrases that show you understand the trade-offs, for interviews and design reviews. */
  talkingPoints: string[];
}

export const cheatsheets: Cheatsheet[] = [
  {
    moduleId: "01-foundations",
    intro:
      "How requests flow, how to reason about speed and capacity, and how to size a system on the back of an envelope.",
    numbers: [
      { label: "Seconds in a day", value: "86,400 ≈ 10⁵" },
      { label: "1M requests/day", value: "≈ 12 req/s average" },
      { label: "Memory reference", value: "≈ 100 ns" },
      { label: "SSD random read", value: "≈ 100 µs" },
      { label: "Round trip in a data centre", value: "≈ 0.5 ms" },
      { label: "Disk seek (HDD)", value: "≈ 10 ms" },
      { label: "Round trip US ↔ Europe", value: "≈ 80–150 ms" },
      { label: "Peak vs average traffic", value: "often 2–3×" },
    ],
    sections: [
      {
        title: "Latency and throughput",
        points: [
          "Latency is how long one request takes; throughput is how many finish per second.",
          "Max throughput ≈ workers × (1000 ms ÷ work per request in ms).",
          "Latency climbs steeply as utilization nears 100%, because requests wait in queues. Run with headroom (often ~70%).",
          "Report percentiles (p50, p95, p99), not averages: the tail is what users complain about.",
        ],
      },
      {
        title: "The request lifecycle",
        points: [
          "DNS → TCP/TLS connection → load balancer → app server → database or other services → response.",
          "DNS and connections are cached and reused; database and service calls usually dominate.",
          "Every hop adds latency and a way to fail.",
        ],
      },
      {
        title: "Estimating",
        points: [
          "Start from users: daily active users × actions per user ÷ 86,400 = average req/s, then multiply for peak.",
          "Storage = items per day × size × retention (× replicas).",
          "Round aggressively. The goal is the right order of magnitude, not precision.",
        ],
      },
    ],
    talkingPoints: [
      "Let me estimate the peak load first so we size this correctly.",
      "I care about p99 here, because the slowest requests are what users notice.",
      "We should keep utilization around 70% to leave room for spikes.",
    ],
  },
  {
    moduleId: "02-scaling",
    intro:
      "Going from one server to many: load balancing, statelessness, auto-scaling and pushing content to the edge.",
    sections: [
      {
        title: "Vertical vs horizontal",
        points: [
          "Vertical (bigger machine): simple, but has a ceiling, gets expensive, and is a single point of failure.",
          "Horizontal (more machines behind a load balancer): scales further and survives failures, but needs stateless servers.",
        ],
      },
      {
        title: "Load balancing",
        points: [
          "Round robin: simple, even when requests cost the same.",
          "Least connections: better when request costs vary or a server slows down.",
          "Health checks remove dead servers; tune interval × threshold for detection speed vs false alarms.",
          "Layer 4 balances connections; layer 7 can route by path, header or cookie.",
        ],
      },
      {
        title: "Stateless services",
        points: [
          "Keep sessions and uploads out of server memory and disk: use a shared store (Redis), a database or object storage.",
          "Sticky sessions are a stopgap: they lose state when a server dies and unbalance load.",
        ],
      },
      {
        title: "Auto-scaling",
        points: [
          "Scale on a leading signal (CPU, queue depth, latency) with headroom, because new servers take time to boot.",
          "Cooldowns prevent flapping; set a max to cap cost.",
          "Scheduled scaling helps for predictable peaks.",
        ],
      },
      {
        title: "CDN",
        points: [
          "Serves cached content from edge locations near users: lower latency, less origin load.",
          "Long TTL = high hit rate but stale content; use versioned URLs or purges for changes.",
          "Also absorbs traffic spikes and attacks.",
        ],
      },
    ],
    talkingPoints: [
      "I'd make the app tier stateless so we can scale it horizontally behind a load balancer.",
      "Static assets go through a CDN with versioned file names, so we can cache them for a long time.",
      "Auto-scale on CPU at around 60–70%, since new instances take a minute or two to be ready.",
    ],
  },
  {
    moduleId: "03-data",
    intro:
      "Choosing, scaling and protecting data: indexes, caches, replication, sharding, transactions and specialized stores.",
    sections: [
      {
        title: "SQL vs NoSQL",
        points: [
          "SQL: relations, joins, transactions, flexible queries. Scales up first, then with replicas and sharding.",
          "NoSQL (key-value, document, wide-column): scales out by partition key; queries must fit the key. Design around access patterns.",
          "Pick by access patterns and consistency needs, not hype.",
        ],
      },
      {
        title: "Indexes",
        points: [
          "Turn full table scans into direct lookups (B-tree: O(log n)).",
          "Each index slows writes and uses storage; index what you filter, join and sort by.",
          "Composite index column order matters: the leading column must be in the query.",
        ],
      },
      {
        title: "Caching",
        points: [
          "Cache-aside: read the cache, on a miss load from the database and fill it.",
          "Works because traffic is skewed: a small cache serves most reads.",
          "Invalidation: TTL caps staleness; delete-on-write or write-through removes most of it.",
          "Eviction: LRU keeps popular items. Watch for stampedes when a hot key expires.",
        ],
      },
      {
        title: "Replication",
        points: [
          "Async: fast writes, but a crash can lose the latest writes and replicas lag.",
          "Sync: no loss on failover, slower writes. Semi-sync is a common middle ground.",
          "Read replicas scale reads; fix lag issues with read-your-writes routing.",
        ],
      },
      {
        title: "CAP and consistency",
        points: [
          "CAP: during a network partition, choose consistency (refuse some requests) or availability (serve possibly stale data).",
          "PACELC: else, with no partition, choose latency or consistency (sync replication is slower but fresh).",
          "CP examples: etcd, ZooKeeper, HBase. AP examples: Cassandra, DynamoDB (default), DNS.",
          "Quorums: with N copies, writes wait for W, reads ask R. R + W > N means reads see the latest write (N=3, W=2, R=2).",
          "Eventual consistency needs a reconciliation rule: last-write-wins, version vectors, or merging (CRDTs).",
        ],
      },
      {
        title: "Sharding",
        points: [
          "Split data across nodes by a shard key. Range is good for scans but prone to hot spots; hash spreads evenly.",
          "Consistent hashing with virtual nodes moves ~1/N of keys when nodes change.",
          "Cross-shard queries and transactions are expensive. Choose a key most queries include.",
        ],
      },
      {
        title: "Transactions and specialized stores",
        points: [
          "Concurrent read-modify-write loses updates without locks or optimistic version checks.",
          "Object storage for files (presigned URLs, metadata in the DB); a search index for full-text queries, kept in sync with some lag.",
        ],
      },
    ],
    talkingPoints: [
      "Reads outnumber writes about 100 to 1 here, so I'd add a cache and read replicas before sharding.",
      "I'd shard by user ID, since almost every query is scoped to one user.",
      "Users must see their own changes, so reads after a write go to the primary for a few seconds.",
    ],
  },
  {
    moduleId: "04-communication",
    intro: "How services talk: synchronous calls, queues, pub/sub and persistent connections.",
    sections: [
      {
        title: "Sync vs async",
        points: [
          "Sync calls are simple, but the caller waits and inherits the callee's failures.",
          "Async (queue) decouples them in time: the caller answers fast and work survives outages.",
          "Use async for anything the user doesn't need to wait for: emails, thumbnails, analytics.",
        ],
      },
      {
        title: "Message queues",
        points: [
          "Producers enqueue, workers consume and acknowledge; unacked messages are redelivered.",
          "At-least-once delivery is the norm, so make consumers idempotent.",
          "Retries plus a dead-letter queue for poison messages; a size limit gives backpressure.",
          "Queues absorb bursts; only more consumers increase throughput.",
        ],
      },
      {
        title: "Pub/sub and streams",
        points: [
          "A topic gives every subscriber its own copy; each reads at its own pace.",
          "Logs like Kafka keep history: new consumers can replay; partitions give order per key and parallelism.",
        ],
      },
      {
        title: "API design",
        points: [
          "REST: resources + HTTP verbs, cacheable, the default for public APIs. gRPC: typed binary over HTTP/2, fast for service-to-service. GraphQL: clients pick fields, one round trip, harder to cache.",
          "Paginate every list, preferably with cursors (after=<id>) rather than offsets.",
          "GET, PUT, DELETE are idempotent; make POST safe to retry with an idempotency key the server remembers.",
          "Version (/v1 or a header), use consistent status codes (400, 401, 403, 404, 409, 429, 503), and rate-limit per client.",
        ],
      },
      {
        title: "Real-time to clients",
        points: [
          "Short polling: simple, wasteful, delayed. Long polling: fewer empty responses.",
          "WebSockets / Server-Sent Events: the server pushes instantly over a persistent connection.",
          "Persistent connections need event-loop servers and a registry of who is connected where.",
        ],
      },
    ],
    talkingPoints: [
      "Sending the email doesn't need to block checkout, so I'd put it on a queue.",
      "Consumers have to be idempotent, because the queue may deliver a message twice.",
      "I'd partition the topic by conversation ID to keep messages in order per chat.",
    ],
  },
  {
    moduleId: "05-reliability",
    intro:
      "Keeping systems up when parts fail: redundancy, limits, timeouts and the visibility to know what's wrong.",
    numbers: [
      { label: "99.9% availability", value: "≈ 8.8 h down / year" },
      { label: "99.99%", value: "≈ 53 min / year" },
      { label: "99.999%", value: "≈ 5 min / year" },
      { label: "Two 99.9% dependencies in series", value: "≈ 99.8%" },
    ],
    sections: [
      {
        title: "Redundancy",
        points: [
          "No single points of failure: at least two of everything, in different availability zones.",
          "Keep enough headroom that the survivors can carry the load (N+1).",
          "Failover speed depends on health-check interval and threshold.",
        ],
      },
      {
        title: "Rate limiting",
        points: [
          "Token bucket: a steady rate plus a burst allowance.",
          "Limit per client or key, so one noisy client can't starve everyone.",
          "Reject early with 429 and a Retry-After header.",
        ],
      },
      {
        title: "Timeouts, retries, breakers",
        points: [
          "Always set timeouts, a bit above the dependency's normal p99.",
          "Retry only idempotent operations, a limited number of times, with exponential backoff and jitter.",
          "Circuit breakers fail fast when a dependency keeps failing, then test it with a trial call.",
        ],
      },
      {
        title: "Observability",
        points: [
          "Golden signals: traffic, errors, latency, saturation.",
          "Alert on user-facing symptoms (SLOs), not on every cause.",
          "Logs say what happened, metrics say how much, traces show where the time went across services.",
        ],
      },
    ],
    talkingPoints: [
      "I'd run across two zones with enough capacity that losing one doesn't overload the other.",
      "Calls to payments get a timeout, two retries with jittered backoff, and a circuit breaker.",
      "We alert on the checkout error rate against our SLO, and use traces to find the cause.",
    ],
  },
  {
    moduleId: "06-architecture",
    intro: "How to structure a system: services, gateways, events and agreement between nodes.",
    sections: [
      {
        title: "Monolith vs microservices",
        points: [
          "Monolith: simple to build, test and deploy; features share fate and scale together.",
          "Microservices: isolate failures, scale and deploy independently; cost network calls, operations and debugging.",
          "Split along business boundaries when team size or scaling needs justify it. A modular monolith is a good middle step.",
        ],
      },
      {
        title: "API gateway and BFF",
        points: [
          "Gateway: one entry point for auth, rate limits, routing, TLS and logging.",
          "Backend-for-frontend: aggregates calls for one client type, saving round trips, but is only as fast as its slowest call.",
          "Reject bad traffic at the edge, before it fans out.",
        ],
      },
      {
        title: "Event-driven and CQRS",
        points: [
          "Services publish events; others react, so producers don't need to know consumers.",
          "CQRS: separate write model from read models built from events, each shaped for its queries.",
          "Costs eventual consistency, more moving parts, and harder debugging.",
          "Outbox pattern: write the event in the same transaction as the data.",
        ],
      },
      {
        title: "Consensus",
        points: [
          "Raft/Paxos keep replicas agreeing on a leader and a log of writes.",
          "Writes commit at a majority: 2f + 1 nodes survive f failures (3 survive 1, 5 survive 2).",
          "Losing the majority stops writes rather than risking split brain. Used by etcd, ZooKeeper, Consul.",
        ],
      },
    ],
    talkingPoints: [
      "I'd start with a modular monolith and split out payments first, since it has different scaling and compliance needs.",
      "The order service publishes an OrderPlaced event; search and analytics build their own views from it.",
      "We'd use a 5-node etcd cluster so we can lose two nodes and keep accepting writes.",
    ],
  },
  {
    moduleId: "07-security",
    intro: "Who can do what, protecting data in transit, and staying up under attack.",
    sections: [
      {
        title: "Authentication and authorization",
        points: [
          "AuthN: who you are. AuthZ: what you may do. Check authorization on every action, server-side.",
          "Sessions: an opaque ID looked up per request; easy to revoke.",
          "JWTs: signed, self-contained, no lookup; can't be revoked before expiry. Keep them short-lived with revocable refresh tokens.",
          "Use OAuth 2.0 / OpenID Connect rather than inventing your own; hash passwords with bcrypt, scrypt or Argon2.",
        ],
      },
      {
        title: "TLS and encryption",
        points: [
          "TLS gives confidentiality, integrity and server authentication.",
          "The handshake is the main cost; keep-alive, HTTP/2 and session resumption make it small. Prefer TLS 1.3.",
          "Terminate at the load balancer or CDN; encrypt internal traffic too (mTLS in zero trust).",
          "Encrypt data at rest and manage keys in a KMS.",
        ],
      },
      {
        title: "DDoS and abuse",
        points: [
          "Absorb volume at the edge (CDN or cloud DDoS protection).",
          "Per-IP limits stop single sources; botnets need a WAF, fingerprints, reputation and challenges.",
          "Every detector has false positives; measure how many real users you block.",
        ],
      },
      {
        title: "OWASP Top 10 (2025)",
        points: [
          "A01 Broken access control (incl. SSRF) · A02 Security misconfiguration · A03 Software supply chain failures · A04 Cryptographic failures · A05 Injection.",
          "A06 Insecure design · A07 Authentication failures · A08 Software or data integrity failures · A09 Security logging and alerting failures · A10 Mishandling of exceptional conditions.",
          "A WAF is a backstop for injection-style attacks; most of the list is fixed in code, config and the build pipeline.",
          "Check authorization on every object server-side; parameterize queries; fail closed when a check errors.",
        ],
      },
    ],
    talkingPoints: [
      "Access tokens live 15 minutes; refresh tokens are stored server-side so we can revoke them.",
      "TLS terminates at the load balancer, and services talk over mutual TLS inside the network.",
      "The CDN absorbs volumetric attacks; the WAF and rate limits handle application-layer abuse.",
    ],
  },
  {
    moduleId: "08-shipping",
    intro: "Getting changes to production safely and undoing them quickly.",
    sections: [
      {
        title: "Deployment strategies",
        points: [
          "Rolling: replace servers a few at a time. No extra capacity, but slow to roll back and exposes everyone gradually.",
          "Blue-green: two full environments, switch traffic at once; instant rollback, double capacity.",
          "Canary: send a small share of traffic to the new version, compare metrics, then ramp up or roll back.",
          "Drain connections before stopping a server; keep database changes backward-compatible (expand, then contract).",
        ],
      },
      {
        title: "Feature flags",
        points: [
          "Separate deploying code from releasing features.",
          "Ramp by percentage, user group or region; a kill switch turns a feature off in seconds.",
          "Flags are branches: remove them once a feature is fully released.",
        ],
      },
    ],
    talkingPoints: [
      "We'd canary to 5% and roll back automatically if error rate or p99 regresses.",
      "The new checkout ships dark behind a flag and ramps up over a week.",
      "Schema changes go out in two steps so the old and new versions can run side by side.",
    ],
  },
  {
    moduleId: "09-whole-systems",
    intro:
      "A repeatable approach to design questions, and the key decisions in four classic systems.",
    sections: [
      {
        title: "A design framework",
        points: [
          "1. Clarify requirements: features, scale, latency, consistency.",
          "2. Estimate: traffic, storage, read/write ratio.",
          "3. Sketch the high-level design and the API.",
          "4. Design the data model and choose stores.",
          "5. Deep-dive the bottlenecks; discuss failures and trade-offs.",
        ],
      },
      {
        title: "URL shortener",
        points: [
          "Read-heavy and skewed: cache hot codes; use 302 redirects if you need click analytics.",
          "Codes: base62 of a counter, with ranges handed out per server to avoid collisions.",
          "Shard by short code.",
        ],
      },
      {
        title: "Chat app",
        points: [
          "WebSocket gateways hold connections; a registry maps users to gateways.",
          "Publish messages to a topic partitioned by conversation; delivery, history and push consume it.",
          "Store messages in a wide-column store keyed by conversation and time.",
        ],
      },
      {
        title: "News feed",
        points: [
          "Fan-out on write (precomputed timelines) for most users; fan-out on read for celebrities.",
          "Timelines in a cache, posts in a sharded store; rank at read time.",
        ],
      },
      {
        title: "Rate limiter",
        points: [
          "Clarify: limit per user, key or IP; how much; where (API gateway); respond 429 with Retry-After.",
          "Per-server counters leak (N servers ≈ N × the limit); keep counters in a shared store like Redis with atomic increments.",
          "Token bucket allows bursts; fixed windows double-burst at edges; sliding windows are smoother but use more memory.",
          "Decide whether to fail open or closed if the counter store is down.",
        ],
      },
      {
        title: "Notification system",
        points: [
          "Accept events fast, then deliver asynchronously via a topic with a queue and workers per channel (email, SMS, push).",
          "Retry with backoff, dead-letter what keeps failing, deduplicate by notification id.",
          "Check user preferences and per-user limits; give urgent messages (login codes) a priority queue.",
        ],
      },
      {
        title: "Typeahead",
        points: [
          "A request per keystroke: debounce on the client and cancel stale requests.",
          "Cache popular prefixes (browser, CDN, server); prefixes are heavily skewed.",
          "A trie with precomputed top-k completions per node; rebuilt offline from query logs and swapped in; shard by prefix.",
        ],
      },
      {
        title: "Video streaming",
        points: [
          "Uploads: object storage, then an async transcoding pipeline (chunked, parallel).",
          "Playback: adaptive bitrate (HLS/DASH) segments from a CDN.",
          "Metadata and view counts in separate stores from the video bytes.",
        ],
      },
    ],
    talkingPoints: [
      "Before designing, let me confirm the scale and which features matter most.",
      "The write path and read path have very different needs, so I'll design them separately.",
      "The bottleneck here is the fan-out for big accounts; here's how I'd handle it.",
    ],
  },
];

export const getCheatsheet = (moduleId: string | undefined) =>
  cheatsheets.find((c) => c.moduleId === moduleId);
