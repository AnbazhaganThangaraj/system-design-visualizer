import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";
import { lineOf, q } from "./helpers";

// ───────────────────────────── usePrevious ─────────────────────────────

const prevSolution = `function usePrevious(value) {
  const ref = useRef(undefined);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref.current;
}`;

const prevHarness = `function __harness(usePrevious, values) {
  const { result, rerender } = renderHook((v) => usePrevious(v), values[0]);
  const seen = [result.current ?? null];
  for (const v of values.slice(1)) {
    rerender(v);
    seen.push(result.current ?? null);
  }
  return seen;
}`;

function tracePrev(values: number[]): Frame[] {
  const L = (s: string) => lineOf(prevSolution, s);
  const f: Frame[] = [];
  let ref: number | null = null;
  const seen: (number | null)[] = [];
  values.forEach((v, i) => {
    const returned = ref;
    seen.push(returned);
    f.push({
      line: L("return ref.current"),
      note: `Render ${i + 1} with value ${v}: the effect hasn't run yet, so ref.current still holds ${returned === null ? "nothing (undefined)" : returned}. Return that.`,
      arrays: [{ label: "values", items: values, pointers: { i }, done: values.map((_, k) => k).filter((k) => k < i) }],
      vars: { "ref.current": returned === null ? "undefined" : String(returned), returned: returned === null ? "undefined" : String(returned) },
    });
    if (i === 0 || values[i - 1] !== v) {
      ref = v;
      f.push({ line: L("ref.current = value"), note: `After the render commits, the effect stores ${v} for next time. Changing a ref doesn't cause a re-render.`, vars: { "ref.current": String(v) } });
    } else {
      f.push({ line: L("}, [value])"), note: `value is still ${v} (deps unchanged), so the effect is skipped; ref.current stays ${ref}.`, vars: { "ref.current": String(ref) } });
    }
  });
  f.push({ line: L("return ref.current"), note: "Each render saw the value from the render before it.", result: show(seen) });
  return f;
}

const usePreviousProblem: Problem = {
  id: "use-previous",
  title: "usePrevious",
  patternId: "react-hooks",
  difficulty: "easy",
  entry: "usePrevious",
  react: true,
  statement:
    "Write usePrevious(value): it returns the value from the previous render (undefined on the first). Tests re-render with a sequence of values and record what it returns each time.",
  examples: [
    { args: [[1, 2, 3]], input: "renders with 1, then 2, then 3", output: "[null, 1, 2]", explain: "undefined (shown as null) on the first render" },
    { args: [[1, 2, 2, 3]], input: "renders with 1, 2, 2, 3", output: "[null, 1, 2, 2]" },
  ],
  constraints: ["React hooks are in scope (no import needed)"],
  approach: [
    { title: "A ref survives re-renders without causing them", text: "useRef gives a box that keeps its value between renders, and writing to it doesn't trigger a render." },
    { title: "Write after render, read during render", text: "Return ref.current during render (the old value), then update it in an effect, which runs after the render has committed. Next render reads what this one stored." },
  ],
  complexity: { time: "O(1) per render", space: "O(1)" },
  solution: prevSolution,
  harness: prevHarness,
  trace: tracePrev as Problem["trace"],
  tests: [
    { args: [[1, 2, 3]], expected: [null, 1, 2] },
    { args: [[1, 2, 2, 3]], expected: [null, 1, 2, 2] },
    { args: [[5]], expected: [null] },
    { args: [["a", "b"]], expected: [null, "a"] },
  ],
  starter: "function usePrevious(value) {\n  \n}\n",
  mistakes: [
    "Storing the previous value in useState: setting it causes an extra render (and a loop if done every render).",
    "Updating ref.current during render instead of in an effect: the returned value is already the new one.",
  ],
  followUps: [
    "Without the [value] deps, a re-render with the same value returns that same value. Which behaviour do you want?",
    "Use it to compare props between renders (e.g. animate when a number goes up or down).",
  ],
  sayIt:
    "I keep the value in a ref, because refs persist across renders without causing new ones. During render I return ref.current, which still holds the last render's value; then an effect, which runs after commit, stores the current value for next time.",
};

// ───────────────────────────── useDebounce ─────────────────────────────

const debSolution = `function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}`;

const debHarness = `async function __harness(useDebounce, delay, script) {
  const { result, rerender } = renderHook((v) => useDebounce(v, delay), "");
  const seen = [];
  for (const [op, x] of script) {
    if (op === "type") rerender(x);
    else await wait(x);
    seen.push(result.current);
  }
  return seen;
}`;

type DebStep = ["type", string] | ["wait", number];

function traceDeb(delay: number, script: DebStep[]): Frame[] {
  const L = (s: string) => lineOf(debSolution, s);
  const f: Frame[] = [];
  let now = 0;
  let value = "";
  let debounced = "";
  let due: number | null = null;
  const seen: string[] = [];
  const vars = () => ({ time: `${now} ms`, value: q(value), debounced: q(debounced), timer: due === null ? "none" : `→ ${due} ms` });
  const steps = script.map(([op, x]) => (op === "type" ? `type ${q(String(x))}` : `wait ${x} ms`));
  f.push({ line: L("const [debounced"), note: `Mount with value "". debounced starts equal to value; the effect starts a ${delay} ms timer.`, vars: vars() });
  due = delay;
  script.forEach(([op, x], i) => {
    const arrays = [{ label: "steps", items: steps, pointers: { i }, done: steps.map((_, k) => k).filter((k) => k < i) }];
    if (op === "type") {
      value = x as string;
      const old = due;
      due = now + delay;
      f.push({ line: L("return () => clearTimeout(id)"), note: `Type ${q(value)}: value changed, so React runs the cleanup (clears the timer due at ${old} ms) and the effect again: a new timer for ${due} ms.`, arrays, vars: vars() });
    } else {
      const end = now + (x as number);
      if (due !== null && due <= end) {
        now = due;
        debounced = value;
        due = null;
        f.push({ line: L("setTimeout(() => setDebounced(value)"), note: `At ${now} ms the timer fires: debounced becomes ${q(debounced)} and the component re-renders.`, arrays, vars: vars() });
      }
      now = end;
      f.push({ line: L("return debounced"), note: `Waited until ${now} ms: the hook returns ${q(debounced)}.`, arrays, vars: vars() });
    }
    seen.push(debounced);
  });
  f.push({ line: L("return debounced"), note: "Fast typing produced one update, after the pause.", vars: vars(), result: show(seen) });
  return f;
}

const useDebounceProblem: Problem = {
  id: "use-debounce",
  title: "useDebounce",
  patternId: "react-hooks",
  difficulty: "medium",
  entry: "useDebounce",
  react: true,
  statement:
    "Write useDebounce(value, delay): it returns value, but only updates after value has stopped changing for delay ms. Used to search as the user types without a request per keystroke. Tests type and wait, recording the returned value after each step.",
  examples: [
    {
      args: [300, [["type", "a"], ["wait", 100], ["type", "ab"], ["wait", 100], ["type", "abc"], ["wait", 300]]],
      input: 'delay 300: type "a", wait 100, type "ab", wait 100, type "abc", wait 300',
      output: '["", "", "", "", "", "abc"]',
    },
    { args: [300, [["type", "x"], ["wait", 300]]], input: 'delay 300: type "x", wait 300', output: '["", "x"]' },
  ],
  constraints: ["React hooks are in scope", "setTimeout / clearTimeout run on a virtual clock"],
  approach: [
    { title: "State plus an effect", text: "Keep the debounced value in state. An effect on [value, delay] starts a timer that copies value into that state." },
    { title: "Cleanup cancels the previous timer", text: "When value changes before the timer fires, React runs the effect's cleanup first: clearTimeout. Only the last timer survives, so the update happens once, after the pause." },
  ],
  complexity: { time: "O(1) per change", space: "O(1)" },
  solution: debSolution,
  harness: debHarness,
  trace: traceDeb as Problem["trace"],
  tests: [
    { args: [300, [["type", "a"], ["wait", 100], ["type", "ab"], ["wait", 100], ["type", "abc"], ["wait", 300]]], expected: ["", "", "", "", "", "abc"] },
    { args: [300, [["type", "x"], ["wait", 300]]], expected: ["", "x"] },
    { args: [200, [["type", "a"], ["wait", 250], ["type", "b"], ["wait", 50], ["wait", 200]]], expected: ["", "a", "a", "a", "b"] },
    { args: [300, [["type", "a"], ["wait", 100], ["type", "ab"], ["wait", 250], ["wait", 100]]], expected: ["", "", "", "", "ab"] },
  ],
  starter: "function useDebounce(value, delay) {\n  \n}\n",
  mistakes: [
    "No cleanup: every keystroke's timer fires, so the value updates once per keystroke, just later.",
    "Leaving delay out of the deps: changing the delay keeps the old timing (and the linter warns).",
    "Debouncing the API call inside the component with a plain debounce(): it's recreated on every render unless memoised.",
  ],
  followUps: [
    "Use it for search: useEffect(() => { fetch(…debouncedQuery) }, [debouncedQuery]).",
    "useDebouncedCallback: debounce a function instead of a value (keep the timer in a ref).",
  ],
  sayIt:
    "I store the debounced value in state, and an effect on value and delay starts a timer that copies value into it. Its cleanup clears the timer, so whenever value changes before the delay, React cancels the pending timer and starts a new one. The state only updates once the value has been stable for delay ms.",
};

// ───────────────────────────── useInterval ─────────────────────────────

const intSolution = `function useInterval(callback, delay) {
  const savedCallback = useRef(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);
  useEffect(() => {
    if (delay === null) return;
    const id = setInterval(() => savedCallback.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
}`;

const intHarness = `async function __harness(useInterval, script) {
  const useCounter = (delay) => {
    const [count, setCount] = useState(0);
    useInterval(() => setCount(count + 1), delay);
    return count;
  };
  const { result, rerender } = renderHook(useCounter, script[0][1]);
  const seen = [];
  for (const [op, x] of script.slice(1)) {
    if (op === "delay") rerender(x);
    else await wait(x);
    seen.push(result.current);
  }
  return seen;
}`;

type IntStep = ["delay", number | null] | ["wait", number];

function traceInt(script: IntStep[]): Frame[] {
  const L = (s: string) => lineOf(intSolution, s);
  const f: Frame[] = [];
  let now = 0;
  let count = 0;
  let delay = script[0][1] as number | null;
  let started = 0;
  const seen: number[] = [];
  const steps = script.slice(1).map(([op, x]) => (op === "delay" ? `delay ${x === null ? "null" : x}` : `wait ${x}`));
  const vars = () => ({ time: `${now} ms`, delay: delay === null ? "null (paused)" : `${delay} ms`, count: String(count) });
  f.push({ line: L("const savedCallback = useRef"), note: "The component calls useInterval(() => setCount(count + 1), delay). That callback is a new function every render, capturing that render's count. Keep the latest one in a ref.", vars: vars() });
  f.push({ line: L("setInterval(() => savedCallback.current()"), note: `Start one interval for ${delay} ms. It always calls savedCallback.current, so it never runs a stale callback.`, vars: vars() });
  script.slice(1).forEach(([op, x], i) => {
    const arrays = [{ label: "steps", items: steps, pointers: { i }, done: steps.map((_, k) => k).filter((k) => k < i) }];
    if (op === "delay") {
      const old = delay;
      delay = x as number | null;
      started = now;
      f.push({
        line: delay === null ? L("if (delay === null) return") : L("setInterval(() => savedCallback.current()"),
        note: delay === null ? `delay → null: the cleanup clears the interval and no new one starts. Paused.` : `delay ${old === null ? "null" : old} → ${delay}: clear the old interval, start a new one at ${delay} ms.`,
        arrays,
        vars: vars(),
      });
    } else {
      const end = now + (x as number);
      let ticks = 0;
      if (delay !== null) {
        let next = started + delay * (Math.floor((now - started) / delay) + 1);
        while (next <= end) {
          ticks++;
          count++;
          next += delay;
        }
        if (ticks > 0) started = started + delay * Math.floor((end - started) / delay);
      }
      now = end;
      f.push({
        line: ticks > 0 ? L("savedCallback.current = callback") : L("if (delay === null) return"),
        note: ticks > 0 ? `${ticks} tick${ticks === 1 ? "" : "s"}. Each one calls the latest callback (the ref is refreshed after every render), so count goes up every time: ${count}.` : "No ticks while paused (or not due yet).",
        arrays,
        vars: vars(),
      });
    }
    seen.push(count);
  });
  f.push({ line: L("return () => clearInterval(id)"), note: "Fresh callbacks via the ref, one interval per delay.", vars: vars(), result: show(seen) });
  return f;
}

const useIntervalProblem: Problem = {
  id: "use-interval",
  title: "useInterval (no stale closures)",
  patternId: "react-hooks",
  difficulty: "hard",
  entry: "useInterval",
  react: true,
  statement:
    "Write useInterval(callback, delay): call the latest callback every delay ms; delay = null pauses it. Tests use it as a counter, useInterval(() => setCount(count + 1), delay), and record count. A naive setInterval in useEffect gets stuck at 1 because its callback sees the first render's count forever.",
  examples: [
    { args: [[["delay", 300], ["wait", 1000], ["delay", null], ["wait", 1000], ["delay", 100], ["wait", 250]]], input: "delay 300 · wait 1000 · pause · wait 1000 · delay 100 · wait 250", output: "[3, 3, 3, 3, 5]" },
    { args: [[["delay", 100], ["wait", 350]]], input: "delay 100 · wait 350", output: "[3]" },
  ],
  constraints: ["React hooks are in scope", "Timers run on a virtual clock"],
  approach: [
    { title: "The stale-closure trap", text: "useEffect(() => { const id = setInterval(callback, delay); … }, [delay]) captures the first render's callback, so setCount(count + 1) keeps setting 1." },
    { title: "Keep the latest callback in a ref", text: "One effect stores callback in a ref after every render. The interval calls ref.current, which is always fresh, without restarting the interval." },
    { title: "Restart only when delay changes", text: "A second effect on [delay] sets up and clears the interval. null means don't start one: paused." },
  ],
  complexity: { time: "O(1) per tick", space: "O(1)" },
  solution: intSolution,
  harness: intHarness,
  trace: traceInt as Problem["trace"],
  tests: [
    { args: [[["delay", 300], ["wait", 1000], ["delay", null], ["wait", 1000], ["delay", 100], ["wait", 250]]], expected: [3, 3, 3, 3, 5] },
    { args: [[["delay", 100], ["wait", 350]]], expected: [3] },
    { args: [[["delay", null], ["wait", 500]]], expected: [0] },
  ],
  starter: "function useInterval(callback, delay) {\n  \n}\n",
  mistakes: [
    "Passing callback straight to setInterval with [delay] deps: a stale closure, so the count sticks at 1.",
    "Putting callback in the interval effect's deps: the interval restarts every render and may never fire if renders are frequent.",
    "Forgetting clearInterval in the cleanup: intervals pile up on every delay change and after unmount.",
  ],
  followUps: [
    "Another fix inside a component: setCount((c) => c + 1) doesn't read count at all.",
    "React's useEffectEvent (stable in React 19.2) solves the same 'latest callback' problem.",
    "useTimeout: the same pattern with setTimeout.",
  ],
  sayIt:
    "The trap is a stale closure: the interval would keep calling the first render's callback. So I store the latest callback in a ref, updated by an effect after every render, and the interval calls ref.current. A second effect depends only on delay: it starts the interval, clears it in the cleanup, and does nothing for null, which pauses it.",
};

// ───────────────────────────── useLocalStorage ─────────────────────────────

const lsSolution = `function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    const stored = localStorage.getItem(key);
    return stored !== null ? JSON.parse(stored) : initialValue;
  });
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}`;

const lsHarness = `function __harness(useLocalStorage, stored, script) {
  if (stored !== null) localStorage.setItem("theme", stored);
  let hook = renderHook(() => useLocalStorage("theme", "light"));
  const snap = () => [hook.result.current[0], JSON.parse(localStorage.getItem("theme"))];
  const seen = [snap()];
  for (const [op, x] of script) {
    if (op === "set") act(() => hook.result.current[1](x));
    else if (op === "toggle") act(() => hook.result.current[1]((t) => (t === "light" ? "dark" : "light")));
    else {
      hook.unmount();
      hook = renderHook(() => useLocalStorage("theme", "light"));
    }
    seen.push(snap());
  }
  return seen;
}`;

type LsStep = ["set", string] | ["toggle"] | ["remount"];

function traceLs(stored: string | null, script: LsStep[]): Frame[] {
  const L = (s: string) => lineOf(lsSolution, s);
  const f: Frame[] = [];
  let storage: string | null = stored === null ? null : JSON.parse(stored);
  let value = storage ?? "light";
  const seen: string[][] = [];
  const vars = () => ({ value: q(value), localStorage: storage === null ? "empty" : q(JSON.stringify(storage)) });
  f.push({
    line: L("return stored !== null"),
    note: stored === null ? 'First render: nothing stored under "theme", so start from the initial value "light". The function form of useState runs only on the first render, so storage is read once.' : `First render: localStorage already has ${stored}: start from ${q(value)}.`,
    vars: vars(),
  });
  storage = value;
  f.push({ line: L("localStorage.setItem"), note: "After render, the effect writes the value to localStorage.", vars: vars() });
  seen.push([value, storage]);
  for (const [op, x] of script) {
    if (op === "remount") {
      f.push({ line: L("const stored = localStorage.getItem(key)"), note: `Unmount and mount again (say, reload the page): the new instance reads ${q(JSON.stringify(storage))} back from storage.`, vars: vars() });
      value = storage!;
    } else {
      value = op === "set" ? x! : value === "light" ? "dark" : "light";
      f.push({ line: L("return [value, setValue]"), note: op === "set" ? `setValue(${q(x!)}) re-renders with the new value.` : `setValue(t => …) toggles to ${q(value)}.`, vars: vars() });
      storage = value;
      f.push({ line: L("localStorage.setItem"), note: "value changed, so the effect saves it.", vars: vars() });
    }
    seen.push([value, storage!]);
  }
  f.push({ line: L("return [value, setValue]"), note: "Same API as useState, but it survives remounts and reloads.", vars: vars(), result: show(seen) });
  return f;
}

const useLocalStorageProblem: Problem = {
  id: "use-local-storage",
  title: "useLocalStorage",
  patternId: "react-hooks",
  difficulty: "medium",
  entry: "useLocalStorage",
  react: true,
  statement:
    "Write useLocalStorage(key, initialValue): it works like useState, returning [value, setValue], but loads the starting value from localStorage (JSON) and saves every change there. Tests record [value, what's stored] after each step.",
  examples: [
    { args: [null, [["set", "dark"], ["remount"]]], input: 'nothing stored · set "dark" · unmount and mount again', output: '[["light", "light"], ["dark", "dark"], ["dark", "dark"]]' },
    { args: ['"dark"', [["toggle"]]], input: 'stored "dark" · toggle', output: '[["dark", "dark"], ["light", "light"]]' },
  ],
  constraints: ["React hooks are in scope", "localStorage is a fresh fake per test"],
  approach: [
    { title: "Lazy initial state", text: "useState(() => …) runs the function only on the first render, so localStorage is read once, not on every render." },
    { title: "Sync with an effect", text: "An effect on [key, value] writes JSON.stringify(value). Return [value, setValue] so it's a drop-in replacement for useState, including the function form of setValue." },
  ],
  complexity: { time: "O(size of value) per change", space: "O(1)" },
  solution: lsSolution,
  harness: lsHarness,
  trace: traceLs as Problem["trace"],
  tests: [
    { args: [null, [["set", "dark"], ["remount"]]], expected: [["light", "light"], ["dark", "dark"], ["dark", "dark"]] },
    { args: ['"dark"', [["toggle"]]], expected: [["dark", "dark"], ["light", "light"]] },
    { args: [null, [["toggle"], ["toggle"], ["remount"]]], expected: [["light", "light"], ["dark", "dark"], ["light", "light"], ["light", "light"]] },
  ],
  starter: "function useLocalStorage(key, initialValue) {\n  \n}\n",
  mistakes: [
    "useState(JSON.parse(localStorage.getItem(key))) without a function: it reads storage on every render.",
    "Storing values without JSON.stringify: numbers and objects come back as strings like \"[object Object]\".",
    "Not handling corrupt JSON or blocked storage (Safari private mode): wrap reads and writes in try/catch.",
  ],
  followUps: [
    "Sync between tabs: listen to the window 'storage' event.",
    "Server rendering: localStorage doesn't exist on the server; read it in an effect, or use useSyncExternalStore.",
  ],
  sayIt:
    "Like useState, but the initial value comes from localStorage through a lazy initialiser, so storage is read once. An effect on key and value writes the JSON back whenever it changes. I return [value, setValue] so callers use it exactly like useState.",
};

// ───────────────────────────── useFetch ─────────────────────────────

const fetchSolution = `function useFetch(url) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, data: null, error: null });
    fetch(url, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setState({ loading: false, data, error: null }))
      .catch((error) => {
        if (error.name !== "AbortError") {
          setState({ loading: false, data: null, error: error.message });
        }
      });
    return () => controller.abort();
  }, [url]);
  return state;
}`;

const fetchHarness = `const __responses = {};
function fetch(url, { signal } = {}) {
  return new Promise((resolve, reject) => {
    const r = __responses[url];
    const id = setTimeout(() => {
      if (r && r.ok) resolve({ ok: true, json: async () => r.data });
      else reject(new Error(r ? r.error : "404 Not Found"));
    }, r ? r.ms : 50);
    if (signal) {
      signal.addEventListener("abort", () => {
        clearTimeout(id);
        const e = new Error("The request was aborted.");
        e.name = "AbortError";
        reject(e);
      });
    }
  });
}
async function __harness(useFetch, responses, script) {
  Object.assign(__responses, responses);
  const { result, rerender } = renderHook((url) => useFetch(url), script[0][1]);
  const snap = () => {
    const s = result.current;
    if (s.loading) return "loading";
    return s.error ? "error: " + s.error : "data: " + JSON.stringify(s.data);
  };
  const seen = [snap()];
  for (const [op, x] of script.slice(1)) {
    if (op === "url") rerender(x);
    else await wait(x);
    seen.push(snap());
  }
  return seen;
}`;

type Resp = { ok: true; data: unknown; ms: number } | { ok: false; error: string; ms: number };
type FetchStep = ["url", string] | ["wait", number];

function traceFetch(responses: Record<string, Resp>, script: FetchStep[]): Frame[] {
  const L = (s: string) => lineOf(fetchSolution, s);
  const f: Frame[] = [];
  let now = 0;
  let url = script[0][1] as string;
  let state = "loading";
  let inflight: { url: string; at: number } | null = { url, at: (responses[url]?.ms ?? 50) };
  const seen = [state];
  const steps = script.slice(1).map(([op, x]) => (op === "url" ? `url ${x}` : `wait ${x} ms`));
  const vars = () => ({ time: `${now} ms`, url, state, inFlight: inflight ? `${inflight.url} (done at ${inflight.at} ms)` : "none" });
  f.push({ line: L("fetch(url, { signal"), note: `Mount with ${url}: the effect creates an AbortController and starts the request. State: loading.`, vars: vars() });
  script.slice(1).forEach(([op, x], i) => {
    const arrays = [{ label: "steps", items: steps, pointers: { i }, done: steps.map((_, k) => k).filter((k) => k < i) }];
    if (op === "url") {
      const old = inflight;
      url = x as string;
      inflight = { url, at: now + (responses[url]?.ms ?? 50) };
      state = "loading";
      f.push({ line: L("return () => controller.abort()"), note: `url changes to ${url}. The cleanup aborts ${old ? `the ${old.url} request still in flight` : "the old controller"}, so its response can never land. A new request starts; state is loading again.`, arrays, vars: vars() });
    } else {
      const end = now + (x as number);
      if (inflight && inflight.at <= end) {
        now = inflight.at;
        const r = responses[inflight.url];
        state = r && r.ok ? `data: ${JSON.stringify(r.data)}` : `error: ${r ? r.error : "404 Not Found"}`;
        f.push({ line: r && r.ok ? L("setState({ loading: false, data, error: null })") : L("setState({ loading: false, data: null, error: error.message })"), note: `At ${now} ms the ${inflight.url} response arrives → ${state}.`, arrays, vars: vars() });
        inflight = null;
      }
      now = end;
      f.push({ line: L("return state"), note: `At ${now} ms the hook returns: ${state}.`, arrays, vars: vars() });
    }
    seen.push(state);
  });
  f.push({ line: L("return state"), note: "Only the latest URL's response is ever shown.", vars: vars(), result: show(seen) });
  return f;
}

const RESP_AB: Record<string, Resp> = {
  "/users/a": { ok: true, data: { id: "a" }, ms: 500 },
  "/users/b": { ok: true, data: { id: "b" }, ms: 100 },
};

const useFetchProblem: Problem = {
  id: "use-fetch",
  title: "useFetch (with abort)",
  patternId: "react-hooks",
  difficulty: "hard",
  entry: "useFetch",
  react: true,
  statement:
    "Write useFetch(url) returning { loading, data, error }. When url changes, the old request must not be able to overwrite the new result: a slow response for the old URL arriving late is the classic race condition. Tests use a fake fetch with per-URL delays and record the state after each step.",
  examples: [
    {
      args: [RESP_AB, [["url", "/users/a"], ["wait", 200], ["url", "/users/b"], ["wait", 500]]],
      input: "/users/a (500 ms) · wait 200 · switch to /users/b (100 ms) · wait 500",
      output: '["loading", "loading", "loading", "data: {\\"id\\":\\"b\\"}"]',
      explain: "a would arrive at 500 ms, after b, but it was aborted",
    },
    {
      args: [{ "/x": { ok: false, error: "500 Server Error", ms: 100 } }, [["url", "/x"], ["wait", 200]]],
      input: "/x fails after 100 ms",
      output: '["loading", "error: 500 Server Error"]',
    },
  ],
  constraints: ["React hooks, fetch and AbortController are in scope", "Timers run on a virtual clock"],
  approach: [
    { title: "Fetch in an effect on [url]", text: "Start the request in useEffect and store loading, data and error in state." },
    { title: "Cancel in the cleanup", text: "When url changes (or the component unmounts), React runs the cleanup first. Abort the request there with an AbortController, so a late response can't overwrite newer data." },
    { title: "Ignore AbortError", text: "An aborted fetch rejects with an AbortError. That's expected, so don't show it as an error." },
  ],
  complexity: { time: "O(1) per request", space: "O(1)" },
  solution: fetchSolution,
  harness: fetchHarness,
  trace: traceFetch as Problem["trace"],
  tests: [
    { args: [RESP_AB, [["url", "/users/a"], ["wait", 200], ["url", "/users/b"], ["wait", 500]]], expected: ["loading", "loading", "loading", 'data: {"id":"b"}'] },
    { args: [{ "/x": { ok: false, error: "500 Server Error", ms: 100 } }, [["url", "/x"], ["wait", 200]]], expected: ["loading", "error: 500 Server Error"] },
    { args: [RESP_AB, [["url", "/users/a"], ["wait", 600]]], expected: ["loading", 'data: {"id":"a"}'] },
  ],
  starter: "function useFetch(url) {\n  \n}\n",
  mistakes: [
    "No cleanup: switching from a slow URL to a fast one shows the fast data, then the stale slow data overwrites it.",
    "Treating AbortError as a failure, so the UI flashes an error on every URL change.",
    "Making the effect callback itself async: it would return a promise, and React expects a cleanup function or nothing.",
  ],
  followUps: [
    "Without AbortController: a let ignore = false flag set in the cleanup, checked before setState.",
    "Caching, deduplication, retries and refetch on focus: why teams use TanStack Query or SWR instead of hand-rolled hooks.",
    "React 19's use() with Suspense for data fetching.",
  ],
  sayIt:
    "I fetch inside an effect on url, keeping loading, data and error in state. The effect creates an AbortController and its cleanup aborts it, so when url changes or the component unmounts, the old request is cancelled and can't overwrite newer data. Aborts reject with AbortError, which I ignore.",
};

export const reactHooks: Pattern = {
  id: "react-hooks",
  title: "React: custom hooks",
  summary:
    "Write the hooks frontend interviews ask for: usePrevious, useDebounce, useInterval, useLocalStorage and useFetch. They test effects and cleanups, refs, stale closures and race conditions. Your hook runs against scripted scenarios (type, wait, re-render) on a virtual clock.",
  signals: [
    "Something must happen after render, or be cleaned up → useEffect with a cleanup",
    "A value must persist without causing renders → useRef",
    "A callback must see the latest state without restarting a subscription → keep it in a ref",
    "Async work tied to changing input → cancel it in the cleanup (AbortController or an ignore flag)",
  ],
  template: `function useSomething(input) {
  const [state, setState] = useState(initial);
  const latest = useRef(null);          // survives renders, no re-render on change

  useEffect(() => {
    // start: subscribe, set a timer, fetch…
    return () => {
      // cleanup: runs before the next effect and on unmount
    };
  }, [input]);                          // re-run only when input changes

  return state;
}`,
  gotchas: [
    "Effects run after render; cleanups run before the next effect and on unmount.",
    "A closure sees the state from the render it was created in (stale closures).",
    "Setting state to the same value (Object.is) skips the re-render.",
    "useState(expensive()) runs expensive() every render; useState(() => expensive()) runs it once.",
    "In StrictMode, development mounts components twice to surface missing cleanups.",
  ],
  problems: [usePreviousProblem, useDebounceProblem, useIntervalProblem, useLocalStorageProblem, useFetchProblem],
};
