import type { Metrics, OriginMetrics } from "./types";

export const WINDOW_MS = 10_000;

interface Outcome {
  t: number;
  ok: boolean;
  origin: string;
  /** Undefined for requests dropped without a response. */
  latency?: number;
  read?: boolean;
  stale?: boolean;
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

/** Rolling-window request metrics, as end users experience them. */
export class MetricsRecorder {
  private outcomes: Outcome[] = [];
  private sent: number[] = [];

  constructor(private windowMs = WINDOW_MS) {}

  recordSent(t: number) {
    this.sent.push(t);
  }

  /** A response reached the user. */
  recordCompletion(
    t: number,
    latency: number,
    ok = true,
    origin = "client",
    flags: { read?: boolean; stale?: boolean } = {},
  ) {
    this.outcomes.push({ t, ok, origin, latency, ...flags });
  }

  /** A request was dropped and the user never got an answer. */
  recordError(t: number, origin = "client") {
    this.outcomes.push({ t, ok: false, origin });
  }

  private prune(now: number) {
    const cutoff = now - this.windowMs;
    while (this.outcomes.length && this.outcomes[0].t < cutoff) this.outcomes.shift();
    while (this.sent.length && this.sent[0] < cutoff) this.sent.shift();
  }

  read(now: number, inFlight: number): Metrics {
    this.prune(now);
    const span = Math.max(1, Math.min(now, this.windowMs)) / 1000;
    const latencies: number[] = [];
    const originLat: Record<string, number[]> = {};
    const byOrigin: Record<string, OriginMetrics> = {};
    let ok = 0;
    let okReads = 0;
    let stale = 0;
    for (const o of this.outcomes) {
      const b = (byOrigin[o.origin] ??= { ok: 0, failed: 0, successRate: 1, p50: 0, p95: 0 });
      if (o.latency !== undefined) {
        latencies.push(o.latency);
        (originLat[o.origin] ??= []).push(o.latency);
      }
      if (o.ok) {
        ok++;
        b.ok++;
        if (o.read) {
          okReads++;
          if (o.stale) stale++;
        }
      } else {
        b.failed++;
      }
    }
    for (const [origin, b] of Object.entries(byOrigin)) {
      b.successRate = b.ok / (b.ok + b.failed);
      const sorted = (originLat[origin] ?? []).sort((x, y) => x - y);
      b.p50 = percentile(sorted, 50);
      b.p95 = percentile(sorted, 95);
    }
    latencies.sort((a, b) => a - b);
    const total = this.outcomes.length;
    return {
      throughput: ok / span,
      offered: this.sent.length / span,
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      errorRate: total === 0 ? 0 : (total - ok) / total,
      successRate: total === 0 ? 1 : ok / total,
      inFlight,
      staleRate: okReads === 0 ? 0 : stale / okReads,
      byOrigin,
    };
  }

  reset() {
    this.outcomes = [];
    this.sent = [];
  }
}
