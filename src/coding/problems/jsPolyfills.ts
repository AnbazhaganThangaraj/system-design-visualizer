import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";
import { lineOf, q, range } from "./helpers";

type Call = [number, string | number];

const callItems = (calls: Call[]) =>
  calls.map(([t, x]) => `${t}ms ${typeof x === "string" ? q(x) : x}`);

// ───────────────────────────── debounce ─────────────────────────────

const debounceSolution = `function debounce(fn, wait) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, wait);
  };
}`;

const debounceHarness = `function __harness(debounce, wait, calls) {
  const fired = [];
  const debounced = debounce((x) => fired.push([Date.now(), x]), wait);
  for (const [t, x] of calls) {
    __clock.advance(t - Date.now());
    debounced(x);
  }
  __clock.advance(10000);
  return fired;
}`;

function traceDebounce(wait: number, calls: Call[]): Frame[] {
  const L = (s: string) => lineOf(debounceSolution, s);
  const f: Frame[] = [];
  const fired: Call[] = [];
  let due: number | null = null;
  let pendingArg: string | number | null = null;
  const vars = (now: number) => ({
    now: `${now} ms`,
    timer: due === null ? "none" : `fires at ${due} ms with ${show(pendingArg)}`,
    fired: show(fired),
  });
  const view = (i?: number) => [
    {
      label: "calls",
      items: callItems(calls),
      pointers: i === undefined ? undefined : { i },
      done: i === undefined ? range(calls.length) : range(i),
    },
  ];
  f.push({
    line: L("let timer = null"),
    note: `Each call restarts a ${wait} ms countdown. fn only runs once the calls stop for ${wait} ms.`,
    arrays: view(),
    vars: vars(0),
  });
  calls.forEach(([t, x], i) => {
    if (due !== null && due <= t) {
      fired.push([due, pendingArg!]);
      f.push({
        line: L("fn.apply(this, args)"),
        note: `At ${due} ms the quiet period ended: fn runs with ${show(pendingArg)}.`,
        arrays: view(i),
        vars: vars(due),
      });
      due = null;
    }
    const cancelled = due;
    due = t + wait;
    pendingArg = x;
    f.push({
      line: cancelled === null ? L("timer = setTimeout") : L("clearTimeout(timer)"),
      note:
        cancelled === null
          ? `Call at ${t} ms with ${show(x)}: start a timer for ${due} ms.`
          : `Call at ${t} ms with ${show(x)}: cancel the timer due at ${cancelled} ms and restart it for ${due} ms.`,
      arrays: view(i),
      vars: vars(t),
    });
  });
  if (due !== null) {
    fired.push([due, pendingArg!]);
    f.push({
      line: L("fn.apply(this, args)"),
      note: `No more calls: at ${due} ms fn runs with the last arguments, ${show(pendingArg)}.`,
      arrays: view(),
      vars: vars(due),
    });
    due = null;
  }
  f.push({
    line: L("return function"),
    note: `fn ran ${fired.length} time${fired.length === 1 ? "" : "s"} for ${calls.length} calls.`,
    arrays: view(),
    vars: vars(fired.at(-1)?.[0] ?? 0),
    result: show(fired),
  });
  return f;
}

const debounceProblem: Problem = {
  id: "debounce",
  title: "Implement debounce",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "debounce",
  statement:
    "debounce(fn, wait) returns a function that delays calling fn until wait ms have passed since the last call. Typical use: search-as-you-type sends one request after the user stops typing. Tests call it at given times and record when fn ran, and with what.",
  examples: [
    {
      args: [
        300,
        [
          [0, "a"],
          [100, "ab"],
          [200, "abc"],
          [800, "abcd"],
        ],
      ],
      input: "wait = 300, calls at 0, 100, 200, 800 ms",
      output: '[[500, "abc"], [1100, "abcd"]]',
      explain: "The burst fires once, 300 ms after its last call",
    },
    { args: [300, [[0, "x"]]], input: "wait = 300, one call at 0 ms", output: '[[300, "x"]]' },
  ],
  constraints: [
    "Use setTimeout / clearTimeout",
    "fn gets the latest arguments and the caller's this",
  ],
  approach: [
    {
      title: "Keep one timer in a closure",
      text: "The returned function closes over a timer id. Each call clears the old timer and starts a new one, so fn only runs after a quiet period.",
    },
    {
      title: "Forward this and the arguments",
      text: "Use a regular function (not an arrow) for the returned wrapper so it receives the caller's this, and pass it on with fn.apply(this, args).",
    },
  ],
  complexity: { time: "O(1) per call", space: "O(1)" },
  solution: debounceSolution,
  harness: debounceHarness,
  trace: traceDebounce as Problem["trace"],
  tests: [
    {
      args: [
        300,
        [
          [0, "a"],
          [100, "ab"],
          [200, "abc"],
          [800, "abcd"],
        ],
      ],
      expected: [
        [500, "abc"],
        [1100, "abcd"],
      ],
    },
    { args: [300, [[0, "x"]]], expected: [[300, "x"]] },
    {
      args: [
        100,
        [
          [0, 1],
          [150, 2],
          [300, 3],
        ],
      ],
      expected: [
        [100, 1],
        [250, 2],
        [400, 3],
      ],
    },
    {
      args: [
        200,
        [
          [0, 1],
          [199, 2],
          [398, 3],
        ],
      ],
      expected: [[598, 3]],
    },
  ],
  starter: "function debounce(fn, wait) {\n  \n}\n",
  mistakes: [
    "Starting a new timer without clearing the old one: fn runs once per call, just delayed.",
    "Returning an arrow function: this is lost, so methods break (obj.save = debounce(obj.save, 300)).",
    "Calling fn(args) instead of fn(...args) or fn.apply(this, args).",
  ],
  followUps: [
    "Leading-edge option: run immediately on the first call, then ignore until quiet.",
    "Add cancel() and flush() methods to the returned function.",
    "Debounce vs throttle: debounce waits for a pause; throttle runs at most once per interval.",
  ],
  sayIt:
    "The returned function closes over a timer. Every call clears the pending timer and starts a new one for wait ms, so fn only runs once the calls stop. I return a regular function so this is preserved, and call fn.apply(this, args) with the latest arguments.",
};

// ───────────────────────────── throttle ─────────────────────────────

const throttleSolution = `function throttle(fn, wait) {
  let last = -Infinity;
  return function (...args) {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn.apply(this, args);
    }
  };
}`;

const throttleHarness = `function __harness(throttle, wait, calls) {
  const fired = [];
  const throttled = throttle((x) => fired.push([Date.now(), x]), wait);
  for (const [t, x] of calls) {
    __clock.advance(t - Date.now());
    throttled(x);
  }
  __clock.advance(10000);
  return fired;
}`;

function traceThrottle(wait: number, calls: Call[]): Frame[] {
  const L = (s: string) => lineOf(throttleSolution, s);
  const f: Frame[] = [];
  const fired: Call[] = [];
  let last = -Infinity;
  const vars = (now: number) => ({
    now: `${now} ms`,
    last: last === -Infinity ? "never" : `${last} ms`,
    fired: show(fired),
  });
  const view = (i?: number) => [
    {
      label: "calls",
      items: callItems(calls),
      pointers: i === undefined ? undefined : { i },
      done: i === undefined ? range(calls.length) : range(i),
      marked: calls
        .map(([t], k) => (fired.some(([ft]) => ft === t) ? k : -1))
        .filter((k) => k >= 0),
    },
  ];
  f.push({
    line: L("let last = -Infinity"),
    note: `Run at most once every ${wait} ms. last = when fn last ran (never yet).`,
    arrays: view(),
    vars: vars(0),
  });
  calls.forEach(([t, x], i) => {
    if (t - last >= wait) {
      last = t;
      fired.push([t, x]);
      f.push({
        line: L("fn.apply(this, args)"),
        note: `${t} ms: ${last === t && fired.length === 1 ? "first call" : `${wait} ms have passed`}, so fn runs with ${show(x)}.`,
        arrays: view(i),
        vars: vars(t),
      });
    } else {
      f.push({
        line: L("if (now - last >= wait)"),
        note: `${t} ms: only ${t - last} ms since the last run (< ${wait}): ignore ${show(x)}.`,
        arrays: view(i),
        vars: vars(t),
      });
    }
  });
  f.push({
    line: L("return function"),
    note: `fn ran ${fired.length} times for ${calls.length} calls.`,
    arrays: view(),
    vars: vars(calls.at(-1)?.[0] ?? 0),
    result: show(fired),
  });
  return f;
}

const throttleProblem: Problem = {
  id: "throttle",
  title: "Implement throttle",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "throttle",
  statement:
    "throttle(fn, wait) returns a function that runs fn at most once every wait ms: the first call runs immediately, and calls during the next wait ms are ignored. Typical use: scroll and resize handlers.",
  examples: [
    {
      args: [
        300,
        [
          [0, 1],
          [100, 2],
          [200, 3],
          [300, 4],
          [450, 5],
          [650, 6],
        ],
      ],
      input: "wait = 300, calls at 0, 100, 200, 300, 450, 650 ms",
      output: "[[0, 1], [300, 4], [650, 6]]",
    },
    {
      args: [
        100,
        [
          [0, "a"],
          [50, "b"],
        ],
      ],
      input: "wait = 100, calls at 0 and 50 ms",
      output: '[[0, "a"]]',
    },
  ],
  constraints: ["Leading-edge throttle (run first, then ignore)", "Use Date.now()"],
  approach: [
    {
      title: "Remember when it last ran",
      text: "Keep a timestamp in the closure. On each call, run fn only if at least wait ms have passed, and update the timestamp.",
    },
    {
      title: "Timer-based variant",
      text: "Or set a flag, run fn, and clear the flag with setTimeout(wait). Same behaviour; the timestamp version needs no timer.",
    },
  ],
  complexity: { time: "O(1) per call", space: "O(1)" },
  solution: throttleSolution,
  harness: throttleHarness,
  trace: traceThrottle as Problem["trace"],
  tests: [
    {
      args: [
        300,
        [
          [0, 1],
          [100, 2],
          [200, 3],
          [300, 4],
          [450, 5],
          [650, 6],
        ],
      ],
      expected: [
        [0, 1],
        [300, 4],
        [650, 6],
      ],
    },
    {
      args: [
        100,
        [
          [0, "a"],
          [50, "b"],
        ],
      ],
      expected: [[0, "a"]],
    },
    {
      args: [
        100,
        [
          [0, 1],
          [100, 2],
          [200, 3],
        ],
      ],
      expected: [
        [0, 1],
        [100, 2],
        [200, 3],
      ],
    },
    {
      args: [
        500,
        [
          [10, 1],
          [20, 2],
          [30, 3],
        ],
      ],
      expected: [[10, 1]],
    },
  ],
  starter: "function throttle(fn, wait) {\n  \n}\n",
  mistakes: [
    "Starting last at 0: a first call at time 0 would be ignored. Use -Infinity (or a flag).",
    "Using debounce logic (resetting a timer): that delays fn instead of limiting its rate.",
    "Losing this by returning an arrow function.",
  ],
  followUps: [
    "Trailing call: also run once at the end of the interval with the last ignored arguments (lodash's default).",
    "requestAnimationFrame throttling for scroll-driven animations.",
  ],
  sayIt:
    "I remember when fn last ran. Each call checks whether wait ms have passed; if so, it records the time and runs fn, otherwise it's dropped. So fn runs at most once per interval. Starting last at minus infinity makes the very first call run.",
};

// ───────────────────────────── Promise.all ─────────────────────────────

type Spec = ["ok", unknown, number] | ["fail", string, number] | ["value", unknown];

const promiseAllSolution = `function promiseAll(promises) {
  return new Promise((resolve, reject) => {
    const results = new Array(promises.length);
    let remaining = promises.length;
    if (remaining === 0) return resolve(results);
    promises.forEach((p, i) => {
      Promise.resolve(p).then((value) => {
        results[i] = value;
        remaining--;
        if (remaining === 0) resolve(results);
      }, reject);
    });
  });
}`;

const promiseAllHarness = `async function __harness(promiseAll, specs) {
  const inputs = specs.map(([kind, value, ms]) =>
    kind === "value"
      ? value
      : new Promise((resolve, reject) =>
          setTimeout(() => (kind === "ok" ? resolve(value) : reject(new Error(value))), ms),
        ),
  );
  // Mark rejections as handled here too, so code that never subscribes can't leak them.
  for (const p of inputs) if (p instanceof Promise) p.catch(() => {});
  const all = promiseAll(inputs);
  __clock.advance(10000);
  try {
    return { ok: await all };
  } catch (e) {
    return { error: e.message };
  }
}`;

function tracePromiseAll(specs: Spec[]): Frame[] {
  const L = (s: string) => lineOf(promiseAllSolution, s);
  const f: Frame[] = [];
  const labels = specs.map((s) =>
    s[0] === "value"
      ? `value ${show(s[1])}`
      : `${s[0] === "ok" ? "resolves" : "rejects"} @${s[2]}ms`,
  );
  const results: (string | number)[] = specs.map(() => "·");
  let remaining = specs.length;
  f.push({
    line: L("let remaining"),
    note: "Create the output promise. results keeps answers by index; remaining counts what's still pending.",
    arrays: [
      { label: "inputs", items: labels },
      { label: "results", items: [...results] },
    ],
    vars: { remaining: String(remaining) },
  });
  if (remaining === 0) {
    f.push({
      line: L("if (remaining === 0) return resolve(results)"),
      note: "Empty input resolves immediately with [].",
      result: show({ ok: [] }),
    });
    return f;
  }
  f.push({
    line: L("Promise.resolve(p).then"),
    note: "Subscribe to every input at once (they run in parallel). Promise.resolve also accepts plain values.",
    arrays: [
      { label: "inputs", items: labels },
      { label: "results", items: [...results] },
    ],
    vars: { remaining: String(remaining) },
  });
  const events = specs
    .map((s, i) => ({ i, at: s[0] === "value" ? -1 : s[2], s }))
    .sort((a, b) => a.at - b.at || a.i - b.i);
  for (const { i, at, s } of events) {
    const when = at < 0 ? "Right away" : `At ${at} ms`;
    if (s[0] === "fail") {
      f.push({
        line: L("}, reject)"),
        note: `${when}, input ${i} rejects with "${s[1]}". The whole result rejects at once; later results are ignored.`,
        arrays: [
          { label: "inputs", items: labels, marked: [i] },
          { label: "results", items: [...results] },
        ],
        vars: { remaining: String(remaining) },
        result: show({ error: s[1] }),
      });
      return f;
    }
    results[i] = show(s[1]);
    remaining--;
    f.push({
      line: L("results[i] = value"),
      note: `${when}, input ${i} gives ${show(s[1])}: store it at index ${i} (not in finishing order).`,
      arrays: [
        { label: "inputs", items: labels, marked: [i] },
        { label: "results", items: [...results], marked: [i] },
      ],
      vars: { remaining: String(remaining) },
    });
  }
  const ok = specs.map((s) => s[1]);
  f.push({
    line: L("if (remaining === 0) resolve(results)"),
    note: "Every input fulfilled: resolve with the results in input order.",
    arrays: [{ label: "results", items: [...results] }],
    vars: { remaining: "0" },
    result: show({ ok }),
  });
  return f;
}

const promiseAllProblem: Problem = {
  id: "promise-all",
  title: "Implement Promise.all",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "promiseAll",
  statement:
    "promiseAll(items) behaves like Promise.all: it resolves with all results in input order once every item is fulfilled, or rejects as soon as any one rejects. Items may be promises or plain values.",
  examples: [
    {
      args: [
        [
          ["ok", 1, 300],
          ["ok", 2, 100],
          ["value", 3],
        ],
      ],
      input: "[resolves 1 after 300 ms, resolves 2 after 100 ms, plain 3]",
      output: '{"ok":[1,2,3]}',
      explain: "Input order, not finishing order",
    },
    {
      args: [
        [
          ["ok", 1, 100],
          ["fail", "boom", 50],
          ["ok", 3, 200],
        ],
      ],
      input: '[resolves after 100 ms, rejects "boom" after 50 ms, resolves after 200 ms]',
      output: '{"error":"boom"}',
    },
  ],
  constraints: ["Don't call Promise.all", "Results in input order", "Empty input resolves to []"],
  approach: [
    {
      title: "Await one by one",
      text: "A loop with await gets the order right, but runs the promises' waiting one after another and reports a rejection late. They're already running, but awaiting in sequence isn't the same contract.",
    },
    {
      title: "Subscribe to all, count down",
      text: "Attach then to every item immediately. Store each value at its own index and decrement a counter; when it reaches 0, resolve. The first rejection calls reject; later calls are ignored because a promise settles only once.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: promiseAllSolution,
  harness: promiseAllHarness,
  trace: tracePromiseAll as Problem["trace"],
  tests: [
    {
      args: [
        [
          ["ok", 1, 300],
          ["ok", 2, 100],
          ["value", 3],
        ],
      ],
      expected: { ok: [1, 2, 3] },
    },
    {
      args: [
        [
          ["ok", 1, 100],
          ["fail", "boom", 50],
          ["ok", 3, 200],
        ],
      ],
      expected: { error: "boom" },
    },
    { args: [[]], expected: { ok: [] } },
    {
      args: [
        [
          ["value", "x"],
          ["value", "y"],
        ],
      ],
      expected: { ok: ["x", "y"] },
    },
    {
      args: [
        [
          ["ok", "late", 500],
          ["ok", "early", 10],
        ],
      ],
      expected: { ok: ["late", "early"] },
    },
  ],
  starter: "function promiseAll(promises) {\n  \n}\n",
  mistakes: [
    "results.push(value): results end up in finishing order instead of input order.",
    "Checking results.length === n to finish: new Array(n) already has length n, and holes don't count.",
    "Forgetting the empty-array case: it must resolve immediately, or the promise never settles.",
    "Not wrapping items in Promise.resolve, so plain values break .then.",
  ],
  followUps: [
    "Promise.allSettled: never reject; store { status, value | reason } for each item.",
    "Promise.race and Promise.any: settle with the first one to finish / the first to fulfil.",
    "Limit concurrency: run at most k tasks at once (a classic follow-up).",
  ],
  sayIt:
    "I return a new promise, subscribe to every item at once with Promise.resolve(item).then, and store each value at its own index so the order matches the input. A counter tracks how many are left; at zero I resolve. Any rejection calls reject straight away, and since a promise settles only once, later results are ignored. Empty input resolves immediately.",
};

// ───────────────────────────── Function.prototype.bind ─────────────────────────────

const bindSolution = `Function.prototype.myBind = function (thisArg, ...preset) {
  const fn = this;
  return function (...args) {
    return fn.apply(thisArg, [...preset, ...args]);
  };
};`;

const bindHarness = `function __harness(_impl, name, preset, args) {
  const person = { name };
  function greet(greeting, punctuation) {
    return greeting + ", " + this.name + punctuation;
  }
  const bound = greet.myBind(person, ...preset);
  return bound(...args);
}`;

function traceBind(name: string, preset: string[], args: string[]): Frame[] {
  const L = (s: string) => lineOf(bindSolution, s);
  const all = [...preset, ...args];
  const result = `${all[0]}, ${name}${all[1]}`;
  return [
    {
      line: L("Function.prototype.myBind"),
      note: `greet.myBind(person, ${preset.map(q).join(", ") || "no preset args"}): inside myBind, this is greet, the function being bound.`,
      vars: { thisArg: `{ name: ${q(name)} }`, preset: show(preset) },
    },
    {
      line: L("const fn = this"),
      note: "Save it: inside the returned function, this would be something else.",
      vars: { fn: "greet", thisArg: `{ name: ${q(name)} }`, preset: show(preset) },
    },
    {
      line: L("return function (...args)"),
      note: "Return a new function. It closes over fn, thisArg and the preset arguments.",
      vars: { fn: "greet", preset: show(preset) },
    },
    {
      line: L("fn.apply(thisArg"),
      note: `Called with ${show(args)}: run greet with this = person and the arguments ${show(all)} (preset first).`,
      arrays: [{ label: "arguments", items: all, marked: range(preset.length) }],
      vars: { "this.name": q(name) },
    },
    {
      line: L("fn.apply(thisArg"),
      note: `greet returns ${q(result)}.`,
      arrays: [{ label: "arguments", items: all }],
      result,
    },
  ];
}

const bindProblem: Problem = {
  id: "function-bind",
  title: "Implement Function.prototype.bind",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "Function.prototype.myBind",
  statement:
    "Add Function.prototype.myBind(thisArg, ...presetArgs): it returns a new function that calls the original with this fixed to thisArg and the preset arguments placed before any new ones.",
  examples: [
    {
      args: ["Jay", ["Hello"], ["!"]],
      input: 'greet.myBind({ name: "Jay" }, "Hello")("!")',
      output: '"Hello, Jay!"',
    },
    {
      args: ["Jay", [], ["Hi", "?"]],
      input: 'greet.myBind({ name: "Jay" })("Hi", "?")',
      output: '"Hi, Jay?"',
    },
  ],
  constraints: ["Don't use the built-in bind", "Preset arguments come first"],
  approach: [
    {
      title: "this inside myBind is the function",
      text: "When you call greet.myBind(…), this is greet. Save it in a variable, because the returned function will have its own this.",
    },
    {
      title: "Return a closure that applies",
      text: "The returned function calls fn.apply(thisArg, [...preset, ...args]): call or apply with a chosen this is what bind is built on.",
    },
  ],
  complexity: { time: "O(args)", space: "O(preset)" },
  solution: bindSolution,
  harness: bindHarness,
  trace: traceBind as Problem["trace"],
  tests: [
    { args: ["Jay", ["Hello"], ["!"]], expected: "Hello, Jay!" },
    { args: ["Jay", [], ["Hi", "?"]], expected: "Hi, Jay?" },
    { args: ["Asha", ["Hey", "."], []], expected: "Hey, Asha." },
  ],
  starter: "Function.prototype.myBind = function (thisArg, ...preset) {\n  \n};\n",
  mistakes: [
    "Using this inside the returned function instead of the saved fn: it's not the original function any more.",
    "Returning an arrow function is fine here (it doesn't need its own this), but using an arrow for myBind itself breaks: this wouldn't be the function.",
    "Putting the new arguments before the preset ones.",
  ],
  followUps: [
    "Support new: if the bound function is called with new, ignore thisArg (check this instanceof bound).",
    "Implement call without call/apply: temporarily set a unique Symbol key on thisArg to fn, call it, then delete it.",
    "Difference between call, apply and bind: call/apply run now (args listed vs array); bind returns a function for later.",
  ],
  sayIt:
    "Inside myBind, this is the function being bound, so I save it. I return a new function that, when called, runs fn.apply(thisArg, [...preset, ...args]): this is fixed to thisArg and the preset arguments go first.",
};

// ───────────────────────────── Array.prototype.map ─────────────────────────────

const mapSolution = `Array.prototype.myMap = function (callback, thisArg) {
  const result = new Array(this.length);
  for (let i = 0; i < this.length; i++) {
    if (i in this) result[i] = callback.call(thisArg, this[i], i, this);
  }
  return result;
};`;

const mapHarness = `function __harness(_impl, arr, op) {
  const ops = {
    double: (x) => x * 2,
    index: (x, i) => i,
    length: (x, i, array) => array.length,
  };
  return arr.myMap(ops[op]);
}`;

const MAP_OPS: Record<string, (x: number, i: number, a: number[]) => number> = {
  double: (x) => x * 2,
  index: (_x, i) => i,
  length: (_x, _i, a) => a.length,
};
const MAP_DESC: Record<string, string> = {
  double: "x => x * 2",
  index: "(x, i) => i",
  length: "(x, i, arr) => arr.length",
};

function traceMap(arr: number[], op: string): Frame[] {
  const L = (s: string) => lineOf(mapSolution, s);
  const f: Frame[] = [];
  const out: (number | string)[] = arr.map(() => "·");
  f.push({
    line: L("const result = new Array"),
    note: `this is the array myMap was called on. Make a result of the same length. Callback: ${MAP_DESC[op]}.`,
    arrays: [
      { label: "this", items: arr },
      { label: "result", items: [...out] },
    ],
  });
  arr.forEach((x, i) => {
    out[i] = MAP_OPS[op](x, i, arr);
    f.push({
      line: L("callback.call(thisArg"),
      note: `callback(${x}, ${i}, array) → ${out[i]}. Store it at the same index.`,
      arrays: [
        { label: "this", items: arr, pointers: { i }, done: range(i) },
        { label: "result", items: [...out], marked: [i] },
      ],
    });
  });
  const res = arr.map((x, i) => MAP_OPS[op](x, i, arr));
  f.push({
    line: L("return result"),
    note: "A new array; the original is unchanged.",
    arrays: [{ label: "result", items: res }],
    result: show(res),
  });
  return f;
}

const mapProblem: Problem = {
  id: "array-map",
  title: "Implement Array.prototype.map",
  patternId: "js-polyfills",
  difficulty: "easy",
  entry: "Array.prototype.myMap",
  statement:
    "Add Array.prototype.myMap(callback, thisArg) that behaves like map: it returns a new array of callback(element, index, array) for each element, without changing the original.",
  examples: [
    { args: [[1, 2, 3], "double"], input: "[1, 2, 3].myMap(x => x * 2)", output: "[2, 4, 6]" },
    { args: [[5, 6], "index"], input: "[5, 6].myMap((x, i) => i)", output: "[0, 1]" },
  ],
  constraints: ["Don't call the built-in map", "Callback gets (element, index, array)"],
  approach: [
    {
      title: "this is the array",
      text: "Methods on Array.prototype receive the array as this. Use a regular function, not an arrow, or this won't be the array.",
    },
    {
      title: "Loop and call",
      text: "Create a result array of the same length and fill result[i] = callback.call(thisArg, this[i], i, this). Skipping holes (i in this) matches the real map.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: mapSolution,
  harness: mapHarness,
  trace: traceMap as Problem["trace"],
  tests: [
    { args: [[1, 2, 3], "double"], expected: [2, 4, 6] },
    { args: [[5, 6], "index"], expected: [0, 1] },
    { args: [[], "double"], expected: [] },
    { args: [[7, 8, 9], "length"], expected: [3, 3, 3] },
  ],
  starter: "Array.prototype.myMap = function (callback, thisArg) {\n  \n};\n",
  mistakes: [
    "Defining it with an arrow function: this is not the array.",
    "Passing only the element to the callback: map passes (element, index, array).",
    "Pushing into the original array, or mutating it.",
  ],
  followUps: [
    "filter: push this[i] when callback returns truthy.",
    "forEach vs map: forEach returns undefined and is used for side effects.",
    "Why is extending built-in prototypes risky in real code? Name clashes with future standard methods (the smoosh story).",
  ],
  sayIt:
    "It's a regular function on Array.prototype, so this is the array. I create a result of the same length, loop over the indices, and store callback.call(thisArg, element, index, array) at each index. The original array is untouched.",
};

// ───────────────────────────── Array.prototype.reduce ─────────────────────────────

const reduceSolution = `Array.prototype.myReduce = function (callback, initialValue) {
  let i = 0;
  let acc = initialValue;
  if (arguments.length < 2) {
    if (this.length === 0) throw new TypeError("Reduce of empty array with no initial value");
    acc = this[0];
    i = 1;
  }
  for (; i < this.length; i++) {
    acc = callback(acc, this[i], i, this);
  }
  return acc;
};`;

const reduceHarness = `function __harness(_impl, arr, op, ...initial) {
  const ops = {
    sum: (acc, x) => acc + x,
    max: (acc, x) => Math.max(acc, x),
  };
  try {
    return arr.myReduce(ops[op], ...initial);
  } catch (e) {
    return e.name;
  }
}`;

function traceReduce(
  arr: (number | string)[],
  op: string,
  ...initial: (number | string)[]
): Frame[] {
  const L = (s: string) => lineOf(reduceSolution, s);
  const f: Frame[] = [];
  const fn = (a: number | string, x: number | string) =>
    op === "sum" ? (a as number) + (x as number) : Math.max(a as number, x as number);
  const has = initial.length > 0;
  if (!has && arr.length === 0) {
    f.push({
      line: L("if (arguments.length < 2)"),
      note: "No initial value was passed (arguments.length is 1).",
      arrays: [{ label: "this", items: [] }],
    });
    f.push({
      line: L("throw new TypeError"),
      note: "And the array is empty: nothing to start from, so it throws, like the real reduce.",
      result: "TypeError",
    });
    return f;
  }
  let acc = has ? initial[0] : arr[0];
  let i = has ? 0 : 1;
  f.push({
    line: has ? L("let acc = initialValue") : L("acc = this[0]"),
    note: has
      ? `Start the accumulator at the initial value, ${show(acc)}.`
      : `No initial value: start from the first element, ${show(acc)}, and loop from index 1. Check arguments.length, not initialValue === undefined, since undefined is a valid initial value.`,
    arrays: [{ label: "this", items: arr, done: has ? [] : [0] }],
    vars: { acc: show(acc) },
  });
  for (; i < arr.length; i++) {
    const before = acc;
    acc = fn(acc, arr[i]);
    f.push({
      line: L("acc = callback(acc"),
      note: `callback(${show(before)}, ${show(arr[i])}) → ${show(acc)}.`,
      arrays: [{ label: "this", items: arr, pointers: { i }, done: range(i) }],
      vars: { acc: show(acc) },
    });
  }
  f.push({
    line: L("return acc"),
    note: `The final accumulator is ${show(acc)}.`,
    vars: { acc: show(acc) },
    result: String(acc),
  });
  return f;
}

const reduceProblem: Problem = {
  id: "array-reduce",
  title: "Implement Array.prototype.reduce",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "Array.prototype.myReduce",
  statement:
    "Add Array.prototype.myReduce(callback, initialValue) that behaves like reduce, including the case with no initial value: start from the first element, and throw a TypeError for an empty array.",
  examples: [
    { args: [[1, 2, 3, 4], "sum"], input: "[1, 2, 3, 4].myReduce((a, x) => a + x)", output: "10" },
    {
      args: [[1, 2, 3], "sum", 10],
      input: "[1, 2, 3].myReduce((a, x) => a + x, 10)",
      output: "16",
    },
  ],
  constraints: ["Don't call the built-in reduce", "Callback gets (acc, element, index, array)"],
  approach: [
    {
      title: "Initial value or first element",
      text: 'With an initial value, start there at index 0. Without one, start from this[0] and loop from index 1. Detect "no initial value" with arguments.length, because reduce(fn, undefined) is valid.',
    },
    {
      title: "Fold",
      text: "acc = callback(acc, this[i], i, this) for each index, then return acc.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: reduceSolution,
  harness: reduceHarness,
  trace: traceReduce as Problem["trace"],
  tests: [
    { args: [[1, 2, 3, 4], "sum"], expected: 10 },
    { args: [[1, 2, 3], "sum", 10], expected: 16 },
    { args: [[3, 9, 2], "max"], expected: 9 },
    { args: [[], "sum"], expected: "TypeError" },
    { args: [[], "sum", 0], expected: 0 },
  ],
  starter: "Array.prototype.myReduce = function (callback, initialValue) {\n  \n};\n",
  mistakes: [
    "Checking initialValue === undefined instead of arguments.length: breaks reduce(fn, undefined).",
    "Starting at index 0 when the first element is the accumulator: it gets counted twice.",
    "Not throwing for an empty array without an initial value.",
  ],
  followUps: [
    "Implement map and filter using reduce.",
    "reduceRight: loop from the end.",
    "Use reduce to group items by a key (what Object.groupBy now does).",
  ],
  sayIt:
    "If an initial value was passed, which I check with arguments.length because undefined is a valid initial value, the accumulator starts there at index 0. Otherwise it starts at the first element and the loop at index 1, and an empty array throws a TypeError like the real one. Then acc = callback(acc, element, index, array) for each element.",
};

// ───────────────────────────── deep clone ─────────────────────────────

const cloneSolution = `function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return new Date(value.getTime());
  if (seen.has(value)) return seen.get(value);
  const copy = Array.isArray(value) ? [] : {};
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}`;

const cloneHarness = `function __harness(deepClone, kind) {
  if (kind === "nested") {
    const original = { a: 1, b: { c: [1, 2, { d: 3 }] } };
    const copy = deepClone(original);
    copy.b.c[2].d = 99;
    return [JSON.stringify(copy), original.b.c[2].d, copy !== original, copy.b !== original.b];
  }
  if (kind === "array") {
    const original = [1, [2, [3]]];
    const copy = deepClone(original);
    copy[1][1].push(4);
    return [JSON.stringify(original), Array.isArray(copy[1]), copy[1] !== original[1]];
  }
  if (kind === "date") {
    const original = { when: new Date(86400000) };
    const copy = deepClone(original);
    return [copy.when instanceof Date, copy.when !== original.when, copy.when.getTime()];
  }
  if (kind === "cycle") {
    const original = { name: "a" };
    original.self = original;
    const copy = deepClone(original);
    return [copy.self === copy, copy !== original, copy.name];
  }
  return [deepClone(42), deepClone("hi"), deepClone(null)];
}`;

const CLONE_RESULTS: Record<string, unknown[]> = {
  nested: ['{"a":1,"b":{"c":[1,2,{"d":99}]}}', 3, true, true],
  array: ["[1,[2,[3]]]", true, true],
  date: [true, true, 86400000],
  cycle: [true, true, "a"],
  primitive: [42, "hi", null],
};

function traceClone(kind: string): Frame[] {
  const L = (s: string) => lineOf(cloneSolution, s);
  const f: Frame[] = [];
  const res = CLONE_RESULTS[kind];
  if (kind === "nested") {
    f.push({
      line: L("if (value === null"),
      note: "deepClone({ a: 1, b: { c: [1, 2, { d: 3 }] } }): an object, so not returned as is.",
      vars: { depth: "0" },
    });
    f.push({
      line: L("const copy = Array.isArray"),
      note: "Make an empty object and remember original → copy in seen (for cycles).",
      vars: { depth: "0" },
    });
    f.push({
      line: L("copy[key] = deepClone"),
      note: "a: 1 is a primitive: copied directly.",
      vars: { depth: "1", key: "a" },
    });
    f.push({
      line: L("copy[key] = deepClone"),
      note: "b is an object: recurse. Inside, c is an array: recurse again, and the { d: 3 } inside it gets its own new object.",
      vars: { depth: "1 → 3", key: "b" },
    });
    f.push({
      line: L("return copy"),
      note: "Every level is a new object or array. Changing copy.b.c[2].d to 99 leaves the original's d at 3.",
      result: show(res),
    });
  } else if (kind === "cycle") {
    f.push({
      line: L("seen.set(value, copy)"),
      note: "original = { name: 'a', self: original }. Register original → copy before copying its keys.",
      vars: { seen: "{original → copy}" },
    });
    f.push({
      line: L("copy[key] = deepClone"),
      note: "name: 'a' is copied directly.",
      vars: { key: "name" },
    });
    f.push({
      line: L("if (seen.has(value)) return seen.get(value)"),
      note: "self points back to original, which is already in seen: return the copy instead of recursing forever.",
      vars: { key: "self" },
    });
    f.push({
      line: L("return copy"),
      note: "copy.self === copy: the cycle is reproduced, not followed infinitely.",
      result: show(res),
    });
  } else if (kind === "date") {
    f.push({
      line: L("const copy = Array.isArray"),
      note: "{ when: Date } is a plain object: copy its keys.",
    });
    f.push({
      line: L("if (value instanceof Date)"),
      note: "when is a Date. Copying its keys would give {} (a Date has no own keys), so build a new Date with the same time.",
    });
    f.push({
      line: L("return copy"),
      note: "copy.when is a real, separate Date.",
      result: show(res),
    });
  } else if (kind === "array") {
    f.push({
      line: L("const copy = Array.isArray"),
      note: "[1, [2, [3]]] is an array: start a new [] (not {}).",
    });
    f.push({
      line: L("copy[key] = deepClone"),
      note: "Each element is cloned; the nested arrays become new arrays too.",
    });
    f.push({
      line: L("return copy"),
      note: "Pushing into the copy's inner array leaves the original as [1, [2, [3]]].",
      result: show(res),
    });
  } else {
    f.push({
      line: L("if (value === null"),
      note: "42, 'hi' and null aren't objects (typeof null is 'object', so null is checked first): returned as they are.",
    });
    f.push({
      line: L("if (value === null"),
      note: "Primitives are immutable, so there's nothing to copy.",
      result: show(res),
    });
  }
  return f;
}

const deepCloneProblem: Problem = {
  id: "deep-clone",
  title: "Implement deep clone",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "deepClone",
  statement:
    "deepClone(value) returns a copy in which nested objects and arrays are new copies too, so changing the copy never affects the original. Handle Dates and circular references.",
  examples: [
    {
      args: ["nested"],
      input: "deepClone({ a: 1, b: { c: [1, 2, { d: 3 }] } }), then copy.b.c[2].d = 99",
      output: '["{\\"a\\":1,\\"b\\":{\\"c\\":[1,2,{\\"d\\":99}]}}", 3, true, true]',
      explain: "The original's d stays 3",
    },
    {
      args: ["cycle"],
      input: "a = { name: 'a' }; a.self = a; deepClone(a)",
      output: '[true, true, "a"]',
      explain: "copy.self === copy",
    },
  ],
  constraints: ["Objects, arrays, Dates, primitives", "Circular references must not loop forever"],
  approach: [
    {
      title: "Spread or Object.assign",
      text: "{ ...obj } is shallow: nested objects are still shared.",
    },
    {
      title: "JSON round-trip",
      text: "JSON.parse(JSON.stringify(obj)) is deep, but loses Dates (they become strings), undefined, functions, Map/Set, and throws on cycles.",
    },
    {
      title: "Recursion with a WeakMap",
      text: "Return primitives as they are, rebuild Dates, and recursively copy each key of arrays and objects. A WeakMap of original → copy handles cycles and shared references.",
    },
    {
      title: "Built-in",
      text: "structuredClone(obj) does this natively in modern browsers and Node 17+: mention it.",
    },
  ],
  complexity: { time: "O(n) for n values", space: "O(n)" },
  solution: cloneSolution,
  harness: cloneHarness,
  trace: traceClone as Problem["trace"],
  tests: [
    { args: ["nested"], expected: CLONE_RESULTS.nested },
    { args: ["array"], expected: CLONE_RESULTS.array },
    { args: ["date"], expected: CLONE_RESULTS.date },
    { args: ["cycle"], expected: CLONE_RESULTS.cycle },
    { args: ["primitive"], expected: CLONE_RESULTS.primitive },
  ],
  starter: "function deepClone(value) {\n  \n}\n",
  mistakes: [
    "typeof null === 'object': check null first, or you'll try to copy its keys.",
    "Copying arrays into {}: check Array.isArray to start with [].",
    "No cycle handling: infinite recursion and a stack overflow.",
    "Treating JSON.parse(JSON.stringify()) as a full deep clone.",
  ],
  followUps: [
    "Support Map, Set, RegExp and class instances (keep the prototype with Object.create(Object.getPrototypeOf(v))).",
    "Shallow vs deep copy: when is a shallow copy enough? (React state updates usually only need the changed path copied.)",
  ],
  sayIt:
    "Primitives are returned as they are; null is checked first because typeof null is 'object'. Dates are rebuilt from their time. Arrays and objects get a new container and each key is cloned recursively. A WeakMap from original to copy handles circular references. In real code I'd use structuredClone.",
};

// ───────────────────────────── memoize ─────────────────────────────

const memoSolution = `function memoize(fn) {
  const cache = new Map();
  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  };
}`;

const memoHarness = `function __harness(memoize, calls) {
  let computed = 0;
  const slow = (x, y = 0) => {
    computed++;
    return x * x + y;
  };
  const fast = memoize(slow);
  const results = calls.map((args) => fast(...args));
  return { results, computed };
}`;

function traceMemo(calls: number[][]): Frame[] {
  const L = (s: string) => lineOf(memoSolution, s);
  const f: Frame[] = [];
  const cache = new Map<string, number>();
  let computed = 0;
  const results: number[] = [];
  const store = (h?: string) => ({
    kind: "map" as const,
    label: "cache",
    entries: [...cache].map(([k, v]) => [k, String(v)] as [string, string]),
    highlight: h,
  });
  f.push({
    line: L("const cache = new Map()"),
    note: "The wrapper keeps a cache in its closure: arguments → result. slow(x, y = 0) returns x² + y and counts how often it really runs.",
    store: store(),
    vars: { computed: "0" },
  });
  calls.forEach((args, i) => {
    const key = JSON.stringify(args);
    const view = [
      { label: "calls", items: calls.map((a) => show(a)), pointers: { i }, done: range(i) },
    ];
    if (cache.has(key)) {
      results.push(cache.get(key)!);
      f.push({
        line: L("if (cache.has(key))"),
        note: `${key} is cached: return ${cache.get(key)} without calling slow.`,
        arrays: view,
        store: store(key),
        vars: { computed: String(computed) },
      });
    } else {
      const r = args[0] * args[0] + (args[1] ?? 0);
      computed++;
      cache.set(key, r);
      results.push(r);
      f.push({
        line: L("const result = fn.apply"),
        note: `${key} is new: call slow → ${r}, and cache it.`,
        arrays: view,
        store: store(key),
        vars: { computed: String(computed) },
      });
    }
  });
  f.push({
    line: lineOf(memoSolution, "return result;", L("cache.set(key, result)")),
    note: `${calls.length} calls, but slow ran only ${computed} time${computed === 1 ? "" : "s"}.`,
    store: store(),
    vars: { computed: String(computed) },
    result: show({ results, computed }),
  });
  return f;
}

const memoizeProblem: Problem = {
  id: "memoize",
  title: "Implement memoize",
  patternId: "js-polyfills",
  difficulty: "easy",
  entry: "memoize",
  statement:
    "memoize(fn) returns a function that caches results by arguments: calling it again with the same arguments returns the cached result without running fn. Tests count how many times fn really ran.",
  examples: [
    {
      args: [[[3], [3], [4], [3]]],
      input: "fast(3), fast(3), fast(4), fast(3)",
      output: '{"results":[9,9,16,9],"computed":2}',
    },
    {
      args: [[[2, 1], [2, 1], [2]]],
      input: "fast(2, 1), fast(2, 1), fast(2)",
      output: '{"results":[5,5,4],"computed":2}',
    },
  ],
  constraints: ["fn is pure (same input, same output)", "Arguments are JSON-serialisable"],
  approach: [
    {
      title: "Cache in a closure",
      text: "Keep a Map in the closure. Build a key from the arguments, return the cached value if present, otherwise compute, store and return.",
    },
    {
      title: "Choosing the key",
      text: "JSON.stringify(args) handles several primitive arguments. For object arguments by identity, use nested Maps or a WeakMap instead.",
    },
  ],
  complexity: { time: "O(1) per cache hit (plus building the key)", space: "O(distinct calls)" },
  solution: memoSolution,
  harness: memoHarness,
  trace: traceMemo as Problem["trace"],
  tests: [
    { args: [[[3], [3], [4], [3]]], expected: { results: [9, 9, 16, 9], computed: 2 } },
    { args: [[[2, 1], [2, 1], [2]]], expected: { results: [5, 5, 4], computed: 2 } },
    { args: [[[5]]], expected: { results: [25], computed: 1 } },
  ],
  starter: "function memoize(fn) {\n  \n}\n",
  mistakes: [
    "Using only the first argument as the key: f(2, 1) and f(2, 5) collide.",
    "if (cache.get(key)) instead of cache.has(key): a cached 0, false or '' is treated as a miss.",
    "Creating the cache inside the returned function: it's emptied on every call.",
  ],
  followUps: [
    "Limit the cache size (LRU eviction with a Map's insertion order).",
    "Memoised recursive Fibonacci: O(2ⁿ) → O(n).",
    "React's useMemo / React.memo: the same idea with dependency arrays.",
  ],
  sayIt:
    "The returned function closes over a Map. It turns the arguments into a key with JSON.stringify, returns the cached value if the key exists (checked with has, so falsy results count), otherwise calls fn with the same this and arguments, stores the result and returns it.",
};

// ───────────────────────────── curry ─────────────────────────────

const currySolution = `function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}`;

const curryHarness = `function __harness(curry, groups) {
  const sum3 = (a, b, c) => a + b + c;
  let f = curry(sum3);
  for (const group of groups) f = f(...group);
  return f;
}`;

function traceCurry(groups: number[][]): Frame[] {
  const L = (s: string) => lineOf(currySolution, s);
  const f: Frame[] = [];
  let args: number[] = [];
  f.push({
    line: L("return function curried"),
    note: "curry(sum3): sum3 takes 3 parameters (fn.length = 3). Return curried, which collects arguments until it has 3.",
    vars: { "fn.length": "3", collected: "[]" },
  });
  groups.forEach((g, i) => {
    args = [...args, ...g];
    if (args.length >= 3) {
      const r = args[0] + args[1] + args[2];
      f.push({
        line: L("if (args.length >= fn.length)"),
        note: `Call ${i + 1} adds ${show(g)}: now ${show(args)}, enough to run sum3 → ${r}.`,
        arrays: [{ label: "collected", items: args }],
        vars: { "fn.length": "3" },
        result: String(r),
      });
    } else {
      f.push({
        line: L("return (...more) => curried.apply"),
        note: `Call ${i + 1} adds ${show(g)}: ${show(args)} is only ${args.length} of 3. Return a function that remembers these and waits for more.`,
        arrays: [{ label: "collected", items: args }],
        vars: { "fn.length": "3" },
      });
    }
  });
  return f;
}

const curryProblem: Problem = {
  id: "curry",
  title: "Implement curry",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "curry",
  statement:
    "curry(fn) returns a function that can take fn's arguments in any grouping: curry(sum3)(1)(2)(3), (1, 2)(3) and (1)(2, 3) all return sum3(1, 2, 3). Tests pass the groups of arguments.",
  examples: [
    { args: [[[1], [2], [3]]], input: "curry(sum3)(1)(2)(3)", output: "6" },
    { args: [[[1, 2], [3]]], input: "curry(sum3)(1, 2)(3)", output: "6" },
  ],
  constraints: ["Use fn.length for the number of parameters"],
  approach: [
    {
      title: "Collect until there are enough",
      text: "fn.length is the number of declared parameters. If the collected arguments reach it, call fn. Otherwise return a new function that adds the next arguments to the ones collected so far.",
    },
    {
      title: "Recursion through closures",
      text: "Each partial call returns a closure holding the arguments so far, and calls curried again with the combined list.",
    },
  ],
  complexity: { time: "O(n) arguments", space: "O(n)" },
  solution: currySolution,
  harness: curryHarness,
  trace: traceCurry as Problem["trace"],
  tests: [
    { args: [[[1], [2], [3]]], expected: 6 },
    { args: [[[1, 2], [3]]], expected: 6 },
    { args: [[[1, 2, 3]]], expected: 6 },
    { args: [[[1], [2, 3]]], expected: 6 },
    { args: [[[10], [20], [30]]], expected: 60 },
  ],
  starter: "function curry(fn) {\n  \n}\n",
  mistakes: [
    "Hard-coding three nested functions: only works for exactly one argument per call.",
    "Mutating a shared args array: two partial calls from the same point interfere with each other.",
    "fn.length ignores default and rest parameters ((a, b = 1) => … has length 1).",
  ],
  followUps: [
    "Infinite currying: sum(1)(2)(3)() returns 6 (stop on an empty call).",
    "Placeholders, like lodash's _.",
    "Partial application vs currying: partial fixes some arguments once; currying takes them one group at a time.",
  ],
  sayIt:
    "curried collects arguments. If it has at least fn.length of them it calls fn; otherwise it returns a new function that merges the next arguments with the ones so far and calls curried again. Each partial call gets its own copy, so they don't interfere.",
};

// ───────────────────────────── EventEmitter ─────────────────────────────

const emitterSolution = `class EventEmitter {
  constructor() {
    this.events = new Map();
  }

  on(name, listener) {
    if (!this.events.has(name)) this.events.set(name, []);
    this.events.get(name).push(listener);
    return () => this.off(name, listener);
  }

  off(name, listener) {
    const list = this.events.get(name) || [];
    this.events.set(name, list.filter((l) => l !== listener && l.original !== listener));
  }

  once(name, listener) {
    const wrapper = (...args) => {
      this.off(name, wrapper);
      listener(...args);
    };
    wrapper.original = listener;
    this.on(name, wrapper);
  }

  emit(name, ...args) {
    const list = this.events.get(name) || [];
    for (const listener of [...list]) listener(...args);
    return list.length > 0;
  }
}`;

const emitterHarness = `function __harness(EventEmitter, script) {
  const emitter = new EventEmitter();
  const log = [];
  const listeners = {};
  const listener = (label) => (listeners[label] ??= (...args) => log.push(label + ":" + args.join(",")));
  for (const [op, name, arg] of script) {
    if (op === "emit") {
      if (!emitter.emit(name, arg)) log.push("no listeners for " + name);
    } else emitter[op](name, listener(arg));
  }
  return log;
}`;

type Op = [string, string, string];

function traceEmitter(script: Op[]): Frame[] {
  const L = (s: string) => lineOf(emitterSolution, s);
  const f: Frame[] = [];
  const events = new Map<string, { label: string; once: boolean }[]>();
  const log: string[] = [];
  const store = (h?: string) => ({
    kind: "map" as const,
    label: "events",
    entries: [...events].map(
      ([k, v]) =>
        [q(k), v.map((l) => (l.once ? `${l.label} (once)` : l.label)).join(", ") || "—"] as [
          string,
          string,
        ],
    ),
    highlight: h === undefined ? undefined : q(h),
  });
  const view = (i?: number) => [
    {
      label: "script",
      items: script.map(([op, n, a]) => `${op}(${n}${a !== undefined ? `, ${a}` : ""})`),
      pointers: i === undefined ? undefined : { i },
      done: i === undefined ? range(script.length) : range(i),
    },
  ];
  f.push({
    line: L("this.events = new Map()"),
    note: "Each event name maps to an array of listeners.",
    arrays: view(),
    store: store(),
  });
  script.forEach(([op, name, arg], i) => {
    const list = events.get(name) ?? [];
    if (op === "on" || op === "once") {
      events.set(name, [...list, { label: arg, once: op === "once" }]);
      f.push({
        line:
          op === "on"
            ? L("this.events.get(name).push(listener)")
            : L("wrapper.original = listener"),
        note:
          op === "on"
            ? `Register listener ${arg} for ${q(name)}.`
            : `Register ${arg} for ${q(name)} once: it's wrapped so the wrapper removes itself before calling ${arg}.`,
        arrays: view(i),
        store: store(name),
        vars: { log: show(log) },
      });
    } else if (op === "off") {
      events.set(
        name,
        list.filter((l) => l.label !== arg),
      );
      f.push({
        line: L("list.filter"),
        note: `Remove ${arg} from ${q(name)} (also matches a once-wrapper of ${arg} via .original).`,
        arrays: view(i),
        store: store(name),
        vars: { log: show(log) },
      });
    } else {
      if (list.length === 0) {
        log.push(`no listeners for ${name}`);
        f.push({
          line: L("return list.length > 0"),
          note: `No listeners for ${q(name)}: emit returns false.`,
          arrays: view(i),
          store: store(name),
          vars: { log: show(log) },
        });
      } else {
        for (const l of list) log.push(`${l.label}:${arg}`);
        events.set(
          name,
          list.filter((l) => !l.once),
        );
        f.push({
          line: L("for (const listener of [...list])"),
          note: `Call every ${q(name)} listener with ${q(arg)} (looping over a copy, so a once-listener can remove itself safely)${list.some((l) => l.once) ? ". The once-listener removes itself" : ""}.`,
          arrays: view(i),
          store: store(name),
          vars: { log: show(log) },
        });
      }
    }
  });
  f.push({
    line: L("return list.length > 0"),
    note: "The full log of what each listener received.",
    arrays: view(),
    store: store(),
    vars: { log: show(log) },
    result: show(log),
  });
  return f;
}

const emitterProblem: Problem = {
  id: "event-emitter",
  title: "Implement an EventEmitter",
  patternId: "js-polyfills",
  difficulty: "medium",
  entry: "EventEmitter",
  statement:
    "Write a class EventEmitter with on(name, listener), off(name, listener), once(name, listener) and emit(name, ...args). emit calls the listeners in order and returns whether there were any. Tests run a script of operations and log what each listener receives.",
  examples: [
    {
      args: [
        [
          ["on", "greet", "A"],
          ["emit", "greet", "hi"],
          ["once", "greet", "B"],
          ["emit", "greet", "yo"],
          ["emit", "greet", "again"],
          ["off", "greet", "A"],
          ["emit", "greet", "bye"],
        ],
      ],
      input: "on A · emit hi · once B · emit yo · emit again · off A · emit bye",
      output: '["A:hi", "A:yo", "B:yo", "A:again", "no listeners for greet"]',
    },
    {
      args: [
        [
          ["emit", "x", "1"],
          ["on", "x", "L"],
          ["emit", "x", "2"],
        ],
      ],
      input: "emit before anyone listens, then on L, emit",
      output: '["no listeners for x", "L:2"]',
    },
  ],
  constraints: ["Listeners run in the order they were added", "once listeners run at most once"],
  approach: [
    {
      title: "A Map of arrays",
      text: "events: name → array of listeners. on pushes, off filters, emit loops.",
    },
    {
      title: "once with a wrapper",
      text: "Wrap the listener in a function that removes itself, then calls the original. Store the original on the wrapper so off(name, original) still works.",
    },
    {
      title: "Loop over a copy",
      text: "Listeners can add or remove listeners while emit runs (once does). Iterating over [...list] keeps the current emit stable.",
    },
  ],
  complexity: { time: "O(listeners) per emit", space: "O(listeners)" },
  solution: emitterSolution,
  harness: emitterHarness,
  trace: traceEmitter as Problem["trace"],
  tests: [
    {
      args: [
        [
          ["on", "greet", "A"],
          ["emit", "greet", "hi"],
          ["once", "greet", "B"],
          ["emit", "greet", "yo"],
          ["emit", "greet", "again"],
          ["off", "greet", "A"],
          ["emit", "greet", "bye"],
        ],
      ],
      expected: ["A:hi", "A:yo", "B:yo", "A:again", "no listeners for greet"],
    },
    {
      args: [
        [
          ["emit", "x", "1"],
          ["on", "x", "L"],
          ["emit", "x", "2"],
        ],
      ],
      expected: ["no listeners for x", "L:2"],
    },
    {
      args: [
        [
          ["once", "a", "O"],
          ["off", "a", "O"],
          ["emit", "a", "z"],
        ],
      ],
      expected: ["no listeners for a"],
    },
    {
      args: [
        [
          ["on", "a", "P"],
          ["on", "b", "Q"],
          ["emit", "b", "1"],
          ["emit", "a", "2"],
        ],
      ],
      expected: ["Q:1", "P:2"],
    },
  ],
  starter:
    "class EventEmitter {\n  on(name, listener) {}\n  off(name, listener) {}\n  once(name, listener) {}\n  emit(name, ...args) {}\n}\n",
  mistakes: [
    "Looping over the live array while once removes itself: the next listener gets skipped.",
    "off(name, fn) not removing a once-registered fn, because the stored function is the wrapper.",
    'Using a plain object for events: names like "constructor" or "__proto__" collide.',
  ],
  followUps: [
    "Return an unsubscribe function from on (this solution does).",
    "Wildcard listeners, max listeners, or async emit.",
    "Where it's used: Node's EventEmitter, DOM addEventListener, pub/sub in micro-frontends.",
  ],
  sayIt:
    "A Map from event name to an array of listeners. on pushes, off filters it out, emit calls each listener in order, looping over a copy so listeners can remove themselves. once wraps the listener in a function that unsubscribes itself first, and keeps a reference to the original so off still finds it.",
};

export const jsPolyfills: Pattern = {
  id: "js-polyfills",
  title: "JavaScript: polyfills & utilities",
  summary:
    "The frontend machine-coding round: rebuild debounce, throttle, Promise.all, bind, map, reduce, deep clone, memoize, curry and an event emitter. They test closures, this, the event loop and promises more than algorithms. Tests run your code on a virtual clock, so timers resolve instantly.",
  signals: [
    '"Implement X without using X" → know what X does exactly, including edge cases',
    "Timers (debounce, throttle, retry) → a closure holding a timer id or timestamp",
    "Methods on prototypes → a regular function, so this is the object",
    "Async combinators → return new Promise((resolve, reject) => …) and count settlements",
  ],
  template: `// Closure keeps private state between calls
function wrap(fn) {
  let state = /* timer, cache, last time … */ null;
  return function (...args) {          // regular function: keeps the caller's this
    // decide whether / when to call
    return fn.apply(this, args);
  };
}

// Promise combinator
function combine(items) {
  return new Promise((resolve, reject) => {
    items.forEach((item, i) => {
      Promise.resolve(item).then((v) => { /* record v at i */ }, reject);
    });
  });
}`,
  gotchas: [
    "Arrow functions don't have their own this or arguments: use a regular function when this matters.",
    "A promise settles only once; extra resolve/reject calls are ignored.",
    "typeof null === 'object'.",
    "fn.length counts parameters before the first default or rest parameter.",
    "Prefer Map over plain objects for caches and registries (any key, no prototype collisions).",
  ],
  problems: [
    debounceProblem,
    throttleProblem,
    promiseAllProblem,
    bindProblem,
    mapProblem,
    reduceProblem,
    deepCloneProblem,
    memoizeProblem,
    curryProblem,
    emitterProblem,
  ],
  related: [
    {
      patternId: "basics",
      problemId: "flatten-array",
      title: "Flatten a nested array (Array.prototype.flat)",
    },
  ],
};
