// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { reactHooks } from "./problems/reactHooks";
import { runTests, show } from "./runner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** renderHook on real React (what Testing Library does), for cross-checking the mini runtime. */
function renderHook<P, R>(hook: (props: P) => R, initialProps?: P) {
  const result = { current: undefined as R | undefined };
  const container = document.createElement("div");
  const root = createRoot(container);
  function Probe({ props }: { props: P }) {
    result.current = hook(props);
    return null;
  }
  act(() => root.render(React.createElement(Probe, { props: initialProps as P })));
  return {
    result,
    rerender: (props: P) => act(() => root.render(React.createElement(Probe, { props }))),
    unmount: () => act(() => root.unmount()),
  };
}

const realEnv = { React, renderHook, act };

describe("custom hooks behave the same on real React", () => {
  for (const p of reactHooks.problems) {
    it(`${p.title}: reference passes on real React`, async () => {
      const run = await runTests(p.solution, p.entry, p.tests, p.harness, { react: true, env: realEnv });
      expect(run.error).toBeUndefined();
      expect(run.results.map((c) => [c.pass, c.got])).toEqual(p.tests.map((t) => [true, show(t.expected)]));
    });
    it(`${p.title}: the starter fails on real React too`, async () => {
      const run = await runTests(p.starter, p.entry, p.tests, p.harness, { react: true, env: realEnv });
      expect(run.results.every((c) => c.pass)).toBe(false);
    });
  }

  // Common wrong answers must fail on both runtimes, with the same results.
  const wrong: Record<string, string> = {
    "use-debounce": `function useDebounce(value, delay) {
  const [d, setD] = useState(value);
  useEffect(() => { setTimeout(() => setD(value), delay); }, [value, delay]);
  return d;
}`,
    "use-interval": `function useInterval(callback, delay) {
  useEffect(() => {
    if (delay === null) return;
    const id = setInterval(callback, delay);
    return () => clearInterval(id);
  }, [delay]);
}`,
    "use-fetch": `function useFetch(url) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  useEffect(() => {
    setState({ loading: true, data: null, error: null });
    fetch(url).then((r) => r.json())
      .then((data) => setState({ loading: false, data, error: null }))
      .catch((e) => setState({ loading: false, data: null, error: e.message }));
  }, [url]);
  return state;
}`,
    "use-previous": `function usePrevious(value) {
  const ref = useRef(undefined);
  ref.current = value;
  return ref.current;
}`,
    "use-local-storage": `function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue];
}`,
  };
  for (const p of reactHooks.problems) {
    const code = wrong[p.id];
    it(`${p.title}: a common mistake fails, identically on both runtimes`, async () => {
      expect(code).toBeTruthy();
      const mini = await runTests(code, p.entry, p.tests, p.harness, { react: true });
      const real = await runTests(code, p.entry, p.tests, p.harness, { react: true, env: realEnv });
      expect(mini.results.every((c) => c.pass)).toBe(false);
      expect(mini.results.map((c) => c.got ?? c.error)).toEqual(real.results.map((c) => c.got ?? c.error));
    });
  }

  // (Not compared: setting the same value right after an update. React may call the component
  // once more before bailing out, without committing; the mini runtime skips that extra call.)
  it("the mini runtime matches React on batching and effect order", async () => {
    const code = `function probe() {}`;
    const harness = `function __harness() {
  const log = [];
  const h = renderHook(() => {
    const [n, setN] = useState(0);
    const [m, setM] = useState(0);
    log.push("render " + n + " " + m);
    useEffect(() => { log.push("effect n=" + n); return () => log.push("cleanup n=" + n); }, [n]);
    useEffect(() => { log.push("effect always"); });
    return { setN, setM };
  });
  act(() => { h.result.current.setN(1); h.result.current.setM(1); h.result.current.setN((x) => x + 1); });
  act(() => h.result.current.setM(5));
  h.unmount();
  return log;
}`;
    const tests = [{ args: [], expected: null }];
    const mini = await runTests(code, "probe", tests, harness, { react: true });
    const real = await runTests(code, "probe", tests, harness, { react: true, env: realEnv });
    expect(mini.results[0].got).toContain("render");
    expect(real.results[0].got).toEqual(mini.results[0].got);
  });
});
