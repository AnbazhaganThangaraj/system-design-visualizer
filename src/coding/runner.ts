import type { TestCase } from "./types";

export interface TestResult {
  pass: boolean;
  got?: string;
  error?: string;
  ms?: number;
}

export interface RunResult {
  error?: string;
  results: TestResult[];
  logs: string[];
}

/** Readable form of any value, including Sets and Maps. */
export function show(v: unknown): string {
  if (v === undefined) return "undefined";
  if (v instanceof Set) return `Set(${v.size}) {${[...v].map(show).join(", ")}}`;
  if (v instanceof Map)
    return `Map(${v.size}) {${[...v].map(([k, x]) => `${show(k)} => ${show(x)}`).join(", ")}}`;
  if (Array.isArray(v)) return `[${v.map(show).join(", ")}]`;
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "object" && v !== null) {
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  }
  return String(v);
}

/** Sort arrays at every level, so groups and their contents can come back in any order. */
function normalize(v: unknown): unknown {
  return Array.isArray(v) ? v.map(normalize).sort(byJson) : v;
}

export function equal(a: unknown, b: unknown, unordered = false): boolean {
  if (unordered) return equal(normalize(a), normalize(b));
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => equal(v, b[i]));
  }
  if (typeof a === "number" && typeof b === "number") return Object.is(a, b) || a === b;
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => k in b && equal(a[k], b[k]));
  }
  return a === b;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && Object.getPrototypeOf(v) === Object.prototype;

const byJson = (p: unknown, q: unknown) => (JSON.stringify(p) < JSON.stringify(q) ? -1 : 1);

/**
 * A virtual clock, injected as setTimeout / clearTimeout / setInterval / clearInterval /
 * Date.now for problems with a test driver. Tests fast-forward it with __clock.advance(ms),
 * so a debounce that "waits" 300 ms runs instantly and gives the same result every time.
 */
const CLOCK_SRC = `
const __clock = (() => {
  let now = 0;
  let seq = 0;
  const timers = new Map();
  const next = () => {
    let best = null;
    for (const t of timers.values()) if (!best || t.at < best.at || (t.at === best.at && t.id < best.id)) best = t;
    return best;
  };
  return {
    now: () => now,
    setTimeout(fn, ms = 0, ...a) {
      const id = ++seq;
      timers.set(id, { id, at: now + Math.max(0, Number(ms) || 0), fn, a });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    setInterval(fn, ms = 0, ...a) {
      const id = ++seq;
      const step = Math.max(1, Number(ms) || 0);
      const t = { id, at: now + step, a, fn: (...x) => { t.at = now + step; timers.set(id, t); fn(...x); } };
      timers.set(id, t);
      return id;
    },
    advance(ms) {
      const end = now + ms;
      let n = 0;
      for (;;) {
        const t = next();
        if (!t || t.at > end) break;
        timers.delete(t.id);
        now = t.at;
        t.fn(...t.a);
        if (++n > 100000) throw new Error("Too many timers fired. Is a timer rescheduling itself forever?");
      }
      now = end;
    },
  };
})();
const setTimeout = __clock.setTimeout;
const clearTimeout = __clock.clearTimeout;
const setInterval = __clock.setInterval;
const clearInterval = __clock.clearTimeout;
// Real Date (constructor, instanceof) with a virtual Date.now.
const Date = new Proxy(globalThis.Date, {
  get: (target, key) => (key === "now" ? __clock.now : Reflect.get(target, key)),
});
`;

type Callable = (...a: unknown[]) => unknown;

/** Compile learner code; returns the callable under test (or the harness wrapped around it). */
function compile(
  code: string,
  entry: string,
  harness: string | undefined,
  console: { log: (...a: unknown[]) => void },
): Callable | string {
  let fn: unknown;
  try {
    const body = harness
      ? `${CLOCK_SRC}\n${code}\n;${harness}\n;return typeof (${entry}) === "function" ? (...a) => __harness(${entry}, ...a) : undefined;`
      : `${code}\n;return typeof ${entry} === "function" ? ${entry} : undefined;`;
    fn = new Function("console", body)(console);
  } catch (err) {
    return (err as Error).message;
  }
  return typeof fn === "function" ? (fn as Callable) : `Couldn't find a function named ${entry}.`;
}

const ASYNC_LIMIT_MS = 1000;

async function settle(v: unknown): Promise<unknown> {
  if (!(v instanceof Promise)) return v;
  let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
  const limit = new Promise((_, reject) => {
    timer = globalThis.setTimeout(
      () => reject(new Error("Timed out: a promise never settled.")),
      ASYNC_LIMIT_MS,
    );
  });
  try {
    return await Promise.race([v, limit]);
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Compile the learner's code and run it against the tests. Runs inside a Web Worker in the app
 * (so an infinite loop can be stopped), and directly in unit tests. A `harness` (test driver)
 * drives the code like an interviewer would, with a virtual clock for timers.
 */
export async function runTests(
  code: string,
  entry: string,
  tests: TestCase[],
  harness?: string,
): Promise<RunResult> {
  const logs: string[] = [];
  const fakeConsole = {
    log: (...a: unknown[]) => {
      if (logs.length < 200)
        logs.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" "));
    },
  };
  const results: TestResult[] = [];
  for (const t of tests) {
    // Fresh compile per test with a driver, so each test gets its own clock and state.
    const fn = compile(code, entry, harness, fakeConsole);
    if (typeof fn === "string") return { error: fn, results: [], logs };
    const start = performance.now();
    try {
      const got = await settle(fn(...structuredClone(t.args)));
      results.push({
        pass: equal(got, t.expected, t.unordered),
        got: show(got),
        ms: performance.now() - start,
      });
    } catch (err) {
      results.push({ pass: false, error: String(err) });
    }
  }
  if (tests.length === 0) {
    const fn = compile(code, entry, harness, fakeConsole);
    if (typeof fn === "string") return { error: fn, results: [], logs };
  }
  return { results, logs };
}

/** Run one call through code (and its driver), returning the value. Used to check examples. */
export async function runOnce(
  code: string,
  entry: string,
  args: unknown[],
  harness?: string,
): Promise<unknown> {
  const fn = compile(code, entry, harness, { log: () => undefined });
  if (typeof fn === "string") throw new Error(fn);
  return settle(fn(...structuredClone(args)));
}
