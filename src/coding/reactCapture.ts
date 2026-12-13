// Test-only helper: compile a predict-the-render snippet and run it on real React in jsdom.
import * as React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { transform } from "rolldown/experimental";
import { show } from "./runner";

export async function captureReact(code: string, actions: ("click" | "unmount")[]): Promise<string[]> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const src = code.replace(/^import .* from "react";$/m, "");
  const out = await transform("q.jsx", src, {
    jsx: { runtime: "classic", pragma: "React.createElement", pragmaFrag: "React.Fragment" },
  });
  if (out.errors.length) throw new Error(String(out.errors[0].message));
  const lines: string[] = [];
  const console = {
    log: (...a: unknown[]) => lines.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" ")),
  };
  const names = ["useState", "useEffect", "useLayoutEffect", "memo"] as const;
  const App = new Function("React", "console", ...names, `${out.code}\n;return App;`)(
    React,
    console,
    ...names.map((n) => React[n]),
  );
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => root.render(React.createElement(App)));
  for (const a of actions) {
    if (a === "click") await act(async () => container.querySelector("button")!.click());
    else await act(async () => root.unmount());
  }
  container.remove();
  return lines;
}
