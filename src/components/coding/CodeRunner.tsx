import { useRef, useState, type KeyboardEvent } from "react";
import type { RunResult } from "../../coding/runner";
import { show } from "../../coding/runner";
import type { Problem } from "../../coding/types";
import { useCodingStore } from "../../store/codingStore";

const TIMEOUT_MS = 3000;

function runInWorker(problem: Problem, code: string): Promise<RunResult> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("../../coding/runner.worker.ts", import.meta.url), {
      type: "module",
    });
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({
        error: `Stopped after ${TIMEOUT_MS / 1000} s. Is there an infinite loop?`,
        results: [],
        logs: [],
      });
    }, TIMEOUT_MS);
    worker.onmessage = (e: MessageEvent<RunResult>) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ error: e.message || "The code crashed.", results: [], logs: [] });
    };
    worker.postMessage({
      code,
      entry: problem.entry,
      tests: problem.tests,
      harness: problem.harness,
      react: problem.react,
    });
  });
}

export function CodeRunner({ problem }: { problem: Problem }) {
  const draft = useCodingStore((s) => s.drafts[problem.id]);
  const { setDraft, markSolved } = useCodingStore.getState();
  const code = draft ?? problem.starter;
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);

  const load = (next: string) => {
    setDraft(problem.id, next);
    setResult(null);
  };

  const run = async () => {
    setRunning(true);
    const r = await runInWorker(problem, code);
    setRunning(false);
    setResult(r);
    if (!r.error && r.results.length && r.results.every((x) => x.pass)) markSolved(problem.id);
  };

  // Tab inserts two spaces; Cmd/Ctrl+Enter runs.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void run();
    } else if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: a, selectionEnd: b } = el;
      const next = code.slice(0, a) + "  " + code.slice(b);
      setDraft(problem.id, next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = a + 2;
      });
    }
  };

  const passed = result?.results.filter((r) => r.pass).length ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 font-mono text-xs">
        <button
          onClick={() => load(problem.starter)}
          className="rounded-lg border border-line px-2.5 py-1.5 hover:bg-panel-2"
        >
          Blank
        </button>
        {problem.yours && (
          <button
            onClick={() => load(problem.yours!.code)}
            className="rounded-lg border border-line px-2.5 py-1.5 hover:bg-panel-2"
          >
            Load my solution
          </button>
        )}
        <button
          onClick={() => load(problem.solution)}
          className="rounded-lg border border-line px-2.5 py-1.5 hover:bg-panel-2"
        >
          Load reference
        </button>
      </div>
      <textarea
        ref={ref}
        value={code}
        onChange={(e) => setDraft(problem.id, e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={Math.min(22, Math.max(8, code.split("\n").length + 2))}
        className="w-full resize-y rounded-xl border border-line bg-panel-2/60 p-3 font-mono text-[13px] leading-6 text-ink outline-none focus:border-accent/60"
        aria-label="Your code"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => void run()}
          disabled={running}
          className="rounded-lg bg-accent px-4 py-2 font-mono text-sm font-semibold text-accent-ink disabled:opacity-60"
        >
          {running ? "Running…" : "▶ Run tests"}
        </button>
        <span className="font-mono text-[11px] text-faint">
          {problem.tests.length} tests · Ctrl/⌘ + Enter · runs in your browser
        </span>
        {result && !result.error && (
          <span
            className={`ml-auto font-mono text-sm font-semibold ${passed === result.results.length ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
          >
            {passed}/{result.results.length} passed
          </span>
        )}
      </div>

      {result?.error && (
        <p className="rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2 font-mono text-sm text-rose-700 dark:text-rose-300">
          {result.error}
        </p>
      )}

      {result && result.results.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line font-mono text-xs">
          {result.results.map((r, i) => {
            const t = problem.tests[i];
            return (
              <li
                key={i}
                className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-start sm:gap-3"
              >
                <span
                  className={`w-12 shrink-0 font-semibold ${r.pass ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}
                >
                  {r.pass ? "✓ pass" : "✗ fail"}
                </span>
                <span className="min-w-0 flex-1 break-all text-muted">
                  {problem.entry}({t.args.map(show).join(", ")})
                  {!r.pass && (
                    <span className="block text-ink">
                      {r.error
                        ? `threw ${r.error}`
                        : `got ${r.got}, expected ${show(t.expected)}${t.unordered ? " (any order)" : ""}`}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {result && result.logs.length > 0 && (
        <details className="rounded-xl border border-line bg-panel-2/40 px-3 py-2" open>
          <summary className="cursor-pointer font-mono text-[11px] text-muted">
            console ({result.logs.length})
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto font-mono text-xs text-muted">
            {result.logs.join("\n")}
          </pre>
        </details>
      )}
    </div>
  );
}
