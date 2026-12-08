import { fmtMs } from "../course/metrics";
import {
  counterSteady,
  extraAtLeast,
  extraAtMost,
  latencyUnder,
  okAtLeast,
  originOkAtLeast,
  originOkAtMost,
  rule,
  staleUnder,
} from "./goals";
import type { Challenge } from "./types";

export const challenges: Challenge[] = [
  {
    id: "black-friday",
    title: "Black Friday, one server short",
    lessonId: "load-balancing",
    fromStep: 1,
    level: "easy",
    brief:
      "Traffic has jumped to 10 requests a second and Server 2 just crashed. The load balancer keeps sending it a third of all requests, and they're all failing. Get the site healthy again without touching traffic.",
    start: { "client.rps": 10, "s2.down": true, "lb.healthChecks": false, "s3.hidden": true },
    controls: ["lb.strategy", "lb.healthChecks", "s3.hidden"],
    goals: [okAtLeast(0.99)],
    hints: [
      "Why does the load balancer keep sending requests to a server that's down?",
      "Once it stops, are two servers enough for 10 requests a second?",
    ],
    solution: { "lb.healthChecks": true, "s3.hidden": false },
    explanation:
      "Health checks take the dead server out of rotation, and a third server adds the capacity two servers lack at this traffic.",
  },
  {
    id: "cache-it",
    title: "Database on fire",
    lessonId: "caching",
    fromStep: 1,
    level: "easy",
    brief:
      "Product pages read from the database on every request, and at 30 requests a second it can't keep up. You can't buy a bigger database this quarter. Make the pages fast and reliable again.",
    start: { "users.rps": 30, "cache.enabled": false, "cache.down": false },
    controls: ["cache.enabled", "cache.size", "cache.ttlMs"],
    goals: [
      okAtLeast(0.99),
      latencyUnder("p50", 1200),
      rule(
        "Cache size ≤ 200 items",
        (p) => Number(p("cache.size")) <= 200,
        (p) => String(p("cache.size")),
      ),
    ],
    hints: [
      "Most traffic goes to a small set of popular products.",
      "A cache that forgets things after half a second barely helps. How long can product pages safely be cached?",
    ],
    solution: { "cache.enabled": true, "cache.size": 200, "cache.ttlMs": 30_000 },
    explanation:
      "With skewed traffic a modest cache holds the popular items and answers most reads. A longer TTL keeps them warm, so the database sees only misses.",
  },
  {
    id: "stale-prices",
    title: "Customers see old prices",
    lessonId: "cache-invalidation",
    fromStep: 0,
    level: "medium",
    brief:
      "Prices change often, and the cache keeps serving the old ones for up to a minute. Support is getting complaints. Cut stale reads below 10%, but keep the cache doing its job: at least half of reads must still hit it.",
    start: { "app.writeRatio": 0.1, "cache.invalidation": "none", "cache.ttlMs": 60_000 },
    controls: ["cache.ttlMs", "cache.invalidation", "cache.eviction", "cache.size"],
    goals: [staleUnder(0.1), extraAtLeast("cache", "hitRate", 0.5, "Cache hit rate")],
    hints: [
      "A very short TTL cuts staleness, but what does it do to the hit rate?",
      "What could happen to a cached price at the moment it's changed?",
    ],
    solution: { "cache.invalidation": "delete" },
    explanation:
      "Deleting the cached item on every write means the next read fetches the new price. The TTL can stay long, so the hit rate stays high.",
  },
  {
    id: "read-your-writes",
    title: '"I just saved that!"',
    lessonId: "read-replicas",
    fromStep: 3,
    level: "medium",
    brief:
      "Reads go to replicas that lag 2 seconds behind. Users who update their profile and reload often see the old version. Fix it without taking the read load back onto the primary.",
    start: { "router.stickyAfterWriteMs": 0, "r1.lagMs": 2000, "r2.lagMs": 2000 },
    controls: ["router.stickyAfterWriteMs", "r1.hidden"],
    goals: [
      staleUnder(0.01),
      okAtLeast(0.99),
      rule(
        "Read replicas stay in use",
        (p) => p("r1.hidden") !== true,
        (p) => (p("r1.hidden") === true ? "removed" : "in use"),
      ),
    ],
    hints: [
      "Which reads are the stale ones? Reads of anything, or reads of something just written?",
      "Lag is about 2 s. For how long after a write should that key be read from the primary?",
    ],
    solution: { "router.stickyAfterWriteMs": 2500 },
    explanation:
      "Read-your-writes: after a write, reads of that key go to the primary for a little longer than the replication lag. Everything else still uses the replicas.",
  },
  {
    id: "hot-shard",
    title: "One shard melting",
    lessonId: "sharding",
    fromStep: 0,
    level: "medium",
    brief:
      "Users are split across shards by ID range, and the newest users (who are also the most active) all land on the last shard. It's overloaded while the others idle. Spread the load.",
    start: { "app.rps": 45, "router.strategy": "range" },
    controls: ["router.strategy", "s4.hidden"],
    goals: [okAtLeast(0.99), latencyUnder("p95", 3000)],
    hints: [
      "Does adding a shard help if all the hot IDs are still in one range?",
      "How could keys be spread so neighbours don't land together?",
    ],
    solution: { "router.strategy": "hash" },
    explanation:
      "Hashing the key scatters neighbouring IDs across all shards, so active users no longer pile onto one.",
  },
  {
    id: "flash-sale",
    title: "Flash sale backlog",
    lessonId: "message-queues",
    fromStep: 0,
    level: "medium",
    brief:
      "A flash sale is sending 10 orders a second. The order queue fills up, new orders get rejected, and the ones accepted wait ages. Accept every order and keep the wait under 5 seconds.",
    start: { "checkout.rps": 10, "w3.hidden": true, "queue.queueLimit": 40 },
    controls: ["w3.hidden", "queue.queueLimit", "queue.maxRetries"],
    goals: [
      originOkAtLeast("checkout", 0.99, "Orders accepted"),
      extraAtMost("queue", "oldestMs", 5000, "Oldest waiting", fmtMs),
    ],
    hints: [
      "A bigger queue stops rejections, but does it make orders go out faster?",
      "How many orders a second can two workers process?",
    ],
    solution: { "w3.hidden": false, "queue.queueLimit": 100 },
    explanation:
      "The queue absorbs bursts, but only more workers raise throughput. A third worker keeps up with the sale, so the queue drains instead of growing.",
  },
  {
    id: "email-outage",
    title: "Checkout down because of email",
    lessonId: "sync-async",
    fromStep: 0,
    level: "easy",
    brief:
      "The email provider is having an outage, and every checkout is failing because checkout waits for the confirmation email. You can't fix the provider. Get checkouts working.",
    start: { "shoppers.rps": 6, "email.down": true },
    controls: ["api.callTarget", "queue.hidden"],
    goals: [originOkAtLeast("shoppers", 0.99, "Checkouts OK"), latencyUnder("p50", 1000)],
    hints: ["Does the customer need the email to be sent before their order is confirmed?"],
    solution: { "queue.hidden": false, "api.callTarget": "queue" },
    explanation:
      "Putting the email on a queue takes it off the checkout path. Orders succeed now, and the emails go out once the provider recovers.",
  },
  {
    id: "retry-storm",
    title: "Stop the retry storm",
    lessonId: "timeouts-retries",
    fromStep: 0,
    level: "hard",
    brief:
      "Payments has started stalling on a quarter of calls. Orders has no timeout, so its threads hang until checkouts fail. Make checkouts reliable and keep p99 latency under 3 seconds. Payments' capacity is fixed.",
    start: {
      "payments.slowRate": 0.25,
      "order.timeoutMs": 0,
      "order.retries": 0,
      "order.backoffMs": 0,
      "order.jitter": false,
      "order.breaker": false,
    },
    controls: [
      "order.timeoutMs",
      "order.retries",
      "order.backoffMs",
      "order.jitter",
      "order.breaker",
    ],
    goals: [originOkAtLeast("shoppers", 0.97, "Checkouts OK"), latencyUnder("p99", 3000)],
    hints: [
      "First stop threads waiting forever. How long does a normal payment take?",
      "A stalled call usually works on a second try, as long as the retries don't arrive all at once.",
    ],
    solution: {
      "order.timeoutMs": 800,
      "order.retries": 2,
      "order.backoffMs": 200,
      "order.jitter": true,
    },
    explanation:
      "A timeout frees threads from stalled calls, a couple of retries recover them, and backoff with jitter spreads the retries so they don't pile onto Payments together.",
  },
  {
    id: "bot-flood",
    title: "A bot is eating the API",
    lessonId: "rate-limiting",
    fromStep: 0,
    level: "medium",
    brief:
      "One misbehaving client is sending 50 requests a second and real users are timing out. Protect real users, and cut what the bot gets served to under a third.",
    start: { "bot.rps": 50, "rl.enabled": false, "rl.perClient": false },
    controls: ["rl.enabled", "rl.perClient", "rl.limitRps", "rl.burst"],
    goals: [
      originOkAtLeast("users", 0.99, "Real users OK"),
      originOkAtMost("bot", 0.33, "Bot requests served"),
    ],
    hints: [
      "A single shared limit throttles everyone together.",
      "What's a fair limit for one client, given what real users send?",
    ],
    solution: { "rl.enabled": true, "rl.perClient": true, "rl.limitRps": 6, "rl.burst": 10 },
    explanation:
      "A per-client token bucket lets each well-behaved user through and turns the bot's excess into fast 429s before it reaches the workers.",
  },
  {
    id: "zone-outage",
    title: "A whole zone goes dark",
    lessonId: "redundancy-failover",
    fromStep: 1,
    level: "easy",
    brief:
      "Zone A has lost power and both of its servers are gone. Everything ran in one zone. Get the site back up.",
    start: {
      "a1.down": true,
      "a2.down": true,
      "b1.hidden": true,
      "b2.hidden": true,
      "users.rps": 12,
    },
    controls: ["b1.hidden", "lb.healthCheckMs", "lb.unhealthyAfter"],
    goals: [okAtLeast(0.99)],
    hints: ["Redundancy only helps if the copies don't share the failure."],
    solution: { "b1.hidden": false },
    explanation:
      "Servers in a second availability zone don't share Zone A's power, network or cooling, so they keep serving when it fails.",
  },
  {
    id: "rollback-now",
    title: "Roll back, fast",
    lessonId: "deployments",
    fromStep: 6,
    level: "easy",
    brief:
      "You just switched all traffic from blue to green, and green's new version fails 40% of requests. Blue still runs the old version. Every second counts.",
    start: {
      "lb.v2FailRate": 0.4,
      "lb.activeColor": "green",
      "s1.version": 1,
      "s2.version": 1,
      "s3.version": 2,
      "s4.version": 2,
    },
    controls: ["lb.activeColor", "lb.rolloutTo", "lb.canaryPercent"],
    goals: [okAtLeast(0.99)],
    hints: [
      "A rolling rollback works, but it restarts servers one at a time. Is there a quicker way?",
    ],
    solution: { "lb.activeColor": "blue" },
    explanation:
      "Blue-green's big advantage is the instant rollback: switch the load balancer back to blue, which never stopped running the old version.",
  },
  {
    id: "viral-shortener",
    title: "Survive the viral link",
    lessonId: "url-shortener",
    fromStep: 0,
    level: "medium",
    brief:
      "Your URL shortener is at 80 requests a second and 30% are new links from an API customer. The single database is drowning. Keep it up.",
    start: { "users.rps": 80, "users.writeRatio": 0.3, "cache.enabled": false, "db2.hidden": true },
    controls: ["cache.enabled", "db2.hidden"],
    goals: [okAtLeast(0.99), latencyUnder("p95", 1500)],
    hints: ["Caching helps clicks. What helps new links?"],
    solution: { "cache.enabled": true, "db2.hidden": false },
    explanation:
      "The cache absorbs the skewed clicks, and sharding by short code spreads the writes and the data across three databases.",
  },
  {
    id: "feed-at-scale",
    title: "Feeds at peak",
    lessonId: "news-feed",
    fromStep: 0,
    level: "hard",
    brief:
      "Evening peak: 30 feed loads a second, and every one queries all three post shards. Feeds are failing. Make them load reliably in under a second, and make sure new posts still reach people's feeds.",
    start: {
      "readers.rps": 30,
      "timeline.hidden": false,
      "fanq.hidden": false,
      "fanout.hidden": false,
    },
    controls: ["router.readTo", "router.writeTo"],
    goals: [
      originOkAtLeast("readers", 0.99, "Feeds loaded"),
      latencyUnder("p95", 1000),
      rule(
        "New posts reach timelines",
        (p) => p("router.readTo") !== "timeline" || p("router.writeTo") === "fanq",
        (p) => (p("router.readTo") !== "timeline" || p("router.writeTo") === "fanq" ? "yes" : "no"),
      ),
    ],
    hints: [
      "Feeds are read far more often than posts are written. Where should the expensive work happen?",
      "If feeds come from precomputed timelines, something has to write posts into them.",
    ],
    solution: { "router.readTo": "timeline", "router.writeTo": "fanq" },
    explanation:
      "Fan-out on write: each post is copied into followers' timelines in the background, so a feed load becomes one cheap lookup.",
  },
  {
    id: "botnet",
    title: "The botnet",
    lessonId: "ddos",
    fromStep: 3,
    level: "medium",
    brief:
      "40 requests a second are coming from 5,000 different addresses, so the per-IP limit isn't catching them. Real users are failing. Block most of the attack.",
    start: {},
    controls: ["edge.enabled", "edge.waf", "edge.wafDetectRate"],
    goals: [
      originOkAtLeast("users", 0.99, "Real users OK"),
      originOkAtMost("attacker", 0.2, "Attack served"),
    ],
    hints: ["Each address stays under the limit. What else can tell a bot from a person?"],
    solution: { "edge.waf": true },
    explanation:
      "A WAF looks at fingerprints, behaviour and reputation rather than just the address, which catches distributed attacks a per-IP limit can't.",
  },
  {
    id: "double-charge",
    title: "Charged twice",
    lessonId: "api-design",
    fromStep: 3,
    level: "medium",
    brief:
      "Customers are reporting double charges. The app retries orders that time out, but many of those orders had actually gone through. Stop the duplicates without making more checkouts fail.",
    start: {},
    controls: ["api.timeoutMs", "api.retries", "orders.idempotencyKeys"],
    goals: [counterSteady("duplicates", "No new duplicate charges"), okAtLeast(0.99)],
    hints: [
      "Turning retries off stops duplicates, but what happens to the orders that time out?",
      "How could the service recognise a retry of an order it already processed?",
    ],
    solution: { "orders.idempotencyKeys": true },
    explanation:
      "An idempotency key sent with each order and reused on retries lets the service return the original result instead of charging again, so retries stay safe.",
  },
  {
    id: "stay-up",
    title: "Stay up during the split",
    lessonId: "cap-consistency",
    fromStep: 2,
    level: "easy",
    brief:
      "A network partition has cut the leader off from the other two copies, and the database is refusing writes. This data is a shopping cart: a slightly stale cart is fine, an error is not. Keep every request succeeding.",
    start: {},
    controls: ["router.quorum", "n1.replication"],
    goals: [okAtLeast(0.99)],
    hints: ["Which matters more for a cart during a partition: consistency or availability?"],
    solution: { "router.quorum": false },
    explanation:
      "Dropping the majority requirement makes the cart AP: writes keep landing on the reachable copy, and the others reconcile when the partition heals.",
  },
  {
    id: "lost-tickets",
    title: "Double-sold tickets",
    lessonId: "transactions",
    fromStep: 0,
    level: "medium",
    brief:
      "Two buyers sometimes get the same seat: purchases read the seat count and write it back, overwriting each other. Stop the lost updates, and keep at least 95% of purchases succeeding.",
    start: { "db.concurrency": "none" },
    controls: ["db.concurrency"],
    goals: [counterSteady("lostUpdates", "No new lost updates"), okAtLeast(0.95)],
    hints: [
      "Locks serialize writers. Optimistic control lets them race and rejects the loser.",
      "With purchases spread over many events, conflicts are rare.",
    ],
    solution: { "db.concurrency": "locks" },
    explanation:
      "Concurrency control stops one write silently overwriting another. Locks make conflicting purchases wait their turn; optimistic control rejects the conflicting one so it can retry.",
  },
  {
    id: "slow-search",
    title: "The slow query",
    lessonId: "indexes",
    fromStep: 1,
    level: "easy",
    brief:
      "The orders table has grown to two million rows, and the order lookup query now scans all of them. Pages take seconds. Fix it, but don't slow writes down with indexes nobody needs.",
    start: { "db.indexes": 0, "db.rows": 2000 },
    controls: ["db.indexes"],
    goals: [
      latencyUnder("p50", 800),
      okAtLeast(0.99),
      rule(
        "At most 2 indexes",
        (p) => Number(p("db.indexes")) <= 2,
        (p) => String(p("db.indexes")),
      ),
    ],
    hints: ["One index on the column the query filters by is enough."],
    solution: { "db.indexes": 1 },
    explanation:
      "An index lets the database find matching rows directly instead of scanning the table. Each extra index costs time on every write.",
  },
];
