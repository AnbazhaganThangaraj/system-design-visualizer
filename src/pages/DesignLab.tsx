import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DesignCanvas } from "../components/lab/DesignCanvas";
import { PropertiesPanel } from "../components/lab/PropertiesPanel";
import { MetricsStrip } from "../components/lesson/MetricsStrip";
import { getLesson } from "../course";
import { useSimulationLoop } from "../hooks/useSimulationLoop";
import { decodeDesign, designFromLesson, encodeDesign, MAX_NODES, warnings } from "../lab/design";
import { PALETTE } from "../lab/palette";
import { TEMPLATES } from "../lab/templates";
import { useLabStore } from "../store/labStore";
import { useSimulationStore } from "../store/simulationStore";

export function DesignLab() {
  const design = useLabStore((s) => s.design);
  const notice = useLabStore((s) => s.notice);
  const hasSelection = useLabStore((s) => s.selected !== null);
  const { addNode, setDesign, setTitle, rebuild, removeNode, setNotice } = useLabStore.getState();
  const lesson = useSimulationStore((s) => s.lesson);
  const [params, setParams] = useSearchParams();
  const [shareState, setShareState] = useState<"idle" | "copied" | "failed">("idle");

  // Open a shared link (#d=…) or a lesson (?lesson=id); otherwise resume the saved design.
  useEffect(() => {
    const hash = window.location.hash.match(/^#d=(.+)$/);
    const fromLink = hash && decodeDesign(hash[1]);
    const fromLesson = getLesson(params.get("lesson") ?? undefined);
    if (fromLink) {
      setDesign(fromLink);
      window.history.replaceState(null, "", "/design-lab");
    } else if (fromLesson) {
      setDesign(designFromLesson(fromLesson));
      setParams({}, { replace: true });
    } else rebuild();
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useSimulationLoop();

  // Delete or Backspace removes the selected node (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select")) return;
      const { selected } = useLabStore.getState();
      if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        removeNode(selected);
      }
      if (e.key === "Escape") useLabStore.getState().select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [removeNode]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  const share = async () => {
    const url = `${window.location.origin}/design-lab#d=${encodeDesign(design)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareState("copied");
    } catch {
      window.history.replaceState(null, "", url);
      setShareState("failed");
    }
    setTimeout(() => setShareState("idle"), 2500);
  };

  const issues = warnings(design);

  return (
    <div className="grid gap-4 p-3 sm:gap-5 sm:p-5 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_320px]">
      <aside
        className={`${hasSelection ? "order-3" : "order-2"} space-y-4 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-[4.75rem] lg:self-start`}
      >
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">Add</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {PALETTE.map((p) => (
              <button
                key={p.type}
                onClick={() => addNode(p.type)}
                disabled={design.nodes.length >= MAX_NODES}
                title={p.hint}
                className="rounded-lg border border-line px-3 py-2 text-left text-sm hover:border-accent/60 hover:bg-panel-2 disabled:opacity-40"
              >
                + {p.name}
              </button>
            ))}
          </div>
        </section>
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">Start from</h2>
          <div className="mt-3 space-y-1.5">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                onClick={() => setDesign(structuredClone(t.design))}
                title={t.description}
                className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-muted hover:bg-panel-2 hover:text-ink"
              >
                {t.name}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-faint">
            Or open any lesson's diagram from its last step with <em>Open in Design Lab</em>.
          </p>
        </section>
      </aside>

      <div className="order-1 min-w-0 space-y-4 lg:order-none lg:col-start-2 lg:row-start-1">
        <section className="space-y-4 rounded-2xl border border-line bg-panel p-3 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs text-muted">Design Lab</p>
              <input
                value={design.title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-transparent text-2xl font-bold tracking-tight outline-none focus:underline"
                aria-label="Design name"
              />
            </div>
            <button
              onClick={share}
              className="rounded-lg border border-line px-3 py-1.5 font-mono text-xs hover:bg-panel-2"
            >
              {shareState === "copied"
                ? "✓ Link copied"
                : shareState === "failed"
                  ? "Link in address bar"
                  : "⤴ Share link"}
            </button>
          </div>
          {lesson && <MetricsStrip lesson={lesson} shareable={false} />}
          <DesignCanvas />
          {notice && (
            <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
              {notice}
            </p>
          )}
          {issues.length > 0 && (
            <ul className="space-y-1 text-sm">
              {issues.map((w, i) => (
                <li key={i} className="text-muted">
                  <span className="text-amber-500">⚠</span> {w.text}
                </li>
              ))}
            </ul>
          )}
        </section>
        <p className="font-mono text-[11px] text-faint">
          Same engine as the lessons. Need a refresher on a component?{" "}
          <Link to="/cheatsheets" className="text-accent hover:underline">
            Cheatsheets
          </Link>
        </p>
      </div>

      <aside
        className={`${hasSelection ? "order-2" : "order-3"} lg:order-none lg:col-start-2 lg:row-start-2 xl:sticky xl:top-[4.75rem] xl:col-start-3 xl:row-start-1 xl:self-start`}
      >
        <PropertiesPanel />
      </aside>
    </div>
  );
}
