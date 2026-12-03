import type { NodeType, Props } from "../engine/types";

export type Field =
  | {
      kind: "slider";
      key: string;
      label: string;
      min: number;
      max: number;
      step?: number;
      unit?: string;
      percent?: boolean;
    }
  | { kind: "toggle"; key: string; label: string; invert?: boolean }
  | { kind: "select"; key: string; label: string; options: { value: string; label: string }[] };

export interface PaletteItem {
  type: NodeType;
  name: string;
  /** Default label for new nodes. */
  label: string;
  hint: string;
  props: Props;
  fields: Field[];
}

const capacityFields = (what: string): Field[] => [
  { kind: "slider", key: "capacity", label: what, min: 1, max: 32 },
  {
    kind: "slider",
    key: "serviceMs",
    label: "Work per request",
    min: 10,
    max: 3000,
    step: 10,
    unit: "ms",
  },
  { kind: "slider", key: "queueLimit", label: "Queue limit", min: 0, max: 100 },
];

const online: Field = { kind: "toggle", key: "down", label: "Online", invert: true };

export const PALETTE: PaletteItem[] = [
  {
    type: "client",
    name: "Users",
    label: "Users",
    hint: "Sends requests to whatever it's connected to.",
    props: { rps: 10, keys: 1000, zipf: 1, writeRatio: 0 },
    fields: [
      { kind: "slider", key: "rps", label: "Traffic", min: 0, max: 100, unit: "req/s" },
      {
        kind: "slider",
        key: "writeRatio",
        label: "Share of writes",
        min: 0,
        max: 1,
        step: 0.05,
        percent: true,
      },
      { kind: "slider", key: "zipf", label: "Popularity skew", min: 0, max: 2, step: 0.1 },
    ],
  },
  {
    type: "loadBalancer",
    name: "Load balancer",
    label: "Load balancer",
    hint: "Spreads requests across everything it's connected to.",
    props: { strategy: "round-robin", healthChecks: true, keys: 1000 },
    fields: [
      {
        kind: "select",
        key: "strategy",
        label: "Strategy",
        options: [
          { value: "round-robin", label: "Round robin" },
          { value: "least-connections", label: "Least connections" },
          { value: "random", label: "Random" },
          { value: "hash", label: "Hash by key (sharding)" },
        ],
      },
      { kind: "toggle", key: "healthChecks", label: "Health checks" },
    ],
  },
  {
    type: "server",
    name: "Server",
    label: "Server",
    hint: "Answers requests itself. Drops them when its queue is full.",
    props: { capacity: 4, serviceMs: 200, queueLimit: 10, down: false },
    fields: [...capacityFields("Workers"), online],
  },
  {
    type: "app",
    name: "App server",
    label: "App server",
    hint: "Does some work, then calls the first thing it's connected to and waits.",
    props: {
      capacity: 20,
      workMs: 30,
      queueLimit: 20,
      timeoutMs: 0,
      retries: 0,
      backoffMs: 0,
      jitter: false,
      breaker: false,
    },
    fields: [
      { kind: "slider", key: "capacity", label: "Threads", min: 1, max: 100 },
      {
        kind: "slider",
        key: "workMs",
        label: "Own work per request",
        min: 0,
        max: 1000,
        step: 10,
        unit: "ms",
      },
      {
        kind: "slider",
        key: "timeoutMs",
        label: "Call timeout (0 = none)",
        min: 0,
        max: 5000,
        step: 100,
        unit: "ms",
      },
      { kind: "slider", key: "retries", label: "Retries", min: 0, max: 4 },
      {
        kind: "slider",
        key: "backoffMs",
        label: "Retry backoff",
        min: 0,
        max: 1000,
        step: 50,
        unit: "ms",
      },
      { kind: "toggle", key: "jitter", label: "Jitter" },
      { kind: "toggle", key: "breaker", label: "Circuit breaker" },
    ],
  },
  {
    type: "service",
    name: "Database / service",
    label: "Database",
    hint: "Answers requests itself; returns errors (503) when overloaded.",
    props: {
      capacity: 4,
      serviceMs: 150,
      queueLimit: 10,
      failRate: 0,
      slowRate: 0,
      slowMs: 3000,
      down: false,
    },
    fields: [
      ...capacityFields("Connections"),
      {
        kind: "slider",
        key: "failRate",
        label: "Errors",
        min: 0,
        max: 1,
        step: 0.05,
        percent: true,
      },
      {
        kind: "slider",
        key: "slowRate",
        label: "Slow calls",
        min: 0,
        max: 1,
        step: 0.05,
        percent: true,
      },
      online,
    ],
  },
  {
    type: "cache",
    name: "Cache",
    label: "Cache",
    hint: "Answers repeat reads; misses and writes go to the first thing it's connected to.",
    props: {
      enabled: true,
      size: 200,
      ttlMs: 30_000,
      invalidation: "delete",
      eviction: "lru",
      down: false,
    },
    fields: [
      { kind: "toggle", key: "enabled", label: "Enabled" },
      { kind: "slider", key: "size", label: "Size (items)", min: 0, max: 1000, step: 10 },
      { kind: "slider", key: "ttlMs", label: "TTL", min: 500, max: 120_000, step: 500, unit: "ms" },
      {
        kind: "select",
        key: "invalidation",
        label: "On write",
        options: [
          { value: "none", label: "Do nothing" },
          { value: "delete", label: "Delete cached copy" },
          { value: "update", label: "Update cache (write-through)" },
        ],
      },
      online,
    ],
  },
  {
    type: "queue",
    name: "Queue",
    label: "Queue",
    hint: "Accepts messages at once and hands them to connected workers as they free up.",
    props: { queueLimit: 200, maxRetries: 3, fanout: false, down: false },
    fields: [
      { kind: "slider", key: "queueLimit", label: "Max messages", min: 10, max: 1000, step: 10 },
      { kind: "slider", key: "maxRetries", label: "Max retries", min: 0, max: 5 },
      { kind: "toggle", key: "fanout", label: "Pub/sub (every worker gets a copy)" },
    ],
  },
  {
    type: "rateLimiter",
    name: "Rate limiter",
    label: "Rate limiter",
    hint: "Lets requests through to the next node up to a limit; rejects the rest with 429.",
    props: { enabled: true, limitRps: 20, burst: 20, perClient: true },
    fields: [
      { kind: "toggle", key: "enabled", label: "Enabled" },
      { kind: "slider", key: "limitRps", label: "Limit", min: 1, max: 100, unit: "req/s" },
      { kind: "slider", key: "burst", label: "Burst", min: 1, max: 100 },
      { kind: "toggle", key: "perClient", label: "Per client" },
    ],
  },
];

export const paletteFor = (type: NodeType) => PALETTE.find((p) => p.type === type)!;

/** Node types that answer requests themselves and never call anything. */
export const TERMINAL = new Set<NodeType>(["server", "service"]);
