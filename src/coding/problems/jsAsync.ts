import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";
import { lineOf, q, range } from "./helpers";

// Inputs for the promise combinators: resolve or reject after ms, or a plain value.
type Spec = ["ok", unknown, number] | ["fail", string, number] | ["value", unknown];

const INPUTS = `function __inputs(specs) {
  const inputs = specs.map(([kind, value, ms]) =>
    kind === "value"
      ? value
      : new Promise((resolve, reject) =>
          setTimeout(() => (kind === "ok" ? resolve(value) : reject(new Error(value))), ms),
        ),
  );
  for (const p of inputs) if (p instanceof Promise) p.catch(() => {});
  return inputs;
}`;

const specLabels = (specs: Spec[]) =>
  specs.map((s) =>
    s[0] === "value" ? `value ${show(s[1])}` : `${s[0] === "ok" ? "resolves" : "rejects"} @${s[2]}ms`,
  );

const byTime = (specs: Spec[]) =>
  specs
    .map((s, i) => ({ i, at: s[0] === "value" ? -1 : s[2], s }))
    .sort((a, b) => a.at - b.at || a.i - b.i);

const when = (at: number) => (at < 0 ? "Right away" : `At ${at} ms`);

// ───────────────────────────── Promise.allSettled ─────────────────────────────

const settledSolution = `function promiseAllSettled(promises) {
  return new Promise((resolve) => {
    const results = new Array(promises.length);
    let remaining = promises.length;
    if (remaining === 0) return resolve(results);
    promises.forEach((p, i) => {
      Promise.resolve(p)
        .then(
          (value) => (results[i] = { status: "fulfilled", value }),
          (reason) => (results[i] = { status: "rejected", reason }),
        )
        .then(() => {
          remaining--;
          if (remaining === 0) resolve(results);
        });
    });
  });
}`;

const settledHarness = `${INPUTS}
async function __harness(promiseAllSettled, specs) {
  const out = promiseAllSettled(__inputs(specs));
  __clock.advance(10000);
  const results = await out;
  return results.map((r) =>
    r.status === "rejected" ? { status: "rejected", reason: r.reason && r.reason.message } : r,
  );
}`;

const settledAnswer = (specs: Spec[]) =>
  specs.map((s) =>
    s[0] === "fail" ? { status: "rejected", reason: s[1] } : { status: "fulfilled", value: s[1] },
  );

function traceSettled(specs: Spec[]): Frame[] {
  const L = (s: string) => lineOf(settledSolution, s);
  const labels = specLabels(specs);
  const results: string[] = specs.map(() => "·");
  let remaining = specs.length;
  const f: Frame[] = [
    {
      line: L("let remaining"),
      note: "One output promise that never rejects. results keeps an outcome per index; remaining counts what's pending.",
      arrays: [{ label: "inputs", items: labels }, { label: "results", items: [...results] }],
      vars: { remaining: String(remaining) },
    },
  ];
  if (remaining === 0) {
    f.push({ line: L("if (remaining === 0) return resolve(results)"), note: "Empty input: resolve with [] right away.", result: show([]) });
    return f;
  }
  for (const { i, at, s } of byTime(specs)) {
    const ok = s[0] !== "fail";
    results[i] = ok ? "fulfilled" : "rejected";
    remaining--;
    f.push({
      line: ok ? L('(value) => (results[i] = { status: "fulfilled"') : L('(reason) => (results[i] = { status: "rejected"'),
      note: ok
        ? `${when(at)}, input ${i} fulfils with ${show(s[1])}: record { status: "fulfilled", value: ${show(s[1])} }.`
        : `${when(at)}, input ${i} rejects with "${s[1]}". Unlike Promise.all, nothing fails: record { status: "rejected", reason }.`,
      arrays: [
        { label: "inputs", items: labels, marked: [i] },
        { label: "results", items: [...results], marked: [i] },
      ],
      vars: { remaining: String(remaining) },
    });
  }
  f.push({
    line: L("if (remaining === 0) resolve(results)"),
    note: "Every input has settled, one way or the other: resolve with all the outcomes in input order.",
    arrays: [{ label: "results", items: [...results] }],
    vars: { remaining: "0" },
    result: show(settledAnswer(specs)),
  });
  return f;
}

const allSettledProblem: Problem = {
  id: "promise-all-settled",
  title: "Implement Promise.allSettled",
  patternId: "js-async",
  difficulty: "medium",
  entry: "promiseAllSettled",
  statement:
    "promiseAllSettled(items) behaves like Promise.allSettled: it waits for every item and resolves with { status: 'fulfilled', value } or { status: 'rejected', reason } for each, in input order. It never rejects. (Tests show a rejection's reason as its message.)",
  examples: [
    {
      args: [[["ok", 1, 200], ["fail", "boom", 100], ["value", 3]]],
      input: '[resolves 1 after 200 ms, rejects "boom" after 100 ms, plain 3]',
      output: show(settledAnswer([["ok", 1, 200], ["fail", "boom", 100], ["value", 3]])),
    },
    { args: [[]], input: "[]", output: "[]" },
  ],
  constraints: ["Don't call Promise.allSettled", "Never rejects", "Results in input order"],
  approach: [
    { title: "Promise.all's counter, minus the early exit", text: "Subscribe to every item at once and count down. The difference: a rejection is recorded, not passed on, so the result waits for everything." },
    { title: "Turn both outcomes into a record", text: "then(onFulfilled, onRejected) maps each item to a status object; a second then does the counting, whichever way it went." },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: settledSolution,
  harness: settledHarness,
  trace: traceSettled as Problem["trace"],
  tests: [
    { args: [[["ok", 1, 200], ["fail", "boom", 100], ["value", 3]]], expected: settledAnswer([["ok", 1, 200], ["fail", "boom", 100], ["value", 3]]) },
    { args: [[]], expected: [] },
    { args: [[["fail", "a", 10], ["fail", "b", 5]]], expected: settledAnswer([["fail", "a", 10], ["fail", "b", 5]]) },
  ],
  starter: "function promiseAllSettled(promises) {\n  \n}\n",
  mistakes: [
    "Passing reject to then: that's Promise.all again, and one failure rejects everything.",
    "Counting only in the fulfilled handler: with any rejection, remaining never reaches 0 and it hangs.",
    "Forgetting the empty array: it must resolve to [] immediately.",
  ],
  followUps: [
    "When to use it over Promise.all: independent requests where you show what succeeded and report what failed (a dashboard of widgets).",
    "Write it in one line with Promise.all: Promise.all(items.map((p) => Promise.resolve(p).then(…, …))).",
  ],
  sayIt:
    "Same shape as Promise.all: subscribe to every item at once and count down. But each item is mapped to a status record on both paths, so nothing ever rejects; when the count hits zero I resolve with the records in input order.",
};

// ───────────────────────────── Promise.race ─────────────────────────────

const raceSolution = `function promiseRace(promises) {
  return new Promise((resolve, reject) => {
    for (const p of promises) {
      Promise.resolve(p).then(resolve, reject);
    }
  });
}`;

const raceHarness = `${INPUTS}
async function __harness(promiseRace, specs) {
  const out = promiseRace(__inputs(specs));
  __clock.advance(10000);
  try {
    return { ok: await out };
  } catch (e) {
    return { error: e.message };
  }
}`;

const raceAnswer = (specs: Spec[]) => {
  const first = byTime(specs)[0].s;
  return first[0] === "fail" ? { error: first[1] } : { ok: first[1] };
};

function traceRace(specs: Spec[]): Frame[] {
  const L = (s: string) => lineOf(raceSolution, s);
  const labels = specLabels(specs);
  const [first, ...rest] = byTime(specs);
  const f: Frame[] = [
    {
      line: L("Promise.resolve(p).then(resolve, reject)"),
      note: "Hand every input the same resolve and reject. Whichever input settles first settles the output.",
      arrays: [{ label: "inputs", items: labels }],
    },
    {
      line: first.s[0] === "fail" ? L("Promise.resolve(p).then(resolve, reject)") : L("Promise.resolve(p).then(resolve, reject)"),
      note: `${when(first.at)}, input ${first.i} ${first.s[0] === "fail" ? `rejects with "${first.s[1]}": the output rejects` : `fulfils with ${show(first.s[1])}: the output resolves`}.${first.at < 0 ? " A plain value wins, because its then runs on the next microtask, before any timer." : ""}`,
      arrays: [{ label: "inputs", items: labels, marked: [first.i] }],
    },
  ];
  if (rest.length > 0)
    f.push({
      line: L("Promise.resolve(p).then(resolve, reject)"),
      note: "The others still finish and call resolve or reject, but a promise settles only once, so those calls are ignored.",
      arrays: [{ label: "inputs", items: labels, done: rest.map((r) => r.i) }],
    });
  f.push({ line: L("return new Promise"), note: "First to settle wins, success or failure.", result: show(raceAnswer(specs)) });
  return f;
}

const raceProblem: Problem = {
  id: "promise-race",
  title: "Implement Promise.race",
  patternId: "js-async",
  difficulty: "easy",
  entry: "promiseRace",
  statement:
    "promiseRace(items) behaves like Promise.race: it settles the same way as the first item to settle, fulfilled or rejected. Items may be promises or plain values.",
  examples: [
    { args: [[["ok", "slow", 300], ["ok", "fast", 100]]], input: "[resolves after 300 ms, resolves after 100 ms]", output: '{"ok":"fast"}' },
    { args: [[["ok", "slow", 300], ["fail", "timeout", 200]]], input: '[resolves after 300 ms, rejects "timeout" after 200 ms]', output: '{"error":"timeout"}' },
  ],
  constraints: ["Don't call Promise.race"],
  approach: [
    { title: "Share resolve and reject", text: "Pass the output promise's resolve and reject to every input's then. The first call wins; a promise ignores every settle after the first." },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: raceSolution,
  harness: raceHarness,
  trace: traceRace as Problem["trace"],
  tests: [
    { args: [[["ok", "slow", 300], ["ok", "fast", 100]]], expected: { ok: "fast" } },
    { args: [[["ok", "slow", 300], ["fail", "timeout", 200]]], expected: { error: "timeout" } },
    { args: [[["ok", "later", 10], ["value", "now"]]], expected: { ok: "now" } },
  ],
  starter: "function promiseRace(promises) {\n  \n}\n",
  mistakes: [
    "Only passing resolve: a rejection that comes first is ignored, so a timeout never fires.",
    "Not wrapping plain values in Promise.resolve.",
  ],
  followUps: [
    "Classic use: a timeout. promiseRace([fetch(url), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000))]).",
    "Race with an empty array never settles. Why? (No input ever calls resolve or reject.)",
    "The losing request keeps running: cancel it with an AbortController.",
  ],
  sayIt:
    "I return a new promise and hand its resolve and reject to every input's then. Whichever settles first decides the result, and because a promise can settle only once, the later calls do nothing.",
};

// ───────────────────────────── Promise.any ─────────────────────────────

const anySolution = `function promiseAny(promises) {
  return new Promise((resolve, reject) => {
    const errors = new Array(promises.length);
    let remaining = promises.length;
    const fail = () => reject(new AggregateError(errors, "All promises were rejected"));
    if (remaining === 0) return fail();
    promises.forEach((p, i) => {
      Promise.resolve(p).then(resolve, (err) => {
        errors[i] = err;
        remaining--;
        if (remaining === 0) fail();
      });
    });
  });
}`;

const anyHarness = `${INPUTS}
async function __harness(promiseAny, specs) {
  const out = promiseAny(__inputs(specs));
  __clock.advance(10000);
  try {
    return { ok: await out };
  } catch (e) {
    return { error: e.message, errors: (e.errors || []).map((x) => x.message) };
  }
}`;

const anyAnswer = (specs: Spec[]) => {
  const win = byTime(specs).find((e) => e.s[0] !== "fail");
  return win
    ? { ok: win.s[1] }
    : { error: "All promises were rejected", errors: specs.map((s) => s[1]) };
};

function traceAny(specs: Spec[]): Frame[] {
  const L = (s: string) => lineOf(anySolution, s);
  const labels = specLabels(specs);
  const errors: string[] = specs.map(() => "·");
  let remaining = specs.length;
  const f: Frame[] = [
    {
      line: L("let remaining"),
      note: "Promise.any is Promise.all turned inside out: the first success resolves, and it rejects only when every input has failed.",
      arrays: [{ label: "inputs", items: labels }, { label: "errors", items: [...errors] }],
      vars: { remaining: String(remaining) },
    },
  ];
  if (remaining === 0) {
    f.push({ line: L("if (remaining === 0) return fail()"), note: "No inputs, so nothing can succeed: reject with an empty AggregateError.", result: show(anyAnswer(specs)) });
    return f;
  }
  for (const { i, at, s } of byTime(specs)) {
    if (s[0] !== "fail") {
      f.push({
        line: L("Promise.resolve(p).then(resolve"),
        note: `${when(at)}, input ${i} fulfils with ${show(s[1])}: resolve. Later rejections are ignored.`,
        arrays: [{ label: "inputs", items: labels, marked: [i] }, { label: "errors", items: [...errors] }],
        result: show(anyAnswer(specs)),
      });
      return f;
    }
    errors[i] = s[1];
    remaining--;
    f.push({
      line: L("errors[i] = err"),
      note: `${when(at)}, input ${i} rejects with "${s[1]}": keep the error at index ${i} and wait for the others.`,
      arrays: [{ label: "inputs", items: labels, marked: [i] }, { label: "errors", items: [...errors], marked: [i] }],
      vars: { remaining: String(remaining) },
    });
  }
  f.push({
    line: L("if (remaining === 0) fail()"),
    note: "Every input rejected: reject with an AggregateError holding all the errors, in input order.",
    arrays: [{ label: "errors", items: [...errors] }],
    result: show(anyAnswer(specs)),
  });
  return f;
}

const anyProblem: Problem = {
  id: "promise-any",
  title: "Implement Promise.any",
  patternId: "js-async",
  difficulty: "medium",
  entry: "promiseAny",
  statement:
    "promiseAny(items) behaves like Promise.any: it resolves with the first item to fulfil, and rejects with an AggregateError of every reason (in input order) only if all of them reject.",
  examples: [
    { args: [[["fail", "a", 50], ["ok", "b", 200], ["ok", "c", 100]]], input: '[rejects after 50 ms, resolves "b" after 200 ms, resolves "c" after 100 ms]', output: '{"ok":"c"}' },
    { args: [[["fail", "x", 200], ["fail", "y", 100]]], input: "[rejects x after 200 ms, rejects y after 100 ms]", output: show(anyAnswer([["fail", "x", 200], ["fail", "y", 100]])) },
  ],
  constraints: ["Don't call Promise.any", "Errors in input order"],
  approach: [
    { title: "Mirror image of Promise.all", text: "Pass resolve straight through (first success wins), and count rejections instead of successes. When the count reaches zero, every input failed." },
    { title: "AggregateError", text: "new AggregateError(errors, message) carries all the reasons in .errors." },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: anySolution,
  harness: anyHarness,
  trace: traceAny as Problem["trace"],
  tests: [
    { args: [[["fail", "a", 50], ["ok", "b", 200], ["ok", "c", 100]]], expected: { ok: "c" } },
    { args: [[["fail", "x", 200], ["fail", "y", 100]]], expected: anyAnswer([["fail", "x", 200], ["fail", "y", 100]]) },
    { args: [[]], expected: { error: "All promises were rejected", errors: [] } },
  ],
  starter: "function promiseAny(promises) {\n  \n}\n",
  mistakes: [
    "Rejecting on the first failure: that's Promise.race's behaviour on errors.",
    "Pushing errors in arrival order instead of storing them at their index.",
    "Forgetting the empty input, which must reject straight away.",
  ],
  followUps: [
    "Use it for redundancy: ask several mirrors or CDNs and take whichever answers first successfully.",
    "Compare: all (all must succeed), allSettled (wait for all), race (first to settle), any (first to succeed).",
  ],
  sayIt:
    "It's Promise.all inverted. Every input gets resolve directly, so the first success wins. Rejections are stored at their index and counted; only when all of them have rejected do I reject with an AggregateError holding every reason.",
};

// ───────────────────────────── Concurrency limit ─────────────────────────────

const limitSolution = `function runWithLimit(tasks, limit) {
  return new Promise((resolve, reject) => {
    const results = new Array(tasks.length);
    let next = 0;
    let running = 0;
    let done = 0;
    if (tasks.length === 0) return resolve(results);
    const launch = () => {
      while (running < limit && next < tasks.length) {
        const i = next++;
        running++;
        tasks[i]().then((value) => {
          results[i] = value;
          running--;
          done++;
          if (done === tasks.length) resolve(results);
          else launch();
        }, reject);
      }
    };
    launch();
  });
}`;

const limitHarness = `async function __harness(runWithLimit, durations, limit) {
  const log = [];
  let active = 0;
  let peak = 0;
  const tasks = durations.map((ms, i) => () => {
    active++;
    peak = Math.max(peak, active);
    log.push("start " + i + " @" + __clock.now());
    return new Promise((resolve) =>
      setTimeout(() => {
        active--;
        resolve("t" + i);
      }, ms),
    );
  });
  const out = runWithLimit(tasks, limit);
  await __runTimers();
  return { results: await out, peak, log };
}`;

function limitSim(durations: number[], limit: number) {
  const starts: { i: number; at: number }[] = [];
  const running: { i: number; end: number }[] = [];
  let next = 0;
  let now = 0;
  let peak = 0;
  const events: { at: number; finished?: number; started: number[]; running: number[] }[] = [];
  const fill = () => {
    const started: number[] = [];
    while (running.length < limit && next < durations.length) {
      const i = next++;
      running.push({ i, end: now + durations[i] });
      starts.push({ i, at: now });
      started.push(i);
    }
    peak = Math.max(peak, running.length);
    return started;
  };
  events.push({ at: 0, started: fill(), running: running.map((r) => r.i) });
  while (running.length) {
    running.sort((a, b) => a.end - b.end || a.i - b.i);
    const r = running.shift()!;
    now = r.end;
    const started = fill();
    events.push({ at: now, finished: r.i, started, running: running.map((x) => x.i) });
  }
  return {
    answer: { results: durations.map((_, i) => `t${i}`), peak, log: starts.map((s) => `start ${s.i} @${s.at}`) },
    events,
  };
}

function traceLimit(durations: number[], limit: number): Frame[] {
  const L = (s: string) => lineOf(limitSolution, s);
  const labels = durations.map((ms, i) => `t${i}: ${ms}ms`);
  const { answer, events } = limitSim(durations, limit);
  const f: Frame[] = [
    {
      line: L("let next = 0"),
      note: `${durations.length} tasks, at most ${limit} at a time. next is the next task to start; running counts tasks in flight.`,
      arrays: [{ label: "tasks", items: labels }],
      vars: { limit: String(limit), next: "0", running: "0" },
    },
  ];
  if (durations.length === 0) {
    f.push({ line: L("if (tasks.length === 0) return resolve(results)"), note: "Nothing to run.", result: show(answer) });
    return f;
  }
  const finished: number[] = [];
  for (const e of events) {
    if (e.finished !== undefined) finished.push(e.finished);
    const startedText = e.started.length ? `start ${e.started.map((i) => `t${i}`).join(", ")}` : "nothing left to start";
    f.push({
      line: e.finished === undefined ? L("while (running < limit") : L("else launch()"),
      note:
        e.finished === undefined
          ? `launch() fills the free slots: ${startedText}. The rest wait.`
          : `At ${e.at} ms t${e.finished} finishes: store its result, free its slot, and launch() again: ${startedText}.`,
      arrays: [{ label: "tasks", items: labels, marked: e.running, done: [...finished] }],
      vars: { time: `${e.at} ms`, running: String(e.running.length) },
    });
  }
  f.push({
    line: L("if (done === tasks.length) resolve(results)"),
    note: `All done. Never more than ${answer.peak} ran at once, and results are in task order.`,
    vars: { peak: String(answer.peak) },
    result: show(answer),
  });
  return f;
}

const limitProblem: Problem = {
  id: "concurrency-limit",
  title: "Run async tasks with a concurrency limit",
  patternId: "js-async",
  difficulty: "hard",
  entry: "runWithLimit",
  statement:
    "runWithLimit(tasks, limit) takes functions that each return a promise. Run them with at most limit in flight at once, starting the next as soon as one finishes, and resolve with all results in task order. Tests report the results, the peak number running and when each task started.",
  examples: [
    {
      args: [[300, 100, 200, 100], 2],
      input: "durations [300, 100, 200, 100] ms, limit 2",
      output: show(limitSim([300, 100, 200, 100], 2).answer),
      explain: "t2 starts when t1 frees a slot at 100 ms; t3 when t0 finishes at 300 ms",
    },
    { args: [[100, 100, 100], 3], input: "three 100 ms tasks, limit 3", output: show(limitSim([100, 100, 100], 3).answer) },
  ],
  constraints: ["Tasks are functions: calling one starts it", "Results in task order", "Never more than limit running"],
  approach: [
    { title: "Batches of k (not quite)", text: "Promise.all on chunks of size k is easy, but a slow task holds up its whole batch while slots sit idle." },
    { title: "A pool that refills", text: "Start limit tasks. Whenever one finishes, store its result at its index and start the next one. A next index, a running count and a done count are all the state you need." },
  ],
  complexity: { time: "O(n) bookkeeping", space: "O(n)" },
  solution: limitSolution,
  harness: limitHarness,
  trace: traceLimit as Problem["trace"],
  tests: [
    { args: [[300, 100, 200, 100], 2], expected: limitSim([300, 100, 200, 100], 2).answer },
    { args: [[100, 100, 100], 3], expected: limitSim([100, 100, 100], 3).answer },
    { args: [[50, 50, 50, 50, 50], 1], expected: limitSim([50, 50, 50, 50, 50], 1).answer },
    { args: [[400, 100, 100, 100, 100], 2], expected: limitSim([400, 100, 100, 100, 100], 2).answer },
  ],
  starter: "function runWithLimit(tasks, limit) {\n  \n}\n",
  mistakes: [
    "Calling every task up front (tasks.map((t) => t())): they all start at once and the limit means nothing.",
    "Chunking into batches: correct results, but slower, and the start times show it (test 4).",
    "results.push(value): results in finishing order.",
  ],
  followUps: [
    "Stop launching after the first failure, or collect failures like allSettled.",
    "Make it a reusable limiter: const limit = pLimit(2); limit(() => fetch(url)).",
    "Where it's used: uploading many files, crawling, bulk API calls under a rate limit.",
  ],
  sayIt:
    "I keep a pool: start up to limit tasks, and every time one finishes, store its result at its own index and start the next one. A next index, a running count and a done count are enough; when done equals the number of tasks I resolve with the results in order.",
};

// ───────────────────────────── Retry with backoff ─────────────────────────────

const retrySolution = `async function retry(fn, retries, delay) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries) throw err;
      await new Promise((r) => setTimeout(r, delay * 2 ** attempt));
    }
  }
}`;

const retryHarness = `async function __harness(retry, failures, retries, delay) {
  const attempts = [];
  const fn = () => {
    attempts.push(__clock.now());
    return attempts.length <= failures
      ? Promise.reject(new Error("fail #" + attempts.length))
      : Promise.resolve("ok on try " + attempts.length);
  };
  const out = retry(fn, retries, delay);
  out.catch(() => {});
  await __runTimers();
  try {
    return { result: await out, attempts };
  } catch (e) {
    return { error: e.message, attempts };
  }
}`;

function retryAnswer(failures: number, retries: number, delay: number) {
  const tries = Math.min(failures, retries) + 1;
  const attempts: number[] = [];
  let t = 0;
  for (let k = 0; k < tries; k++) {
    attempts.push(t);
    t += delay * 2 ** k;
  }
  return failures <= retries
    ? { result: `ok on try ${tries}`, attempts }
    : { error: `fail #${tries}`, attempts };
}

function traceRetry(failures: number, retries: number, delay: number): Frame[] {
  const L = (s: string) => lineOf(retrySolution, s);
  const ans = retryAnswer(failures, retries, delay);
  const f: Frame[] = [];
  ans.attempts.forEach((at, k) => {
    const fails = k < failures;
    f.push({
      line: L("return await fn()"),
      note: `Attempt ${k + 1} at ${at} ms ${fails ? "fails" : "succeeds"}.`,
      arrays: [{ label: "attempts (ms)", items: ans.attempts.slice(0, k + 1), marked: [k] }],
      vars: { attempt: String(k), retries: String(retries) },
    });
    if (fails && k >= retries)
      f.push({ line: L("if (attempt >= retries) throw err"), note: `That was the last retry (${retries} allowed): give up and rethrow the last error.`, vars: { attempt: String(k) } });
    else if (fails)
      f.push({
        line: L("setTimeout(r, delay * 2 ** attempt)"),
        note: `Wait ${delay} × 2^${k} = ${delay * 2 ** k} ms before trying again. Doubling the wait gives a struggling server room to recover.`,
        vars: { attempt: String(k), wait: `${delay * 2 ** k} ms` },
      });
  });
  f.push({ line: L("return await fn()"), note: "The waits were " + ans.attempts.slice(1).map((a, k) => a - ans.attempts[k]).join(", ") + " ms: exponential backoff.", result: show(ans) });
  return f;
}

const retryProblem: Problem = {
  id: "retry-backoff",
  title: "Retry with exponential backoff",
  patternId: "js-async",
  difficulty: "medium",
  entry: "retry",
  statement:
    "retry(fn, retries, delay) calls the async function fn and returns its result. If it rejects, wait and try again, up to retries more times, doubling the wait each time (delay, 2·delay, 4·delay…). If the last try fails too, reject with its error. Tests report the outcome and the time of each attempt.",
  examples: [
    { args: [2, 3, 100], input: "fn fails twice, then works; retries 3, delay 100", output: show(retryAnswer(2, 3, 100)) },
    { args: [5, 2, 100], input: "fn always fails; retries 2, delay 100", output: show(retryAnswer(5, 2, 100)) },
  ],
  constraints: ["Timers run on a virtual clock", "retries counts extra attempts after the first"],
  approach: [
    { title: "A loop with try/catch", text: "await fn() inside try. On failure, give up if this was the last attempt; otherwise await a sleep and loop." },
    { title: "Exponential backoff", text: "Wait delay × 2^attempt. Real systems add random jitter so thousands of clients don't retry in lockstep." },
  ],
  complexity: { time: "O(retries) attempts", space: "O(1)" },
  solution: retrySolution,
  harness: retryHarness,
  trace: traceRetry as Problem["trace"],
  tests: [
    { args: [2, 3, 100], expected: retryAnswer(2, 3, 100) },
    { args: [5, 2, 100], expected: retryAnswer(5, 2, 100) },
    { args: [0, 3, 100], expected: retryAnswer(0, 3, 100) },
    { args: [3, 3, 50], expected: retryAnswer(3, 3, 50) },
  ],
  starter: "async function retry(fn, retries, delay) {\n  \n}\n",
  mistakes: [
    "return fn() inside try without await: the rejection escapes the try/catch and is never retried.",
    "Off by one: retries 3 means 4 attempts in total.",
    "A fixed delay instead of doubling (the attempt times in the tests show it).",
  ],
  followUps: [
    "Add jitter: wait a random amount between 0 and delay × 2^attempt (full jitter).",
    "Only retry what's retryable: network errors, 429 and 5xx. Never retry a 400.",
    "Respect a Retry-After header, and cap the maximum wait.",
  ],
  sayIt:
    "A loop: try await fn() and return the result. On failure, if this was the last allowed attempt I rethrow; otherwise I sleep for delay times two to the attempt number and go round again. Doubling the wait is exponential backoff; in production I'd add jitter and only retry errors that can succeed on a retry.",
};

// ───────────────────────────── call / apply ─────────────────────────────

const callSolution = `Function.prototype.myCall = function (thisArg, ...args) {
  const ctx = thisArg == null ? globalThis : Object(thisArg);
  const key = Symbol("fn");
  ctx[key] = this;
  try {
    return ctx[key](...args);
  } finally {
    delete ctx[key];
  }
};

Function.prototype.myApply = function (thisArg, args = []) {
  return this.myCall(thisArg, ...args);
};`;

const callHarness = `function __harness(_impl, kind, name, args) {
  const person = { name };
  function greet(greeting, punctuation) {
    return greeting + ", " + this.name + punctuation;
  }
  function double() {
    return this * 2;
  }
  const result =
    kind === "call" ? greet.myCall(person, ...args)
    : kind === "apply" ? greet.myApply(person, args)
    : double.myCall(args[0]);
  // The temporary key must be gone afterwards.
  const leftovers = Reflect.ownKeys(person).length - 1;
  return { result, leftovers };
}`;

type CallKind = "call" | "apply" | "primitive";
const callAnswer = (kind: CallKind, name: string, args: (string | number)[]) => ({
  result: kind === "primitive" ? (args[0] as number) * 2 : `${args[0]}, ${name}${args[1]}`,
  leftovers: 0,
});

function traceCall(kind: CallKind, name: string, args: (string | number)[]): Frame[] {
  const L = (s: string) => lineOf(callSolution, s);
  const ans = callAnswer(kind, name, args);
  const target = kind === "primitive" ? String(args[0]) : `{ name: ${q(name)} }`;
  const f: Frame[] = [];
  if (kind === "apply")
    f.push({
      line: L("return this.myCall(thisArg, ...args)"),
      note: `greet.myApply(person, ${show(args)}): apply is call with the arguments in an array. Spread them and delegate.`,
      vars: { args: show(args) },
    });
  f.push({
    line: L("const ctx = thisArg == null"),
    note:
      kind === "primitive"
        ? `thisArg is the number ${args[0]}. You can't add a property to a primitive, so Object(${args[0]}) boxes it into a Number object.`
        : "thisArg is the person object. (null or undefined would mean globalThis, as in sloppy mode.)",
    vars: { ctx: kind === "primitive" ? `Number {${args[0]}}` : target },
  });
  f.push({
    line: L("ctx[key] = this"),
    note: `Inside myCall, this is the function (${kind === "primitive" ? "double" : "greet"}). Attach it to ctx under a fresh Symbol, so it can't clash with a real property.`,
    vars: { "ctx[key]": kind === "primitive" ? "double" : "greet" },
  });
  f.push({
    line: L("return ctx[key](...args)"),
    note: "Call it as a method: obj.method() sets this to obj. That's the whole trick behind call.",
    vars: { this: target, args: show(kind === "primitive" ? [] : args) },
  });
  f.push({
    line: L("delete ctx[key]"),
    note: "finally removes the temporary key even if the function throws, so the object is left as it was.",
    vars: { leftovers: "0" },
  });
  f.push({ line: L("return ctx[key](...args)"), note: `The function returns ${show(ans.result)}.`, result: show(ans) });
  return f;
}

const callProblem: Problem = {
  id: "function-call-apply",
  title: "Implement call and apply",
  patternId: "js-async",
  difficulty: "medium",
  entry: "Function.prototype.myCall",
  statement:
    "Add Function.prototype.myCall(thisArg, ...args) and Function.prototype.myApply(thisArg, argsArray). They run the function right away with this set to thisArg, without using call, apply or bind. They must not leave anything behind on thisArg.",
  examples: [
    { args: ["call", "Jay", ["Hello", "!"]], input: 'greet.myCall({ name: "Jay" }, "Hello", "!")', output: show(callAnswer("call", "Jay", ["Hello", "!"])) },
    { args: ["apply", "Jay", ["Hi", "?"]], input: 'greet.myApply({ name: "Jay" }, ["Hi", "?"])', output: show(callAnswer("apply", "Jay", ["Hi", "?"])) },
  ],
  constraints: ["No call, apply or bind", "Primitives as thisArg are boxed", "Clean up after yourself"],
  approach: [
    { title: "obj.fn() sets this to obj", text: "So temporarily make the function a method of thisArg, call it, and remove it." },
    { title: "Use a Symbol key", text: "A Symbol can't collide with an existing property, and try/finally guarantees the clean-up." },
    { title: "apply is call with an array", text: "myApply spreads the array into myCall." },
  ],
  complexity: { time: "O(args)", space: "O(1)" },
  solution: callSolution,
  harness: callHarness,
  trace: traceCall as Problem["trace"],
  tests: [
    { args: ["call", "Jay", ["Hello", "!"]], expected: callAnswer("call", "Jay", ["Hello", "!"]) },
    { args: ["apply", "Jay", ["Hi", "?"]], expected: callAnswer("apply", "Jay", ["Hi", "?"]) },
    { args: ["primitive", "", [21]], expected: callAnswer("primitive", "", [21]) },
    { args: ["call", "Asha", ["Hey", "."]], expected: callAnswer("call", "Asha", ["Hey", "."]) },
  ],
  starter: "Function.prototype.myCall = function (thisArg, ...args) {\n  \n};\n\nFunction.prototype.myApply = function (thisArg, args = []) {\n  \n};\n",
  mistakes: [
    'Using a string key like "fn": it could overwrite a real property of the object.',
    "Forgetting to delete the key, leaving the function on the user's object.",
    "Not boxing primitives: setting a property on a number silently does nothing in sloppy mode (and throws in strict mode).",
  ],
  followUps: [
    "call vs apply vs bind: call and apply run now (arguments listed vs in an array); bind returns a function for later.",
    "Why arrow functions ignore all three: they have no this of their own.",
  ],
  sayIt:
    "Calling obj.fn() sets this to obj, so I temporarily attach the function to thisArg under a fresh Symbol, call it with the arguments, and delete the key in a finally block. Primitives are boxed with Object(), null or undefined fall back to globalThis, and apply just spreads its array into call.",
};

// ───────────────────────────── get(obj, path) ─────────────────────────────

const getSolution = `function get(obj, path, defaultValue) {
  const keys = Array.isArray(path)
    ? path
    : path.replace(/\\[(\\w+)\\]/g, ".$1").split(".").filter(Boolean);
  let current = obj;
  for (const key of keys) {
    if (current == null) return defaultValue;
    current = current[key];
  }
  return current === undefined ? defaultValue : current;
}`;

function getRef(obj: unknown, path: string | string[], defaultValue?: unknown): unknown {
  const keys = Array.isArray(path) ? path : path.replace(/\[(\w+)\]/g, ".$1").split(".").filter(Boolean);
  let current = obj as Record<string, unknown> | null | undefined;
  for (const key of keys) {
    if (current == null) return defaultValue;
    current = current[key] as Record<string, unknown> | null | undefined;
  }
  return current === undefined ? defaultValue : current;
}

const USER = { user: { name: "Jay", address: { city: "Chennai" }, orders: [{ id: 7, total: 450 }, { id: 9, total: 120 }], manager: null } };

function traceGet(obj: unknown, path: string | string[], defaultValue?: unknown): Frame[] {
  const L = (s: string) => lineOf(getSolution, s);
  const keys = Array.isArray(path) ? path : path.replace(/\[(\w+)\]/g, ".$1").split(".").filter(Boolean);
  const f: Frame[] = [
    {
      line: Array.isArray(path) ? L("? path") : L(': path.replace('),
      note: Array.isArray(path)
        ? "The path is already an array of keys."
        : `Turn ${q(path)} into keys: brackets become dots ("[1]" → ".1"), then split on dots.`,
      arrays: [{ label: "keys", items: keys }],
    },
  ];
  let current = obj as Record<string, unknown> | null | undefined;
  const brief = (v: unknown) => {
    const s = show(v);
    return s.length > 40 ? s.slice(0, 37) + "…" : s;
  };
  for (let i = 0; i < keys.length; i++) {
    if (current == null) {
      f.push({
        line: L("if (current == null) return defaultValue"),
        note: `current is ${current === null ? "null" : "undefined"}, so there's nothing to read ${q(keys[i])} from. Return the default instead of throwing.`,
        arrays: [{ label: "keys", items: keys, pointers: { i } }],
        result: typeof defaultValue === "object" && defaultValue !== null ? show(defaultValue) : String(defaultValue),
      });
      return f;
    }
    current = current[keys[i]] as Record<string, unknown> | null | undefined;
    f.push({
      line: L("current = current[key]"),
      note: `Step into ${q(keys[i])}: ${brief(current)}.`,
      arrays: [{ label: "keys", items: keys, pointers: { i }, done: range(i) }],
      vars: { current: current === undefined ? "undefined" : brief(current) },
    });
  }
  const ans = getRef(obj, path, defaultValue);
  f.push({
    line: L("return current === undefined ? defaultValue : current"),
    note: current === undefined ? "The last key doesn't exist: return the default." : "Found it.",
    result: typeof ans === "object" && ans !== null ? show(ans) : String(ans),
  });
  return f;
}

const getProblem: Problem = {
  id: "lodash-get",
  title: 'get(obj, "a.b.c")',
  patternId: "js-async",
  difficulty: "easy",
  entry: "get",
  statement:
    "Implement get(obj, path, defaultValue) like lodash's _.get. path is a string such as \"user.orders[1].total\" or an array of keys. Return the value at that path, or defaultValue if any step is missing (undefined or null along the way). Never throw.",
  examples: [
    { args: [USER, "user.address.city"], input: 'get(data, "user.address.city")', output: '"Chennai"' },
    { args: [USER, "user.orders[1].total"], input: 'get(data, "user.orders[1].total")', output: "120" },
    { args: [USER, "user.manager.name", "none"], input: 'get(data, "user.manager.name", "none")', output: '"none"', explain: "manager is null" },
  ],
  constraints: ["No optional chaining needed, but it's the modern equivalent", "Paths may use [index] or dots"],
  approach: [
    { title: "Normalise the path", text: 'Replace [x] with .x, split on dots, and drop empty pieces, so "a[0].b" becomes ["a", "0", "b"].' },
    { title: "Walk, guarding each step", text: "Before reading a key, stop if the current value is null or undefined. At the end, undefined means missing: return the default." },
  ],
  complexity: { time: "O(path length)", space: "O(path length)" },
  solution: getSolution,
  fn: getRef as Problem["fn"],
  trace: traceGet as Problem["trace"],
  tests: [
    { args: [USER, "user.address.city"], expected: "Chennai" },
    { args: [USER, "user.orders[1].total"], expected: 120 },
    { args: [USER, "user.manager.name", "none"], expected: "none" },
    { args: [USER, ["user", "orders", "0", "id"]], expected: 7 },
    { args: [USER, "user.phone", "n/a"], expected: "n/a" },
    { args: [{ a: { b: 0 } }, "a.b", 5], expected: 0 },
    { args: [{ a: { b: null } }, "a.b", 5], expected: null },
  ],
  starter: "function get(obj, path, defaultValue) {\n  \n}\n",
  mistakes: [
    "Using || defaultValue at the end: valid falsy values like 0, '' or false get replaced (test 6).",
    "Not stopping at null: reading a key of null throws.",
    "Forgetting the [index] syntax.",
  ],
  followUps: [
    "Today you'd write obj?.user?.orders?.[1]?.total ?? defaultValue; get is still asked for dynamic paths (form libraries, table columns).",
    "Write set(obj, path, value), creating missing objects or arrays along the way.",
  ],
  sayIt:
    "I normalise the path into an array of keys by turning brackets into dots and splitting. Then I walk the object one key at a time, returning the default as soon as the current value is null or undefined. At the end I return the default only if the result is undefined, so real falsy values like 0 and null survive.",
};

// ───────────────────────────── LRU cache ─────────────────────────────

const lruSolution = `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return -1;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }
  put(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }
}`;

const lruHarness = `function __harness(LRUCache, capacity, ops) {
  const cache = new LRUCache(capacity);
  return ops.map(([op, k, v]) => (op === "get" ? cache.get(k) : (cache.put(k, v), null)));
}`;

type LruOp = ["get", number] | ["put", number, number];

function lruRun(capacity: number, ops: LruOp[]) {
  const m = new Map<number, number>();
  const out: (number | null)[] = [];
  const snaps: { op: LruOp; got: number | null; evicted?: number; entries: [string, string][] }[] = [];
  for (const op of ops) {
    let got: number | null = null;
    let evicted: number | undefined;
    if (op[0] === "get") {
      if (m.has(op[1])) {
        const v = m.get(op[1])!;
        m.delete(op[1]);
        m.set(op[1], v);
        got = v;
      } else got = -1;
    } else {
      if (m.has(op[1])) m.delete(op[1]);
      m.set(op[1], op[2]);
      if (m.size > capacity) {
        evicted = m.keys().next().value!;
        m.delete(evicted);
      }
    }
    out.push(got);
    snaps.push({ op, got, evicted, entries: [...m].map(([k, v]) => [String(k), String(v)]) });
  }
  return { out, snaps };
}

function traceLru(capacity: number, ops: LruOp[]): Frame[] {
  const L = (s: string) => lineOf(lruSolution, s);
  const { out, snaps } = lruRun(capacity, ops);
  const f: Frame[] = [
    {
      line: L("this.map = new Map()"),
      note: `Capacity ${capacity}. A Map remembers insertion order, so its first key is always the least recently used one.`,
      store: { kind: "map", label: "map (oldest → newest)", entries: [] },
    },
  ];
  for (const s of snaps) {
    const [op, k] = s.op;
    const store = { kind: "map" as const, label: "map (oldest → newest)", entries: s.entries, highlight: String(k) };
    if (op === "get")
      f.push({
        line: s.got === -1 ? L("if (!this.map.has(key)) return -1") : L("this.map.set(key, value);"),
        note: s.got === -1 ? `get(${k}): not in the cache → -1.` : `get(${k}) → ${s.got}. Delete and re-insert it, which moves it to the newest end.`,
        store,
      });
    else {
      f.push({
        line: s.evicted !== undefined ? L("this.map.delete(oldest)") : lineOf(lruSolution, "this.map.set(key, value);", L("put(key, value)")),
        note:
          `put(${k}, ${s.op[2]}): insert at the newest end.` +
          (s.evicted !== undefined ? ` That's ${capacity + 1} entries, over capacity: evict the oldest key, ${s.evicted}.` : ""),
        store,
      });
    }
  }
  f.push({ line: L("return value"), note: "Both operations are O(1): Map lookups, deletes and inserts.", result: show(out) });
  return f;
}

const LRU_EX: LruOp[] = [["put", 1, 1], ["put", 2, 2], ["get", 1], ["put", 3, 3], ["get", 2], ["put", 4, 4], ["get", 1], ["get", 3], ["get", 4]];

const lruProblem: Problem = {
  id: "lru-cache",
  title: "LRU Cache",
  patternId: "js-async",
  difficulty: "medium",
  leetcode: { number: 146, slug: "lru-cache" },
  entry: "LRUCache",
  statement:
    "Design a class LRUCache(capacity) with get(key), which returns the value or -1, and put(key, value). Both must be O(1). When a put goes over capacity, evict the least recently used key; both get and put count as a use. Tests return get results, with null for each put.",
  examples: [
    { args: [2, LRU_EX], input: "capacity 2: put(1,1) put(2,2) get(1) put(3,3) get(2) put(4,4) get(1) get(3) get(4)", output: show(lruRun(2, LRU_EX).out) },
    { args: [1, [["put", 1, 10], ["put", 1, 20], ["get", 1]]], input: "capacity 1: put(1,10) put(1,20) get(1)", output: "[null, null, 20]" },
  ],
  constraints: ["get and put in O(1)"],
  approach: [
    { title: "Classic: hash map + doubly linked list", text: "The map finds a node in O(1); the list keeps nodes in use order, so moving one to the front or removing the tail is O(1)." },
    { title: "In JavaScript: a Map is enough", text: "A Map iterates in insertion order. To mark a key as used, delete and re-insert it (it moves to the end). The least recently used key is map.keys().next().value." },
  ],
  complexity: { time: "O(1) per operation", space: "O(capacity)" },
  solution: lruSolution,
  harness: lruHarness,
  trace: traceLru as Problem["trace"],
  tests: [
    { args: [2, LRU_EX], expected: lruRun(2, LRU_EX).out },
    { args: [1, [["put", 1, 10], ["put", 1, 20], ["get", 1]]], expected: [null, null, 20] },
    { args: [2, [["put", 1, 1], ["put", 2, 2], ["put", 1, 5], ["put", 3, 3], ["get", 2], ["get", 1]]], expected: [null, null, null, null, -1, 5] },
    { args: [2, [["get", 9]]], expected: [-1] },
  ],
  starter: "class LRUCache {\n  constructor(capacity) {\n    \n  }\n  get(key) {\n    \n  }\n  put(key, value) {\n    \n  }\n}\n",
  mistakes: [
    "Not refreshing a key on get, so a key you just read gets evicted.",
    "Updating an existing key without moving it to the newest end (test 3).",
    "Using a plain object: its key order isn't insertion order for integer-like keys, and lookups of 'oldest' become O(n).",
  ],
  followUps: [
    "Build it with your own doubly linked list (what interviewers expect in Java/C++).",
    "Add a TTL per entry; or LFU (least frequently used, LeetCode 460).",
    "Where LRU shows up: browser and CDN caches, React Query's cache, database buffer pools.",
  ],
  sayIt:
    "I use a Map because it keeps insertion order. get deletes and re-inserts the key so it becomes the most recent; put does the same, and if the size goes over capacity I evict map.keys().next().value, the oldest key. Every step is O(1). The textbook version is a hash map plus a doubly linked list, and a Map gives me both.",
};

// ───────────────────────────── pipe / compose ─────────────────────────────

const pipeSolution = `function pipe(...fns) {
  return (input) => fns.reduce((value, fn) => fn(value), input);
}

function compose(...fns) {
  return (input) => fns.reduceRight((value, fn) => fn(value), input);
}`;

const PIPE_FNS: Record<string, (x: number) => number> = {
  add1: (x) => x + 1,
  double: (x) => x * 2,
  square: (x) => x * x,
};

const pipeHarness = `function __harness(pipe, names, input) {
  const fns = { add1: (x) => x + 1, double: (x) => x * 2, square: (x) => x * x };
  const list = names.map((n) => fns[n]);
  return { pipe: pipe(...list)(input), compose: compose(...list)(input) };
}`;

function pipeAnswer(names: string[], input: number) {
  return {
    pipe: names.reduce((v, n) => PIPE_FNS[n](v), input),
    compose: names.reduceRight((v, n) => PIPE_FNS[n](v), input),
  };
}

function tracePipe(names: string[], input: number): Frame[] {
  const L = (s: string) => lineOf(pipeSolution, s);
  const f: Frame[] = [
    {
      line: L("return (input) =>"),
      note: names.length
        ? `pipe(${names.join(", ")}) and compose(${names.join(", ")}) each return a function waiting for the input, ${input}.`
        : "No functions: reduce starts from the input and has nothing to apply, so both return it unchanged.",
      arrays: [{ label: "fns", items: names }],
      vars: { input: String(input) },
    },
  ];
  let v = input;
  names.forEach((n, i) => {
    const next = PIPE_FNS[n](v);
    f.push({
      line: L("fns.reduce((value, fn) => fn(value), input)"),
      note: `pipe, left to right: ${n}(${v}) = ${next}.`,
      arrays: [{ label: "fns", items: names, pointers: { i }, done: range(i) }],
      vars: { value: String(next) },
    });
    v = next;
  });
  let w = input;
  for (let i = names.length - 1; i >= 0; i--) {
    const next = PIPE_FNS[names[i]](w);
    f.push({
      line: L("fns.reduceRight((value, fn) => fn(value), input)"),
      note: `compose, right to left: ${names[i]}(${w}) = ${next}.`,
      arrays: [{ label: "fns", items: names, pointers: { i } }],
      vars: { value: String(next) },
    });
    w = next;
  }
  f.push({
    line: L("function compose"),
    note: "Same functions, opposite order: compose(f, g)(x) is f(g(x)), the way maths writes it; pipe reads in the order things happen.",
    result: show(pipeAnswer(names, input)),
  });
  return f;
}

const pipeProblem: Problem = {
  id: "pipe-compose",
  title: "pipe and compose",
  patternId: "js-async",
  difficulty: "easy",
  entry: "pipe",
  statement:
    "Write pipe(...fns), which returns a function that passes its input through fns left to right, and compose(...fns), which does the same right to left. With no functions, both return the input unchanged.",
  examples: [
    { args: [["add1", "double", "square"], 3], input: "pipe/compose(add1, double, square)(3)", output: show(pipeAnswer(["add1", "double", "square"], 3)), explain: "pipe: ((3+1)·2)² = 64; compose: 3² = 9, ·2 = 18, +1 = 19" },
    { args: [[], 5], input: "pipe()(5), compose()(5)", output: show(pipeAnswer([], 5)) },
  ],
  constraints: ["Each function takes one argument"],
  approach: [
    { title: "It's a reduce", text: "Start from the input and apply each function to the running value: fns.reduce((v, fn) => fn(v), input). compose uses reduceRight." },
  ],
  complexity: { time: "O(number of functions)", space: "O(1)" },
  solution: pipeSolution,
  harness: pipeHarness,
  trace: tracePipe as Problem["trace"],
  tests: [
    { args: [["add1", "double", "square"], 3], expected: pipeAnswer(["add1", "double", "square"], 3) },
    { args: [[], 5], expected: pipeAnswer([], 5) },
    { args: [["square", "add1"], 4], expected: pipeAnswer(["square", "add1"], 4) },
  ],
  starter: "function pipe(...fns) {\n  \n}\n\nfunction compose(...fns) {\n  \n}\n",
  mistakes: [
    "Mixing up the directions: pipe is left to right, compose right to left.",
    "reduce without an initial value: with no functions it throws, and with some it treats the first function as the starting value.",
  ],
  followUps: [
    "Async pipe: fns.reduce((p, fn) => p.then(fn), Promise.resolve(input)).",
    "Where it shows up: Redux's compose for middleware, RxJS pipe, data transforms.",
  ],
  sayIt:
    "pipe returns a function that reduces over the list, feeding each function the previous result, starting from the input. compose is the same with reduceRight. Passing the input as reduce's initial value makes the empty case return the input unchanged.",
};

export const jsAsync: Pattern = {
  id: "js-async",
  title: "JavaScript: async control & utilities",
  summary:
    "Part 2 of the frontend machine-coding round: Promise.allSettled, race and any, running tasks with a concurrency limit, retry with backoff, call and apply, lodash-style get, an LRU cache, and pipe/compose. Timer tests run on a virtual clock.",
  signals: [
    "Several async results to combine → return new Promise and count settlements",
    "\"At most k at a time\" → a pool: start k, start the next one each time one finishes",
    "Flaky operation → loop with try/catch and an awaited sleep that doubles",
    "O(1) get/put with eviction order → Map (insertion-ordered) or hash map + linked list",
  ],
  template: `// Promise combinator skeleton
function combine(items) {
  return new Promise((resolve, reject) => {
    let remaining = items.length;
    items.forEach((item, i) => {
      Promise.resolve(item).then(
        (value) => { /* record, maybe resolve */ },
        (error) => { /* record or reject */ },
      );
    });
  });
}

// Sleep, for retries and polling
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`,
  gotchas: [
    "A promise settles once: extra resolve/reject calls are silently ignored.",
    "return fn() inside try doesn't catch its rejection; return await fn() does.",
    "Promise.resolve(value) lets plain values and promises be treated the same.",
    "A Map iterates in insertion order; plain objects put integer-like keys first.",
  ],
  problems: [allSettledProblem, raceProblem, anyProblem, limitProblem, retryProblem, callProblem, getProblem, lruProblem, pipeProblem],
  related: [{ patternId: "js-polyfills", problemId: "promise-all", title: "Implement Promise.all" }],
};
