import type { Behaviour, Job, RuntimeNode, SimContext } from "../runtime";
import { bool, bump, isOffline, num, recordResidence, residenceP50, str } from "../runtime";
import type { Packet } from "../types";

type BreakerState = "closed" | "open" | "half-open";

interface BreakerMem {
  state: BreakerState;
  openedAt: number;
  outcomes: { t: number; ok: boolean }[];
  trialInFlight: boolean;
}

const OUTCOME_WINDOW_MS = 10_000;
const OUTCOME_MAX = 20;
const MIN_CALLS = 10;

function breaker(node: RuntimeNode): BreakerMem {
  return ((node.mem.breaker as BreakerMem | undefined) ??= {
    state: "closed",
    openedAt: 0,
    outcomes: [],
    trialInFlight: false,
  });
}

export function breakerState(node: RuntimeNode): BreakerState {
  return breaker(node).state;
}

function recordOutcome(node: RuntimeNode, ok: boolean, ctx: SimContext) {
  const b = breaker(node);
  if (b.state === "half-open") {
    b.trialInFlight = false;
    if (ok) {
      b.state = "closed";
      b.outcomes = [];
    } else {
      b.state = "open";
      b.openedAt = ctx.now;
    }
    return;
  }
  b.outcomes.push({ t: ctx.now, ok });
  const cutoff = ctx.now - OUTCOME_WINDOW_MS;
  b.outcomes = b.outcomes.filter((o) => o.t >= cutoff).slice(-OUTCOME_MAX);
  if (!bool(node.props, "breaker") || b.state !== "closed") return;
  const failures = b.outcomes.filter((o) => !o.ok).length;
  const threshold = num(node.props, "breakerThreshold", 0.5);
  if (b.outcomes.length >= MIN_CALLS && failures / b.outcomes.length >= threshold) {
    b.state = "open";
    b.openedAt = ctx.now;
  }
}

function backoffMs(node: RuntimeNode, attempt: number, ctx: SimContext): number {
  const base = num(node.props, "backoffMs", 0);
  if (base <= 0) return 0;
  const exp = base * 2 ** Math.max(0, attempt - 1);
  return bool(node.props, "jitter") ? ctx.rng() * exp : exp;
}

function finish(node: RuntimeNode, job: Job, ok: boolean, ctx: SimContext) {
  node.active = node.active.filter((j) => j !== job);
  // Feature flag: the new code path fails `flagFailRate` of the time.
  if (ok && job.flagged && ctx.rng() < num(node.props, "flagFailRate", 0)) {
    ok = false;
    bump(ctx, "flagErrors");
    ((node.mem.flagErrs as number[] | undefined) ??= []).push(ctx.now);
  }
  // Sessions: the session store says this token was revoked.
  if (ok && str(node.props, "auth", "") === "session" && isRevoked(node, job.packet)) {
    ok = false;
    bump(ctx, "revokedBlocked");
  }
  job.packet.ok = ok;
  if (ok) node.served++;
  const arrived = (node.mem.arrivals as Map<number, number> | undefined)?.get(job.packet.id);
  if (arrived !== undefined) {
    recordResidence(node, ctx.now - arrived, ctx.now);
    (node.mem.arrivals as Map<number, number>).delete(job.packet.id);
  }
  ctx.respond(job.packet);
  startQueued(node, ctx);
}

function startQueued(node: RuntimeNode, ctx: SimContext) {
  const capacity = num(node.props, "capacity", 1);
  while (node.active.length < capacity && node.queue.length > 0) {
    node.active.push(newJob(node, node.queue.shift()!, ctx));
  }
}

function newJob(node: RuntimeNode, packet: Packet, ctx: SimContext): Job {
  const flagged =
    num(node.props, "flagPercent", 0) > 0 && ctx.rng() < num(node.props, "flagPercent", 0);
  const remaining =
    num(node.props, "workMs", 30) + (flagged ? num(node.props, "flagExtraMs", 0) : 0);
  return { packet, remaining, phase: "work", attempt: 0, flagged };
}

/** Requests from the client named in `revokedClient` carry a token that was revoked. */
function isRevoked(node: RuntimeNode, packet: Packet): boolean {
  return (
    bool(node.props, "revoked") &&
    !!packet.origin &&
    packet.origin === str(node.props, "revokedClient", "")
  );
}

/** Make (or skip, if the breaker is open) the next downstream call for a job. */
function call(node: RuntimeNode, job: Job, ctx: SimContext) {
  const b = breaker(node);
  if (bool(node.props, "breaker")) {
    if (b.state === "open") {
      const cooldown = num(node.props, "breakerCooldownMs", 3000);
      if (ctx.now - b.openedAt < cooldown) return finish(node, job, false, ctx); // fail fast
      b.state = "half-open";
      b.trialInFlight = false;
    }
    if (b.state === "half-open") {
      if (b.trialInFlight) return finish(node, job, false, ctx);
      b.trialInFlight = true;
    }
  }
  // JWT auth needs no session lookup: the token is checked locally.
  if (str(node.props, "auth", "") === "jwt") return finish(node, job, true, ctx);
  const explicit = str(node.props, "callTarget", "");
  if (explicit === "none") return finish(node, job, true, ctx);
  const target =
    explicit || ctx.outgoing(node.spec.id).find((id) => !bool(ctx.node(id).props, "hidden"));
  if (!target) return finish(node, job, true, ctx); // nothing to call: done after its own work
  job.attempt = (job.attempt ?? 0) + 1;
  job.child = ctx.send(node.spec.id, target, job.attempt > 1 ? "retry" : "request", job.packet.id, {
    key: job.packet.key,
    op: job.packet.op,
    origin: job.packet.origin,
  });
  job.startedAt = ctx.now;
  job.phase = "calling";
}

function attemptFailed(node: RuntimeNode, job: Job, ctx: SimContext) {
  const retries = num(node.props, "retries", 0);
  if ((job.attempt ?? 0) <= retries) {
    job.phase = "waiting";
    job.child = undefined;
    job.wakeAt = ctx.now + backoffMs(node, job.attempt ?? 1, ctx);
  } else {
    finish(node, job, false, ctx);
  }
}

/**
 * A service with a thread pool that calls one downstream dependency per request.
 *
 * Each incoming request holds a thread (`capacity`) for its own work (`workMs`) and for the
 * whole downstream call. Callers can set `timeoutMs`, `retries`, `backoffMs` + `jitter`, and a
 * circuit `breaker` (opens at `breakerThreshold` failures over the last calls, stays open for
 * `breakerCooldownMs`, then lets one trial call through).
 */
export const app: Behaviour = {
  onArrive(packet, node, ctx) {
    if (packet.kind === "healthCheck") {
      if (isOffline(node)) ctx.discard(packet);
      else ctx.respond(packet);
      return { kind: "held" };
    }
    if (isOffline(node)) {
      ctx.fail(packet, node);
      return { kind: "held" };
    }
    // JWT: a revoked token keeps working until it expires (`tokenTtlMs` after revocation).
    if (str(node.props, "auth", "") === "jwt" && isRevoked(node, packet)) {
      const revokedAt = (node.mem.revokedAt as number | undefined) ?? ctx.now;
      if (ctx.now - revokedAt >= num(node.props, "tokenTtlMs", 60_000)) {
        bump(ctx, "revokedBlocked");
        ctx.fail(packet, node);
        return { kind: "held" };
      }
      bump(ctx, "revokedAccepted");
    }
    ((node.mem.arrivals as Map<number, number> | undefined) ??= new Map()).set(packet.id, ctx.now);
    const capacity = num(node.props, "capacity", 1);
    if (node.active.length < capacity) node.active.push(newJob(node, packet, ctx));
    else if (node.queue.length < num(node.props, "queueLimit", 10)) node.queue.push(packet);
    else ctx.fail(packet, node);
    return { kind: "held" };
  },

  tick(node, dt, ctx) {
    if (isOffline(node)) return;
    const timeout = num(node.props, "timeoutMs", 0);
    for (const job of [...node.active]) {
      if (job.phase === "work") {
        job.remaining -= dt;
        if (job.remaining <= 0) call(node, job, ctx);
      } else if (job.phase === "waiting") {
        if (ctx.now >= (job.wakeAt ?? 0)) call(node, job, ctx);
      } else if (job.phase === "calling" && timeout > 0 && job.child) {
        if (ctx.now - (job.startedAt ?? 0) >= timeout) {
          job.child.abandoned = true;
          recordOutcome(node, false, ctx);
          attemptFailed(node, job, ctx);
        }
      }
    }
  },

  onResponse(packet, node, ctx) {
    if (packet.abandoned) return;
    const job = node.active.find((j) => j.child === packet);
    if (!job) return;
    recordOutcome(node, packet.ok, ctx);
    if (packet.ok) finish(node, job, true, ctx);
    else attemptFailed(node, job, ctx);
  },

  onPropChange(node, key, _value, ctx) {
    if ((key === "down" || key === "hidden") && isOffline(node)) {
      for (const job of node.active) {
        if (job.child) job.child.abandoned = true;
        ctx.fail(job.packet, node);
      }
      for (const p of node.queue) ctx.fail(p, node);
      node.active = [];
      node.queue = [];
    }
    if (key === "revoked" && node.props.revoked === true) node.mem.revokedAt = ctx.now;
    if (key === "breaker") {
      const b = breaker(node);
      b.state = "closed";
      b.outcomes = [];
      b.trialInFlight = false;
    }
    if (key === "capacity") startQueued(node, ctx);
  },

  extra(node, ctx) {
    const errs = (node.mem.flagErrs as number[] | undefined) ?? [];
    while (errs.length && errs[0] < ctx.now - 10_000) errs.shift();
    return { p50Ms: residenceP50(node, ctx.now), flagErrors: errs.length };
  },

  describe(node) {
    if (!bool(node.props, "breaker")) return;
    const state = breaker(node).state;
    if (state === "open") return { badge: "breaker OPEN", tone: "bad" };
    if (state === "half-open") return { badge: "breaker half-open", tone: "warn" };
    return { badge: "breaker closed", tone: "good" };
  },
};
