import type { Behaviour, Job, RuntimeNode, SimContext } from "../runtime";
import { bool, bump, isOffline, num, recordResidence, residenceP50, str } from "../runtime";
import type { Packet } from "../types";

interface DbMem {
  /** key → time of the last committed write (primaries). */
  commits?: Record<number, number>;
  /** key → version, bumped on each committed write (for concurrency control). */
  versions?: Record<number, number>;
  /** key → packet id holding the row lock. */
  locks?: Record<number, number>;
  /** Original request ids whose write was applied (for duplicate detection). */
  applied?: Record<number, true>;
  /** Times of recent duplicate writes, for a rolling count. */
  duplicateTimes?: number[];
}

interface DbJob extends Job {
  version?: number;
  blocked?: boolean;
  /** When it joined the queue, if it waited. */
  queuedAt?: number;
}

const db = (node: RuntimeNode) => node.mem as DbMem;

/**
 * Time to serve one request:
 * - `serviceMs`, plus `slowMs` for a `slowRate` share of requests
 * - with `rows` (thousands): reads scan the table unless `indexes` ≥ 1, writes pay `indexCostMs` per index
 * - with `replication: "sync"`: writes also wait `syncWaitMs` for a replica to confirm
 * - reads returning `itemsPerResponse` items pay `msPerItem` each (unpaginated list endpoints)
 */
function serviceTime(node: RuntimeNode, packet: Packet, ctx: SimContext): number {
  let t = num(node.props, "serviceMs", 300);
  const slowRate = num(node.props, "slowRate", 0);
  if (slowRate > 0 && ctx.rng() < slowRate) t += num(node.props, "slowMs", 0);
  if (node.props.rows !== undefined) {
    const indexes = num(node.props, "indexes", 0);
    if (packet.op === "write") t += indexes * num(node.props, "indexCostMs", 40);
    else if (indexes < 1) t += num(node.props, "rows", 0) * num(node.props, "scanMsPerKRows", 2);
  }
  if (packet.op === "write" && str(node.props, "replication", "async") === "sync")
    t += num(node.props, "syncWaitMs", 0);
  if (packet.op === "write") t += num(node.props, "writeExtraMs", 0);
  else t += num(node.props, "itemsPerResponse", 0) * num(node.props, "msPerItem", 0);
  // TLS: a share of requests open a new connection and pay for a full handshake.
  const handshakes = num(node.props, "handshakeRatio", 0);
  if (handshakes > 0 && ctx.rng() < handshakes) t += num(node.props, "handshakeMs", 0);
  return t;
}

/** Replicas: a read of a key written less than `lagMs` ago (on an async primary) is stale. */
function markStale(node: RuntimeNode, packet: Packet, ctx: SimContext) {
  const primaryId = str(node.props, "replicaOf", "");
  if (!primaryId || packet.key === undefined || packet.op === "write") return;
  const primary = ctx.node(primaryId);
  if (str(primary.props, "replication", "async") === "sync") return;
  const lastWrite = db(primary).commits?.[packet.key];
  if (lastWrite !== undefined && ctx.now - lastWrite < num(node.props, "lagMs", 0))
    packet.stale = true;
}

/** Commit a write. Returns false if it must be rejected (optimistic concurrency conflict). */
function commit(node: RuntimeNode, job: DbJob, ctx: SimContext): boolean {
  const key = job.packet.key;
  if (key === undefined) return true;
  const m = db(node);
  const versions = (m.versions ??= {});
  const mode = str(node.props, "concurrency", "");
  const changed = job.version !== undefined && (versions[key] ?? 0) !== job.version;
  if (mode === "optimistic" && changed) {
    bump(ctx, "conflicts");
    return false;
  }
  if (mode === "none" && changed) bump(ctx, "lostUpdates");
  versions[key] = (versions[key] ?? 0) + 1;
  (m.commits ??= {})[key] = ctx.now;
  if (m.locks?.[key] === job.packet.id) delete m.locks[key];
  return true;
}

/**
 * With `trackDuplicates`, a write whose original request was already applied (a retry after a
 * timeout) is a duplicate, e.g. a second charge. With `idempotencyKeys`, it's recognised and
 * answered without applying it again.
 */
function applyWrite(node: RuntimeNode, job: DbJob, ctx: SimContext): boolean {
  const original = job.packet.parentId;
  if (bool(node.props, "trackDuplicates") && original !== undefined) {
    const m = db(node);
    const applied = (m.applied ??= {});
    if (applied[original]) {
      if (bool(node.props, "idempotencyKeys")) {
        bump(ctx, "deduped");
        return true;
      }
      bump(ctx, "duplicates");
      (m.duplicateTimes ??= []).push(ctx.now);
    }
    applied[original] = true;
  }
  return commit(node, job, ctx);
}

/**
 * Sessions kept in server memory (`localSessions`): a user's session lives on the server that
 * logged them in. A request landing elsewhere fails ("please log in again").
 */
function checkSession(node: RuntimeNode, packet: Packet, ctx: SimContext): boolean {
  if (!bool(node.props, "localSessions") || packet.key === undefined) return true;
  const owners = ((ctx.shared.sessionOwner as Record<number, string> | undefined) ??= {});
  const owner = owners[packet.key];
  if (owner === undefined) {
    owners[packet.key] = node.spec.id;
    return true;
  }
  if (owner === node.spec.id) return true;
  const ownerNode = ctx.node(owner);
  if (isOffline(ownerNode) || !bool(ownerNode.props, "localSessions")) {
    owners[packet.key] = node.spec.id; // their session died with the old server
    bump(ctx, "loggedOut");
    return false;
  }
  owners[packet.key] = node.spec.id; // they log in again here, and stay put if routing is sticky
  bump(ctx, "sessionMisses");
  return false;
}

/** Writes lost when an async primary crashes: those its replicas hadn't received yet. */
function countLostWrites(node: RuntimeNode, ctx: SimContext) {
  if (str(node.props, "replication", "async") === "sync") return;
  const replicas = ctx
    .nodes()
    .filter((n) => str(n.props, "replicaOf", "") === node.spec.id && !bool(n.props, "hidden"));
  if (replicas.length === 0) return;
  const lag = Math.min(...replicas.map((r) => num(r.props, "lagMs", 0)));
  const commits = db(node).commits ?? {};
  const lost = Object.values(commits).filter((t) => ctx.now - t < lag).length;
  if (lost > 0) bump(ctx, "lostWrites", lost);
}

function startJob(node: RuntimeNode, packet: Packet, ctx: SimContext): DbJob {
  const job: DbJob = { packet, remaining: serviceTime(node, packet, ctx), startedAt: ctx.now };
  if (packet.op === "write" && packet.key !== undefined && str(node.props, "concurrency", "")) {
    job.version = db(node).versions?.[packet.key] ?? 0;
  }
  return job;
}

function startJobs(node: RuntimeNode, ctx: SimContext) {
  const capacity = num(node.props, "capacity", 1);
  while (node.active.length < capacity && node.queue.length > 0) {
    const packet = node.queue.shift()!;
    const job = startJob(node, packet, ctx);
    const queued = node.mem.queuedAt as Map<number, number> | undefined;
    job.queuedAt = queued?.get(packet.id);
    queued?.delete(packet.id);
    node.active.push(job);
  }
}

/** Row locks: a write waits (holding its connection) while another write holds the same key. */
function tryLock(node: RuntimeNode, job: DbJob): boolean {
  if (
    str(node.props, "concurrency", "") !== "locks" ||
    job.packet.op !== "write" ||
    job.packet.key === undefined
  )
    return true;
  const locks = (db(node).locks ??= {});
  const holder = locks[job.packet.key];
  if (holder === undefined || holder === job.packet.id) {
    locks[job.packet.key] = job.packet.id;
    // With a lock held, re-read the current version: no one else can change it now.
    job.version = db(node).versions?.[job.packet.key] ?? 0;
    return true;
  }
  return false;
}

/**
 * Processes up to `capacity` requests at once. Extra requests wait in a queue of `queueLimit`.
 * Each response fails with `failRate`. Also models replication, indexes, row locking and
 * in-memory sessions (see the helpers above).
 *
 * `rejectWhenFull`: send a 503 straight back instead of silently dropping the request
 * (and do the same when down). Services that other services call use this.
 */
export function createServer({ rejectWhenFull }: { rejectWhenFull: boolean }): Behaviour {
  const refuse = (packet: Packet, node: RuntimeNode, ctx: SimContext) => {
    if (rejectWhenFull) ctx.fail(packet, node);
    else ctx.drop(packet, node);
  };

  const flush = (node: RuntimeNode, ctx: SimContext) => {
    for (const job of node.active) refuse(job.packet, node, ctx);
    for (const p of node.queue) refuse(p, node, ctx);
    node.active = [];
    node.queue = [];
    if (db(node).locks) db(node).locks = {};
  };

  return {
    onArrive(packet, node, ctx) {
      if (packet.kind === "healthCheck") {
        if (isOffline(node)) ctx.discard(packet);
        else ctx.respond(packet);
        return { kind: "held" };
      }
      if (isOffline(node)) {
        refuse(packet, node, ctx);
        return { kind: "held" };
      }
      if (!checkSession(node, packet, ctx)) {
        ctx.fail(packet, node);
        return { kind: "held" };
      }
      const capacity = num(node.props, "capacity", 1);
      const queueLimit = num(node.props, "queueLimit", 10);
      if (node.active.length < capacity) node.active.push(startJob(node, packet, ctx));
      else if (node.queue.length < queueLimit) {
        ((node.mem.queuedAt as Map<number, number> | undefined) ??= new Map()).set(
          packet.id,
          ctx.now,
        );
        node.queue.push(packet);
      } else refuse(packet, node, ctx);
      return { kind: "held" };
    },

    tick(node, dt, ctx) {
      if (isOffline(node)) return;
      let finished = false;
      for (const job of node.active as DbJob[]) {
        job.blocked = !tryLock(node, job);
        if (job.blocked) continue;
        job.remaining -= dt;
        if (job.remaining <= 0) finished = true;
      }
      if (finished) {
        const done = node.active.filter((j) => j.remaining <= 0) as DbJob[];
        node.active = node.active.filter((j) => j.remaining > 0);
        const failRate = num(node.props, "failRate", 0);
        for (const job of done) {
          node.served++;
          recordResidence(node, ctx.now - (job.queuedAt ?? job.startedAt ?? ctx.now), ctx.now);
          if (failRate > 0 && ctx.rng() < failRate) job.packet.ok = false;
          else if (job.packet.op === "write") job.packet.ok = applyWrite(node, job, ctx);
          else markStale(node, job.packet, ctx);
          ctx.respond(job.packet);
        }
      }
      startJobs(node, ctx);
    },

    onPropChange(node, key, _value, ctx) {
      if ((key === "down" || key === "hidden") && isOffline(node)) {
        if (key === "down") countLostWrites(node, ctx);
        flush(node, ctx);
      }
      if (key === "capacity") startJobs(node, ctx);
    },

    extra(node, ctx) {
      const locks = db(node).locks;
      const dups = db(node).duplicateTimes ?? [];
      while (dups.length && dups[0] < ctx.now - 10_000) dups.shift();
      return {
        duplicates: dups.length,
        blocked: (node.active as DbJob[]).filter((j) => j.blocked).length,
        locks: locks ? Object.keys(locks).length : 0,
        p50Ms: residenceP50(node, ctx.now),
      };
    },
  };
}

export const server = createServer({ rejectWhenFull: false });
export const service = createServer({ rejectWhenFull: true });
