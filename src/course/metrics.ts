import type { Tone } from "../engine/types";
import type { LessonMetric, MetricContext } from "./types";

export const fmtMs = (ms: number) =>
  ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
export const fmtPct = (v: number) => `${Math.round(v * 100)}%`;

const byRate = (v: number, good: number, warn: number): Tone =>
  v >= good ? "good" : v >= warn ? "warn" : "bad";

const num = (ctx: MetricContext, target: `${string}.${string}`, fallback: number) => {
  const v = ctx.prop(target);
  return typeof v === "number" ? v : fallback;
};

export function successRate(label = "Requests OK"): LessonMetric {
  return {
    label,
    text: ({ snap }) => fmtPct(snap.metrics.successRate),
    tone: ({ snap }) => byRate(snap.metrics.successRate, 0.99, 0.9),
  };
}

export function originSuccess(origin: string, label: string, invert = false): LessonMetric {
  const rate = (ctx: MetricContext) => ctx.snap.metrics.byOrigin[origin]?.successRate ?? 1;
  return {
    label,
    text: (ctx) => (ctx.snap.metrics.byOrigin[origin] ? fmtPct(rate(ctx)) : "—"),
    tone: (ctx) => (invert ? "neutral" : byRate(rate(ctx), 0.99, 0.9)),
  };
}

export function latency(which: "p50" | "p95" | "p99", warnMs: number, badMs: number): LessonMetric {
  return {
    label: `${which} latency`,
    text: ({ snap }) => fmtMs(snap.metrics[which]),
    tone: ({ snap }) =>
      snap.metrics[which] >= badMs ? "bad" : snap.metrics[which] >= warnMs ? "warn" : "good",
  };
}

export function busy(nodeId: string, label: string): LessonMetric {
  return {
    label,
    text: ({ snap }) => {
      const n = snap.nodes[nodeId];
      return n ? `${n.active} / ${n.capacity} busy` : "—";
    },
    tone: ({ snap }) => {
      const u = snap.nodes[nodeId]?.utilization ?? 0;
      return u >= 0.95 ? "bad" : u >= 0.75 ? "warn" : "good";
    },
  };
}

/** Offered load ÷ capacity: arrivals/s × average service time ÷ slots. Above 1× the node falls behind. */
export function loadOn(nodeId: string, label: string): LessonMetric {
  const load = (ctx: MetricContext) => {
    const n = ctx.snap.nodes[nodeId];
    if (!n) return 0;
    const avgMs =
      num(ctx, `${nodeId}.serviceMs`, 300) +
      num(ctx, `${nodeId}.slowRate`, 0) * num(ctx, `${nodeId}.slowMs`, 0);
    return (n.arrivalRate * avgMs) / 1000 / Math.max(1, n.capacity);
  };
  return {
    label,
    text: (ctx) => `${load(ctx).toFixed(load(ctx) < 1 ? 2 : 1)}×`,
    tone: (ctx) => (load(ctx) >= 1 ? "bad" : load(ctx) >= 0.75 ? "warn" : "good"),
  };
}

export function badgeOf(nodeId: string, label: string): LessonMetric {
  return {
    label,
    text: ({ snap }) => snap.nodes[nodeId]?.badge ?? "—",
    tone: ({ snap }) => snap.nodes[nodeId]?.badgeTone ?? "neutral",
  };
}

export function throughput(label = "Served"): LessonMetric {
  return {
    label,
    text: ({ snap }) => `${snap.metrics.throughput.toFixed(1)}/s`,
    tone: () => "neutral",
  };
}

const extraOf = (ctx: MetricContext, nodeId: string, key: string) =>
  ctx.snap.nodes[nodeId]?.extra?.[key] ?? 0;

const cacheOn = (ctx: MetricContext, nodeId: string) => {
  const n = ctx.snap.nodes[nodeId];
  return Boolean(ctx.prop(`${nodeId}.enabled`)) && !!n && !n.down && !n.hidden;
};

/** Cache hit rate from a cache node. */
export function hitRate(nodeId: string, label = "Cache hit rate"): LessonMetric {
  return {
    label,
    text: (ctx) => (cacheOn(ctx, nodeId) ? fmtPct(extraOf(ctx, nodeId, "hitRate")) : "off"),
    tone: (ctx) => {
      if (!cacheOn(ctx, nodeId)) return "neutral";
      return byRate(extraOf(ctx, nodeId, "hitRate"), 0.7, 0.4);
    },
  };
}

export function queueWaiting(nodeId: string, label = "Waiting"): LessonMetric {
  return {
    label,
    text: (ctx) => `${extraOf(ctx, nodeId, "depth")} msgs`,
    tone: (ctx) => {
      const limit = num(ctx, `${nodeId}.queueLimit`, 100);
      const frac = extraOf(ctx, nodeId, "depth") / Math.max(1, limit);
      return frac >= 0.9 ? "bad" : frac >= 0.3 ? "warn" : "good";
    },
  };
}

export function oldestWaiting(nodeId: string, label = "Oldest waiting"): LessonMetric {
  return {
    label,
    text: (ctx) => fmtMs(extraOf(ctx, nodeId, "oldestMs")),
    tone: (ctx) => {
      const ms = extraOf(ctx, nodeId, "oldestMs");
      return ms >= 10_000 ? "bad" : ms >= 3000 ? "warn" : "good";
    },
  };
}

export function deadLetters(nodeId: string, label = "Dead letters"): LessonMetric {
  return {
    label,
    text: (ctx) => String(extraOf(ctx, nodeId, "deadLetters")),
    tone: (ctx) => (extraOf(ctx, nodeId, "deadLetters") > 0 ? "warn" : "good"),
  };
}

export function staleReads(label = "Stale reads"): LessonMetric {
  return {
    label,
    text: ({ snap }) => fmtPct(snap.metrics.staleRate),
    tone: ({ snap }) =>
      snap.metrics.staleRate > 0.05 ? "bad" : snap.metrics.staleRate > 0 ? "warn" : "good",
  };
}

/** p95 latency for one group of users (a client node). */
export function originLatency(
  origin: string,
  label: string,
  warnMs: number,
  badMs: number,
  which: "p50" | "p95" = "p95",
): LessonMetric {
  const p95 = (ctx: MetricContext) => ctx.snap.metrics.byOrigin[origin]?.[which] ?? 0;
  return {
    label,
    text: (ctx) => (ctx.snap.metrics.byOrigin[origin] ? fmtMs(p95(ctx)) : "—"),
    tone: (ctx) => (p95(ctx) >= badMs ? "bad" : p95(ctx) >= warnMs ? "warn" : "good"),
  };
}

/** A simulation-wide counter such as lostWrites or loggedOut. */
export function counter(name: string, label: string, goodWhenZero = true): LessonMetric {
  return {
    label,
    text: ({ snap }) => String(snap.counters[name] ?? 0),
    tone: ({ snap }) =>
      (snap.counters[name] ?? 0) === 0 ? "good" : goodWhenZero ? "bad" : "neutral",
  };
}

/** A node-specific number from `extra`. */
export function extraNum(
  nodeId: string,
  key: string,
  label: string,
  format: (v: number) => string,
  tone?: (v: number) => Tone,
): LessonMetric {
  return {
    label,
    text: (ctx) => format(extraOf(ctx, nodeId, key)),
    tone: (ctx) => tone?.(extraOf(ctx, nodeId, key)) ?? "neutral",
  };
}

/** Busiest of several nodes (shards, DB nodes) by offered load, ignoring hidden ones. */
export function hottest(nodeIds: string[], label = "Hottest node"): LessonMetric {
  const load = (ctx: MetricContext, id: string) => {
    const n = ctx.snap.nodes[id];
    if (!n) return 0;
    return (n.arrivalRate * num(ctx, `${id}.serviceMs`, 300)) / 1000 / Math.max(1, n.capacity);
  };
  const pick = (ctx: MetricContext) => {
    let best: number | null = null;
    for (const id of nodeIds) {
      const n = ctx.snap.nodes[id];
      if (!n || n.hidden) continue;
      const l = load(ctx, id);
      if (best === null || l > best) best = l;
    }
    return best;
  };
  return {
    label,
    text: (ctx) => {
      const b = pick(ctx);
      return b === null ? "—" : `${b.toFixed(b < 1 ? 2 : 1)}× load`;
    },
    tone: (ctx) => {
      const u = pick(ctx) ?? 0;
      return u >= 1 ? "bad" : u >= 0.75 ? "warn" : "good";
    },
  };
}

/** Shows a prop's current value, e.g. which node is the primary. */
export function propValue(
  target: `${string}.${string}`,
  label: string,
  names: Record<string, string> = {},
): LessonMetric {
  return {
    label,
    text: (ctx) => {
      const v = String(ctx.prop(target) ?? "—");
      return names[v] ?? v;
    },
    tone: () => "neutral",
  };
}

/** Median time requests spend inside one node: one span of a trace. */
export function nodeTime(
  nodeId: string,
  label: string,
  warnMs: number,
  badMs: number,
): LessonMetric {
  const v = (ctx: MetricContext) => extraOf(ctx, nodeId, "p50Ms");
  return {
    label,
    text: (ctx) => (v(ctx) > 0 ? fmtMs(v(ctx)) : "—"),
    tone: (ctx) => (v(ctx) >= badMs ? "bad" : v(ctx) >= warnMs ? "warn" : "good"),
  };
}

/** An alert on the user-facing error rate. */
export function errorAlert(threshold = 0.05): LessonMetric {
  return {
    label: `Alert: errors > ${Math.round(threshold * 100)}%`,
    text: ({ snap }) =>
      snap.metrics.errorRate > threshold
        ? `FIRING ${fmtPct(snap.metrics.errorRate)}`
        : `OK ${fmtPct(snap.metrics.errorRate)}`,
    tone: ({ snap }) =>
      snap.metrics.errorRate > threshold ? "bad" : snap.metrics.errorRate > 0 ? "warn" : "good",
  };
}

/** A 0–1 prop shown as a percentage, e.g. a feature flag's rollout. */
export function percentProp(target: `${string}.${string}`, label: string): LessonMetric {
  return {
    label,
    text: (ctx) => fmtPct(Number(ctx.prop(target) ?? 0)),
    tone: () => "neutral",
  };
}
