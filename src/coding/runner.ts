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
    nextAt() { const t = next(); return t ? t.at : Infinity; },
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
/** Fire timers one at a time, letting promise callbacks run in between (like real tasks). */
async function __runTimers(max = 10000) {
  for (let n = 0; n < max; n++) {
    for (let k = 0; k < 50; k++) await null;
    const at = __clock.nextAt();
    if (at === Infinity) return;
    __clock.advance(at - __clock.now());
  }
  throw new Error("Timers kept being scheduled. Is something retrying forever?");
}
// Real Date (constructor, instanceof) with a virtual Date.now.
const Date = new Proxy(globalThis.Date, {
  get: (target, key) => (key === "now" ? __clock.now : Reflect.get(target, key)),
});
`;

/**
 * A small React hooks runtime for custom-hook problems (the worker has no DOM to render real
 * React into). Same rules as React for what these problems use: state updates are batched inside
 * act() and applied with a re-render afterwards, effects run after render with cleanups first,
 * deps are compared with Object.is, and setting the same state skips the re-render.
 * Tests run every hook problem on this runtime and on real React and require the same results.
 */
const HOOKS_SRC = `
function __miniReact() {
  let current = null;
  let acting = 0;
  const instances = new Set();
  const sameDeps = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const slot = () => {
    if (!current) throw new Error("Hooks can only be called inside a component or a custom hook.");
    return [current, current.i++];
  };
  const flushAll = () => {
    let guard = 0;
    for (;;) {
      const dirty = [...instances].filter((x) => x.dirty && x.mounted);
      if (dirty.length === 0) return;
      for (const inst of dirty) inst.render();
      if (++guard > 50) throw new Error("Too many re-renders: an effect keeps setting state.");
    }
  };
  const React = {
    useState(initial) {
      const [inst, i] = slot();
      if (!(i in inst.slots)) {
        const s = { value: typeof initial === "function" ? initial() : initial };
        s.set = (next) => {
          const v = typeof next === "function" ? next(s.value) : next;
          if (Object.is(v, s.value)) return;
          s.value = v;
          inst.dirty = true;
          if (acting === 0) flushAll();
        };
        inst.slots[i] = s;
      }
      return [inst.slots[i].value, inst.slots[i].set];
    },
    useReducer(reducer, initialArg, init) {
      const [state, setState] = React.useState(() => (init ? init(initialArg) : initialArg));
      const [inst, i] = slot();
      inst.slots[i] ??= { dispatch: (action) => setState((s) => reducer(s, action)) };
      return [state, inst.slots[i].dispatch];
    },
    useRef(initial) {
      const [inst, i] = slot();
      if (!(i in inst.slots)) inst.slots[i] = { current: initial };
      return inst.slots[i];
    },
    useMemo(fn, deps) {
      const [inst, i] = slot();
      const s = inst.slots[i];
      if (s && sameDeps(s.deps, deps)) return s.value;
      inst.slots[i] = { value: fn(), deps };
      return inst.slots[i].value;
    },
    useCallback(fn, deps) {
      return React.useMemo(() => fn, deps);
    },
    useEffect(fn, deps) {
      const [inst, i] = slot();
      const s = (inst.slots[i] ??= { effect: true });
      if (s.ran && deps && sameDeps(s.deps, deps)) return;
      inst.pending.push({ s, fn, deps });
    },
  };
  React.useLayoutEffect = React.useEffect;
  function renderHook(hook, initialProps) {
    const result = { current: undefined };
    const inst = { slots: {}, pending: [], props: initialProps, dirty: false, mounted: true, i: 0 };
    inst.render = () => {
      inst.i = 0;
      inst.pending = [];
      inst.dirty = false;
      current = inst;
      try {
        result.current = hook(inst.props);
      } finally {
        current = null;
      }
      const effects = inst.pending;
      inst.pending = [];
      acting++;
      try {
        for (const e of effects) if (e.s.cleanup) { const c = e.s.cleanup; e.s.cleanup = undefined; c(); }
        for (const e of effects) {
          e.s.deps = e.deps;
          e.s.ran = true;
          const c = e.fn();
          e.s.cleanup = typeof c === "function" ? c : undefined;
        }
      } finally {
        acting--;
      }
    };
    instances.add(inst);
    act(() => inst.render());
    return {
      result,
      rerender(props) {
        act(() => {
          inst.props = props;
          inst.render();
        });
      },
      unmount() {
        act(() => {
          inst.mounted = false;
          for (const s of Object.values(inst.slots)) if (s && s.cleanup) { const c = s.cleanup; s.cleanup = undefined; c(); }
          instances.delete(inst);
        });
      },
    };
  }
  function act(fn) {
    acting++;
    let r;
    try {
      r = fn();
    } catch (e) {
      acting--;
      throw e;
    }
    if (r && typeof r.then === "function") {
      return (async () => {
        try {
          await r;
          for (let k = 0; k < 20; k++) await null;
        } finally {
          acting--;
        }
        flushAll();
      })();
    }
    acting--;
    if (acting === 0) flushAll();
  }
  return { React, renderHook, act };
}
function __fakeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
  };
}
const { React, renderHook, act } = __env && __env.React ? __env : __miniReact();
const { useState, useEffect, useRef, useMemo, useCallback, useLayoutEffect, useReducer } = React;
const localStorage = __fakeStorage();
/** Advance the clock timer by timer, each in its own act(), like separate browser tasks. */
async function wait(ms) {
  const end = __clock.now() + ms;
  while (__clock.nextAt() <= end) {
    const at = __clock.nextAt();
    await act(async () => __clock.advance(at - __clock.now()));
  }
  await act(async () => __clock.advance(end - __clock.now()));
}
`;

/** Let learners keep the usual `import { useState } from "react"` line. */
const stripReactImports = (code: string) =>
  code.replace(/^\s*import\s[^;\n]*?from\s+["']react["'];?\s*$/gm, "");

export interface RunOptions {
  /** Custom-hook problem: provides React hooks, renderHook, act, wait and localStorage. */
  react?: boolean;
  /** Tests only: real React's { React, renderHook, act } instead of the mini runtime. */
  env?: unknown;
}

type Callable = (...a: unknown[]) => unknown;

/** Compile learner code; returns the callable under test (or the harness wrapped around it). */
function compile(
  code: string,
  entry: string,
  harness: string | undefined,
  console: { log: (...a: unknown[]) => void },
  opts: RunOptions = {},
): Callable | string {
  let fn: unknown;
  try {
    const src = opts.react ? stripReactImports(code) : code;
    const env = opts.react ? HOOKS_SRC : "";
    const body = harness
      ? `${CLOCK_SRC}\n${env}\n${src}\n;${harness}\n;return typeof (${entry}) === "function" ? (...a) => __harness(${entry}, ...a) : undefined;`
      : `${src}\n;return typeof ${entry} === "function" ? ${entry} : undefined;`;
    fn = new Function("console", "__env", body)(console, opts.env);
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
  opts: RunOptions = {},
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
    const fn = compile(code, entry, harness, fakeConsole, opts);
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
    const fn = compile(code, entry, harness, fakeConsole, opts);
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
  opts: RunOptions = {},
): Promise<unknown> {
  const fn = compile(code, entry, harness, { log: () => undefined }, opts);
  if (typeof fn === "string") throw new Error(fn);
  return settle(fn(...structuredClone(args)));
}
