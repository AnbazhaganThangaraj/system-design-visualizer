import type { OutputQuestion } from "./output";

/**
 * "Predict the render" questions. Each one is a component called App, rendered once (no
 * StrictMode); then the listed actions happen. Tests compile the JSX and run it on real React,
 * so every answer is what React 19 actually logs.
 */
const IMPORTS = `import { useState, useEffect, useLayoutEffect, memo } from "react";\n\n`;

const q = (x: Omit<OutputQuestion, "topic" | "code"> & { code: string; actions: ("click" | "unmount")[]; scenario: string }): OutputQuestion => ({
  ...x,
  topic: "React rendering",
  code: IMPORTS + x.code,
  react: { actions: x.actions, scenario: x.scenario },
});

export const reactOutputQuestions: OutputQuestion[] = [
  q({
    id: "react-mount-unmount",
    title: "Render, effect, cleanup",
    code: `function App() {
  console.log("render");
  useEffect(() => {
    console.log("effect");
    return () => console.log("cleanup");
  }, []);
  return <p>hi</p>;
}`,
    actions: ["unmount"],
    scenario: "Mount <App />, then unmount it.",
    output: ["render", "effect", "cleanup"],
    options: ["render\neffect\ncleanup", "effect\nrender\ncleanup", "render\ncleanup\neffect", "render\neffect"],
    explain:
      "React calls the component (render), puts the result on screen, and only then runs effects. The cleanup runs when the component unmounts (and before the effect runs again, if its deps change).",
    followUp:
      "In development, StrictMode mounts twice on purpose: render, render, effect, cleanup, effect. That surfaces effects that forget to clean up.",
  }),
  q({
    id: "react-parent-child-effects",
    title: "Parent and child effect order",
    code: `function Child() {
  console.log("child render");
  useEffect(() => console.log("child effect"), []);
  return null;
}

function App() {
  console.log("parent render");
  useEffect(() => console.log("parent effect"), []);
  return <Child />;
}`,
    actions: [],
    scenario: "Mount <App />.",
    output: ["parent render", "child render", "child effect", "parent effect"],
    options: [
      "parent render\nchild render\nparent effect\nchild effect",
      "parent render\nchild render\nchild effect\nparent effect",
      "child render\nparent render\nchild effect\nparent effect",
      "parent render\nparent effect\nchild render\nchild effect",
    ],
    explain:
      "Rendering goes top-down: the parent renders first, and its JSX tells React to render the child. Effects run bottom-up after commit: children's effects before their parent's, so a parent's effect can rely on its children being set up.",
  }),
  q({
    id: "react-batching",
    title: "setCount(count + 1) three times",
    code: `function App() {
  const [count, setCount] = useState(0);
  console.log("render", count);
  const onClick = () => {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
  };
  return <button onClick={onClick}>+3?</button>;
}`,
    actions: ["click"],
    scenario: "Mount <App />, then click the button once.",
    output: ["render 0", "render 1"],
    options: ["render 0\nrender 3", "render 0\nrender 1\nrender 2\nrender 3", "render 0\nrender 1", "render 0\nrender 1\nrender 1\nrender 1"],
    explain:
      "count is a constant 0 inside this render's onClick, so all three calls are setCount(1). React batches the updates in one event into a single re-render, so there's one render, with 1.",
    followUp: "Use the updater form, setCount((c) => c + 1), to build on the previous update.",
  }),
  q({
    id: "react-updater",
    title: "Updater functions",
    code: `function App() {
  const [count, setCount] = useState(0);
  console.log("render", count);
  const onClick = () => {
    setCount((c) => c + 1);
    setCount((c) => c + 1);
    setCount((c) => c + 1);
  };
  return <button onClick={onClick}>+3</button>;
}`,
    actions: ["click"],
    scenario: "Mount <App />, then click the button once.",
    output: ["render 0", "render 3"],
    options: ["render 0\nrender 1", "render 0\nrender 3", "render 0\nrender 1\nrender 2\nrender 3", "render 0\nrender 3\nrender 3"],
    explain:
      "Each updater receives the result of the one before it (0 → 1 → 2 → 3). They're still batched, so React re-renders once, with 3.",
  }),
  q({
    id: "react-stale-after-set",
    title: "Reading state right after setting it",
    code: `function App() {
  const [count, setCount] = useState(0);
  console.log("render", count);
  const onClick = () => {
    setCount(count + 1);
    console.log("clicked", count);
  };
  return <button onClick={onClick}>+1</button>;
}`,
    actions: ["click"],
    scenario: "Mount <App />, then click the button once.",
    output: ["render 0", "clicked 0", "render 1"],
    options: ["render 0\nclicked 1\nrender 1", "render 0\nrender 1\nclicked 1", "render 0\nclicked 0\nrender 1", "render 0\nrender 1\nclicked 0"],
    explain:
      "setState doesn't change the variable: it asks React for a new render. This render's count stays 0 until the handler finishes, and the next render gets a new count (1).",
    followUp: "If you need the new value right away, compute it first: const next = count + 1; setCount(next); use(next).",
  }),
  q({
    id: "react-empty-deps",
    title: "An effect with [] deps",
    code: `function App() {
  const [n, setN] = useState(0);
  console.log("render", n);
  useEffect(() => {
    console.log("effect", n);
  }, []);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
}`,
    actions: ["click", "click"],
    scenario: "Mount <App />, then click the button twice.",
    output: ["render 0", "effect 0", "render 1", "render 2"],
    options: [
      "render 0\neffect 0\nrender 1\neffect 1\nrender 2\neffect 2",
      "effect 0\nrender 0\nrender 1\nrender 2",
      "render 0\nrender 1\nrender 2\neffect 2",
      "render 0\neffect 0\nrender 1\nrender 2",
    ],
    explain:
      "An empty dependency array means the effect runs after the first render only. Re-renders call the component again, but React skips the effect because no dependency changed.",
    followUp: "The linter (react-hooks/exhaustive-deps) would flag n missing from the deps: inside, n is stuck at 0.",
  }),
  q({
    id: "react-deps-resubscribe",
    title: "Cleanup when deps change",
    code: `function App() {
  const [n, setN] = useState(0);
  useEffect(() => {
    console.log("subscribe", n);
    return () => console.log("unsubscribe", n);
  }, [n]);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
}`,
    actions: ["click", "unmount"],
    scenario: "Mount <App />, click the button once, then unmount.",
    output: ["subscribe 0", "unsubscribe 0", "subscribe 1", "unsubscribe 1"],
    options: [
      "subscribe 0\nsubscribe 1\nunsubscribe 1",
      "subscribe 0\nunsubscribe 1\nsubscribe 1\nunsubscribe 1",
      "subscribe 0\nunsubscribe 0\nsubscribe 1\nunsubscribe 1",
      "subscribe 0\nsubscribe 1\nunsubscribe 0\nunsubscribe 1",
    ],
    explain:
      "When n changes, React first runs the previous effect's cleanup, which still sees the old n (0), and then the new effect. On unmount the last cleanup runs. Each cleanup closes over the values of its own render.",
  }),
  q({
    id: "react-same-value",
    title: "Setting the same value",
    code: `function App() {
  const [n, setN] = useState(0);
  console.log("render");
  return <button onClick={() => setN(0)}>reset</button>;
}`,
    actions: ["click", "click"],
    scenario: "Mount <App />, then click the button twice.",
    output: ["render"],
    options: ["render\nrender\nrender", "render", "render\nrender", "(nothing)"],
    explain:
      "n is already 0, and React compares the new state with Object.is. When it's the same, React skips the re-render.",
    followUp:
      "For objects, a new object is never 'the same': setUser({ ...user }) always re-renders, and mutating then setting the same object never does.",
  }),
  q({
    id: "react-key-remount",
    title: "Changing a key",
    code: `function Counter() {
  useState(() => {
    console.log("init");
    return 0;
  });
  useEffect(() => {
    console.log("mount");
    return () => console.log("unmount");
  }, []);
  return null;
}

function App() {
  const [id, setId] = useState(1);
  return (
    <>
      <button onClick={() => setId(id + 1)}>next</button>
      <Counter key={id} />
    </>
  );
}`,
    actions: ["click"],
    scenario: "Mount <App />, then click the button once.",
    output: ["init", "mount", "init", "unmount", "mount"],
    options: ["init\nmount", "init\nmount\nunmount\ninit\nmount", "init\nmount\ninit\nunmount\nmount", "init\nmount\nmount"],
    explain:
      "A different key means a different component instance: React throws the old Counter away and creates a new one, with fresh state. The new one renders first (init); then, at commit, the old one's cleanup runs (unmount) before the new one's effect (mount).",
    followUp: "This is the standard way to reset a form's state when switching records: <Form key={recordId} />.",
  }),
  q({
    id: "react-lazy-init",
    title: "useState(expensive())",
    code: `function expensive() {
  console.log("expensive");
  return 0;
}

function App() {
  const [n, setN] = useState(expensive());
  return <button onClick={() => setN(n + 1)}>{n}</button>;
}`,
    actions: ["click", "click"],
    scenario: "Mount <App />, then click the button twice.",
    output: ["expensive", "expensive", "expensive"],
    options: ["expensive", "expensive\nexpensive", "expensive\nexpensive\nexpensive", "(nothing)"],
    explain:
      "expensive() is an ordinary function call in the component body, so it runs on every render; React just ignores the result after the first. Three renders, three calls.",
    followUp: "Pass the function instead: useState(expensive) or useState(() => expensive()). React calls it on the first render only.",
  }),
  q({
    id: "react-memo-inline-fn",
    title: "memo with an inline function prop",
    code: `const Child = memo(function Child({ onSelect }) {
  console.log("child render");
  return null;
});

function App() {
  const [n, setN] = useState(0);
  console.log("parent render", n);
  return (
    <>
      <button onClick={() => setN(n + 1)}>+</button>
      <Child onSelect={() => {}} />
    </>
  );
}`,
    actions: ["click"],
    scenario: "Mount <App />, then click the button once.",
    output: ["parent render 0", "child render", "parent render 1", "child render"],
    options: [
      "parent render 0\nchild render\nparent render 1",
      "parent render 0\nchild render\nparent render 1\nchild render",
      "parent render 0\nparent render 1\nchild render",
      "child render\nparent render 0\nparent render 1",
    ],
    explain:
      "memo skips a re-render only when every prop is the same (Object.is). () => {} creates a new function on every render, so onSelect always looks changed, and the child re-renders anyway.",
    followUp: "Wrap the handler in useCallback (or let the React Compiler memoise it) so the memo can work.",
  }),
  q({
    id: "react-layout-effect",
    title: "useLayoutEffect vs useEffect",
    code: `function App() {
  console.log("render");
  useEffect(() => console.log("effect"));
  useLayoutEffect(() => console.log("layout effect"));
  return <p>hi</p>;
}`,
    actions: [],
    scenario: "Mount <App />.",
    output: ["render", "layout effect", "effect"],
    options: ["render\neffect\nlayout effect", "layout effect\nrender\neffect", "render\nlayout effect\neffect", "render\nlayout effect"],
    explain:
      "useLayoutEffect runs right after React updates the DOM, before the browser paints. useEffect runs later, after paint. So the layout effect comes first even though it's written second.",
    followUp: "Use useLayoutEffect only to measure the DOM and adjust before the user sees it (tooltips, scroll position); it blocks painting.",
  }),
];
