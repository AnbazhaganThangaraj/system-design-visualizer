import { useEffect, type ReactNode } from "react";
import { WorkflowDiagram } from "../../components/work/WorkflowDiagram";
import { Link, NavLink, useParams } from "react-router-dom";
import { LessonCanvas } from "../../components/canvas/LessonCanvas";
import { LessonHeader } from "../../components/lesson/LessonHeader";
import { MetricsStrip } from "../../components/lesson/MetricsStrip";
import { Objectives } from "../../components/lesson/Objectives";
import { SandboxPanel } from "../../components/lesson/SandboxPanel";
import { StepTimeline } from "../../components/lesson/StepTimeline";
import { TeachingPanel } from "../../components/lesson/TeachingPanel";
import type { Lesson } from "../../course/types";
import { useLessonKeys } from "../../hooks/useLessonKeys";
import { useSimulationLoop } from "../../hooks/useSimulationLoop";
import { useSimulationStore } from "../../store/simulationStore";
import { useUiStore } from "../../store/uiStore";
import { getWorkDoc, getWorkLesson, workContent, workModule } from "../../work";
import type { DocBlock, WorkDoc } from "../../work/types";
import { NotFound } from "../NotFound";

/** Only renders children when the private content exists and the switch is on. */
function Gate({ children }: { children: ReactNode }) {
  const visible = useUiStore((s) => s.workVisible);
  const setVisible = useUiStore((s) => s.setWorkVisible);
  if (!workContent) return <NotFound />;
  if (!visible)
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-xl font-semibold">Work projects are switched off</h1>
        <p className="mt-2 text-sm text-muted">This private section only exists on this machine.</p>
        <button
          onClick={() => setVisible(true)}
          className="mt-5 rounded-lg bg-accent px-4 py-2 font-mono text-sm font-semibold text-accent-ink"
        >
          Turn it on
        </button>
      </div>
    );
  return <>{children}</>;
}

function WorkNav() {
  const work = workContent!;
  const cls = ({ isActive }: { isActive: boolean }) =>
    `block rounded-lg px-3 py-1.5 text-sm ${isActive ? "bg-accent/15 text-ink" : "text-muted hover:bg-panel-2 hover:text-ink"}`;
  return (
    <nav className="space-y-4">
      <NavLink to="/work" end className={cls}>
        Overview
      </NavLink>
      <div>
        <p className="px-3 font-mono text-[11px] uppercase tracking-wider text-faint">
          Simulations
        </p>
        {work.lessons.map((l) => (
          <NavLink key={l.id} to={`/work/${l.id}`} className={cls}>
            {l.title}
          </NavLink>
        ))}
      </div>
      <div>
        <p className="px-3 font-mono text-[11px] uppercase tracking-wider text-faint">Reference</p>
        {work.docs.map((d) => (
          <NavLink key={d.id} to={`/work/${d.id}`} className={cls}>
            {d.title}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function WorkLayout({ children }: { children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden border-r border-line p-4 lg:block">
        <div className="sticky top-[4.5rem]">
          <p className="mb-3 px-3 font-mono text-[11px] text-amber-500">
            ● Private · this machine only
          </p>
          <WorkNav />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function WorkLessonView({ lesson }: { lesson: Lesson }) {
  const load = useSimulationStore((s) => s.load);
  const loaded = useSimulationStore((s) => s.lesson);
  useEffect(() => {
    load(lesson);
  }, [lesson, load]);
  useSimulationLoop();
  useLessonKeys();
  if (loaded !== lesson) return null;
  return (
    <div className="grid gap-4 p-3 sm:gap-5 sm:p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        <section className="space-y-4 rounded-2xl border border-line bg-panel p-3 sm:p-5">
          <LessonHeader lesson={lesson} module={workModule!} />
          <MetricsStrip lesson={lesson} shareable={false} />
          <LessonCanvas />
        </section>
        <StepTimeline lesson={lesson} />
      </div>
      <aside className="space-y-4 xl:sticky xl:top-[4.75rem] xl:row-span-2 xl:self-start">
        <TeachingPanel lesson={lesson} />
        <Objectives lesson={lesson} />
      </aside>
      <div className="min-w-0 xl:col-start-1">
        <SandboxPanel lesson={lesson} />
      </div>
    </div>
  );
}

const TONE = {
  info: "border-sky-500/40 bg-sky-500/5",
  warn: "border-amber-500/50 bg-amber-500/10",
  good: "border-emerald-500/40 bg-emerald-500/5",
};

function Block({ block }: { block: DocBlock }) {
  const title = "title" in block && block.title && (
    <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider">{block.title}</h2>
  );
  switch (block.kind) {
    case "diagram":
      return <WorkflowDiagram block={block} />;
    case "text":
      return <p className="leading-relaxed text-muted">{block.text}</p>;
    case "callout":
      return (
        <div className={`rounded-xl border p-4 ${TONE[block.tone]}`}>
          <h3 className="font-semibold">{block.title}</h3>
          <p className="mt-1 text-sm text-muted">{block.text}</p>
        </div>
      );
    case "list":
      return (
        <section>
          {title}
          <ul className="space-y-1.5 text-sm text-muted">
            {block.items.map((i) => (
              <li key={i} className="flex gap-2">
                <span className="text-accent">›</span>
                {i}
              </li>
            ))}
          </ul>
        </section>
      );
    case "flow":
      return (
        <section>
          {title}
          <ol className="space-y-2">
            {block.steps.map((s, i) => (
              <li key={s.title} className="flex gap-3 rounded-xl border border-line bg-panel p-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent/15 font-mono text-xs text-accent">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold">
                    {s.title}
                    {s.detail && (
                      <span className="ml-2 font-mono text-[11px] font-normal text-faint">
                        {s.detail}
                      </span>
                    )}
                  </h3>
                  <p className="text-sm text-muted">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      );
    case "cards":
      return (
        <section>
          {title}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {block.cards.map((c) => (
              <div key={c.title} className="rounded-xl border border-line bg-panel p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{c.title}</h3>
                  {c.badge && (
                    <span className="shrink-0 rounded-full border border-line px-2 py-0.5 font-mono text-[10px] text-muted">
                      {c.badge}
                    </span>
                  )}
                </div>
                <ul className="mt-2 space-y-1 text-sm text-muted">
                  {c.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      );
    case "table":
      return (
        <section className="min-w-0">
          {title}
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-panel-2 font-mono text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  {block.columns.map((c) => (
                    <th key={c} className="px-3 py-2">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {block.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, j) => (
                      <td
                        key={j}
                        className={`px-3 py-2 align-top ${j === 0 ? "font-medium" : "text-muted"}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      );
  }
}

function WorkDocView({ doc }: { doc: WorkDoc }) {
  return (
    <article className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/work" className="hover:text-accent">
            Work
          </Link>{" "}
          / Reference
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{doc.title}</h1>
        <p className="mt-2 max-w-3xl text-muted">{doc.summary}</p>
      </header>
      {doc.blocks.map((b, i) => (
        <Block key={i} block={b} />
      ))}
    </article>
  );
}

export function WorkHome() {
  return (
    <Gate>
      <WorkLayout>
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <p className="font-mono text-xs text-amber-500">
            ● Private · only on this machine, never deployed
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{workContent?.title}</h1>
          <p className="mt-2 max-w-3xl text-muted">{workContent?.subtitle}</p>
          <h2 className="mt-8 font-mono text-sm font-semibold uppercase tracking-wider">
            Simulations
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {workContent?.lessons.map((l) => (
              <Link
                key={l.id}
                to={`/work/${l.id}`}
                className="rounded-xl border border-line bg-panel p-4 hover:border-accent/60"
              >
                <h3 className="font-semibold">{l.title}</h3>
                <p className="mt-1 text-sm text-muted">{l.summary}</p>
              </Link>
            ))}
          </div>
          <h2 className="mt-8 font-mono text-sm font-semibold uppercase tracking-wider">
            Reference
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {workContent?.docs.map((d) => (
              <Link
                key={d.id}
                to={`/work/${d.id}`}
                className="rounded-xl border border-line bg-panel p-4 hover:border-accent/60"
              >
                <h3 className="font-semibold">{d.title}</h3>
                <p className="mt-1 text-sm text-muted">{d.summary}</p>
              </Link>
            ))}
          </div>
          <div className="mt-8 lg:hidden">
            <WorkNav />
          </div>
        </div>
      </WorkLayout>
    </Gate>
  );
}

export function WorkItemPage() {
  const { itemId } = useParams();
  const lesson = getWorkLesson(itemId);
  const doc = getWorkDoc(itemId);
  return (
    <Gate>
      <WorkLayout>
        {lesson ? (
          <WorkLessonView key={lesson.id} lesson={lesson} />
        ) : doc ? (
          <WorkDocView doc={doc} />
        ) : (
          <NotFound />
        )}
      </WorkLayout>
    </Gate>
  );
}
