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
 * Compile the learner's code and run it against the tests. Runs inside a Web Worker in the app
 * (so an infinite loop can be stopped), and directly in unit tests.
 */
export function runTests(code: string, entry: string, tests: TestCase[]): RunResult {
  const logs: string[] = [];
  const fakeConsole = {
    log: (...a: unknown[]) => {
      if (logs.length < 200)
        logs.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" "));
    },
  };
  let fn: unknown;
  try {
    fn = new Function(
      "console",
      `${code}\n;return typeof ${entry} === "function" ? ${entry} : undefined;`,
    )(fakeConsole);
  } catch (err) {
    return { error: (err as Error).message, results: [], logs };
  }
  if (typeof fn !== "function")
    return { error: `Couldn't find a function named ${entry}.`, results: [], logs };

  const results = tests.map((t): TestResult => {
    const start = performance.now();
    try {
      const got = (fn as (...a: unknown[]) => unknown)(...structuredClone(t.args));
      return {
        pass: equal(got, t.expected, t.unordered),
        got: show(got),
        ms: performance.now() - start,
      };
    } catch (err) {
      return { pass: false, error: String(err) };
    }
  });
  return { results, logs };
}
