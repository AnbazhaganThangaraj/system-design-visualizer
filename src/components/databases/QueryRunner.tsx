import { useState, type KeyboardEvent } from "react";
import { runQuery, runReference, type Engine } from "../../databases/engine";
import {
  checkPlan,
  compareTables,
  type RunOutput,
  type Verdict,
} from "../../databases/engine/result";
import { ENGINE_LABEL, STARTER } from "../../databases/engine/labels";
import { useDbStore } from "../../store/dbStore";
import { ResultGrid, StageViewer } from "./ResultView";

interface Props {
  engine: Engine;
  /** Where the draft is saved. */
  storageKey: string;
  initial?: string;
  /** When set, the result is checked against this reference answer. */
  reference?: { code: string; ordered: boolean };
  /** When set, the EXPLAIN plan is checked instead of the rows. */
  planCheck?: { contains: string[]; forbids: string[] };
  /** The full answer, for the "Load answer" button. */
  answer?: string;
  onSolved?: () => void;
}

/** Editor + Run + result for one engine. */
export function QueryRunner({
  engine,
  storageKey,
  initial,
  reference,
  planCheck,
  answer,
  onSolved,
}: Props) {
  const draft = useDbStore((s) => s.drafts[storageKey]);
  const setDraft = useDbStore((s) => s.setDraft);
  const code = draft ?? initial ?? STARTER[engine];
  const [running, setRunning] = useState(false);
  const [firstLoad, setFirstLoad] = useState(false);
  const [out, setOut] = useState<RunOutput | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [expected, setExpected] = useState<RunOutput | null>(null);

  const load = (next: string) => {
    setDraft(storageKey, next);
    setOut(null);
    setVerdict(null);
  };

  const run = async () => {
    setRunning(true);
    const slow = engine === "sql" ? setTimeout(() => setFirstLoad(true), 400) : undefined;
    const r = await runQuery(engine, code);
    clearTimeout(slow);
    setFirstLoad(false);
    setOut(r);
    setVerdict(null);
    if (planCheck && r.table) {
      const v = checkPlan(r.table, planCheck);
      setVerdict(v);
      if (v.ok) onSolved?.();
    } else if (planCheck && !r.error) {
      setVerdict({ ok: false, reason: "No query plan in the result. End with EXPLAIN SELECT …" });
    } else if (reference && r.table) {
      const ref = await runReference(engine, reference.code);
      setExpected(ref);
      if (ref.table) {
        const v = compareTables(ref.table, r.table, reference.ordered);
        setVerdict(v);
        if (v.ok) onSolved?.();
      }
    } else if (reference && !r.error) {
      setVerdict({ ok: false, reason: "That didn't return any rows to check." });
    }
    setRunning(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void run();
    } else if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      const el = e.currentTarget;
      const { selectionStart: a, selectionEnd: b } = el;
      setDraft(storageKey, code.slice(0, a) + "  " + code.slice(b));
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = a + 2;
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 font-mono text-xs">
        <button
          type="button"
          onClick={() => load(initial ?? STARTER[engine])}
          className="rounded-lg border border-line px-2.5 py-1.5 hover:bg-panel-2"
        >
          {initial ? "Start over" : "Blank"}
        </button>
        {answer && (
          <button
            type="button"
            onClick={() => load(answer)}
            className="rounded-lg border border-line px-2.5 py-1.5 hover:bg-panel-2"
          >
            Load answer
          </button>
        )}
      </div>
      <textarea
        value={code}
        onChange={(e) => setDraft(storageKey, e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        wrap="off"
        autoCapitalize="off"
        autoCorrect="off"
        rows={Math.min(24, Math.max(7, code.split("\n").length + 2))}
        className="w-full resize-y rounded-xl border border-line bg-panel-2/60 p-3 font-mono text-[13px] leading-6 text-ink outline-none focus:border-accent/60"
        aria-label={`Your ${ENGINE_LABEL[engine]} query`}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={running}
          className="rounded-lg bg-accent px-4 py-2 font-mono text-sm font-semibold text-accent-ink disabled:opacity-60"
        >
          {running ? (firstLoad ? "Starting PostgreSQL…" : "Running…") : "▶ Run"}
        </button>
        <span className="font-mono text-[11px] text-faint">
          Ctrl/⌘ + Enter · runs in your browser
          {engine === "sql" ? " · changes are rolled back" : " · on a fresh copy of the data"}
        </span>
        {out?.ms !== undefined && (
          <span className="font-mono text-[11px] text-faint">{out.ms} ms</span>
        )}
        {verdict && (
          <span
            className={`ml-auto font-mono text-sm font-semibold ${
              verdict.ok
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {verdict.ok ? "✓ Correct" : "✗ Not yet"}
          </span>
        )}
      </div>

      {verdict && !verdict.ok && verdict.reason && (
        <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          {verdict.reason}
        </p>
      )}
      {out?.error && (
        <p className="whitespace-pre-wrap rounded-lg border border-rose-500/50 bg-rose-500/10 px-3 py-2 font-mono text-sm text-rose-700 dark:text-rose-300">
          {out.error}
        </p>
      )}
      {out?.message && (
        <p className="rounded-lg border border-line bg-panel-2/40 px-3 py-2 font-mono text-sm text-muted">
          {out.message}
        </p>
      )}
      {out?.table && <ResultGrid table={out.table} caption="Your result" />}
      {out?.stages && out.stages.length > 1 && <StageViewer stages={out.stages} />}
      {verdict && !verdict.ok && expected?.table && (
        <details className="rounded-xl border border-line px-3 py-2">
          <summary className="cursor-pointer font-mono text-[11px] text-muted">
            Show the expected result
          </summary>
          <div className="mt-2">
            <ResultGrid table={expected.table} caption="Expected" />
          </div>
        </details>
      )}
    </div>
  );
}
