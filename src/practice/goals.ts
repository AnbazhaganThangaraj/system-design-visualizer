import { fmtMs, fmtPct } from "../course/metrics";
import type { ControlTarget } from "../engine/types";
import type { Goal, GoalContext } from "./types";

const extra = (ctx: GoalContext, node: string, key: string) => ctx.snap.nodes[node]?.extra?.[key];

export const okAtLeast = (min: number, label = "Requests OK"): Goal => ({
  label: `${label} ≥ ${fmtPct(min)}`,
  value: ({ snap }) => fmtPct(snap.metrics.successRate),
  pass: ({ snap }) => snap.metrics.successRate >= min,
});

export const originOkAtLeast = (origin: string, min: number, label: string): Goal => ({
  label: `${label} ≥ ${fmtPct(min)}`,
  value: ({ snap }) => {
    const m = snap.metrics.byOrigin[origin];
    return m ? fmtPct(m.successRate) : "—";
  },
  pass: ({ snap }) => (snap.metrics.byOrigin[origin]?.successRate ?? 0) >= min,
});

export const originOkAtMost = (origin: string, max: number, label: string): Goal => ({
  label: `${label} ≤ ${fmtPct(max)}`,
  value: ({ snap }) => {
    const m = snap.metrics.byOrigin[origin];
    return m ? fmtPct(m.successRate) : "—";
  },
  pass: ({ snap }) => (snap.metrics.byOrigin[origin]?.successRate ?? 1) <= max,
});

export const latencyUnder = (which: "p50" | "p95" | "p99", ms: number): Goal => ({
  label: `${which} latency < ${fmtMs(ms)}`,
  value: ({ snap }) => fmtMs(snap.metrics[which]),
  pass: ({ snap }) => snap.metrics[which] > 0 && snap.metrics[which] < ms,
});

export const staleUnder = (max: number): Goal => ({
  label: `Stale reads < ${fmtPct(max)}`,
  value: ({ snap }) => fmtPct(snap.metrics.staleRate),
  pass: ({ snap }) => snap.metrics.staleRate < max,
});

export const extraAtLeast = (
  node: string,
  key: string,
  min: number,
  label: string,
  format: (v: number) => string = fmtPct,
): Goal => ({
  label: `${label} ≥ ${format(min)}`,
  value: (ctx) => {
    const v = extra(ctx, node, key);
    return v === undefined ? "—" : format(v);
  },
  pass: (ctx) => (extra(ctx, node, key) ?? -Infinity) >= min,
});

export const extraAtMost = (
  node: string,
  key: string,
  max: number,
  label: string,
  format: (v: number) => string = String,
): Goal => ({
  label: `${label} ≤ ${format(max)}`,
  value: (ctx) => format(extra(ctx, node, key) ?? 0),
  pass: (ctx) => (extra(ctx, node, key) ?? 0) <= max,
});

/** Load (arrivals ÷ capacity) on a node stays under `max`. */
export const loadUnder = (node: string, max: number, label: string): Goal => {
  const load = (ctx: GoalContext) => {
    const n = ctx.snap.nodes[node];
    if (!n) return 0;
    const capacity = Number(ctx.prop(`${node}.capacity`) ?? 1);
    const serviceMs = Number(ctx.prop(`${node}.serviceMs`) ?? 100);
    return (n.arrivalRate * serviceMs) / 1000 / Math.max(1, capacity);
  };
  return {
    label: `${label} < ${max.toFixed(1)}× load`,
    value: (ctx) => `${load(ctx).toFixed(2)}×`,
    pass: (ctx) => load(ctx) < max,
  };
};

/** A simulation counter (e.g. lostUpdates) doesn't grow while the goals hold. */
export const counterSteady = (name: string, label: string): Goal => {
  const grown = (ctx: GoalContext) =>
    (ctx.snap.counters[name] ?? 0) -
    (ctx.holdStart?.counters[name] ?? ctx.snap.counters[name] ?? 0);
  return {
    label,
    value: (ctx) => (grown(ctx) === 0 ? "none" : `+${grown(ctx)}`),
    pass: (ctx) => grown(ctx) === 0,
  };
};

/** A rule about the settings themselves, such as a budget. */
export const rule = (
  label: string,
  pass: (prop: (t: ControlTarget) => unknown) => boolean,
  value: (prop: (t: ControlTarget) => unknown) => string,
): Goal => ({
  label,
  value: (ctx) => value(ctx.prop),
  pass: (ctx) => pass(ctx.prop),
});
