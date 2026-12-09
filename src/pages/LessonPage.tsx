import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { LessonCanvas } from "../components/canvas/LessonCanvas";
import { LearnLayout } from "../components/layout/LearnLayout";
import { LessonHeader } from "../components/lesson/LessonHeader";
import { MetricsStrip } from "../components/lesson/MetricsStrip";
import { OsiJourney } from "../components/lesson/OsiJourney";
import { OwaspTop10 } from "../components/lesson/OwaspTop10";
import { Objectives } from "../components/lesson/Objectives";
import { SandboxPanel } from "../components/lesson/SandboxPanel";
import { StepTimeline } from "../components/lesson/StepTimeline";
import { TeachingPanel } from "../components/lesson/TeachingPanel";
import { getLesson, lessons, moduleOf, modules, neighbours } from "../course";
import { decodeShare } from "../course/share";
import type { Lesson } from "../course/types";
import { useLessonKeys } from "../hooks/useLessonKeys";
import { useSimulationLoop } from "../hooks/useSimulationLoop";
import { useProgressStore } from "../store/progressStore";
import { useSimulationStore } from "../store/simulationStore";
import { useUiStore } from "../store/uiStore";
import { NotFound } from "./NotFound";

function LessonView({ lesson }: { lesson: Lesson }) {
  const load = useSimulationStore((s) => s.load);
  const loaded = useSimulationStore((s) => s.lesson);
  const stepIndex = useSimulationStore((s) => s.stepIndex);
  const markCompleted = useProgressStore((s) => s.markCompleted);
  const setLastLesson = useUiStore((s) => s.setLastLesson);
  const module = moduleOf(lesson);
  const { next } = neighbours(lesson);

  useEffect(() => {
    load(lesson);
    setLastLesson(lesson.id);
  }, [lesson, load, setLastLesson]);

  // Deep links from search (?step=3) and shared sandboxes (?step=3&v=…).
  const { search } = useLocation();
  useEffect(() => {
    if (loaded !== lesson || !search) return;
    const shared = decodeShare(lesson, search);
    const store = useSimulationStore.getState();
    if (shared.stepIndex !== undefined) store.goToStep(shared.stepIndex);
    for (const { targets, value } of shared.values)
      for (const t of targets) store.setProp(t, value);
  }, [loaded, lesson, search]);

  useEffect(() => {
    if (loaded === lesson && stepIndex === lesson.steps.length - 1) markCompleted(lesson.id);
  }, [loaded, lesson, stepIndex, markCompleted]);

  useSimulationLoop();
  useLessonKeys();

  if (loaded !== lesson) return null;

  return (
    <div className="grid gap-4 p-3 sm:gap-5 sm:p-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        <section className="space-y-4 rounded-2xl border border-line bg-panel p-3 sm:p-5">
          <LessonHeader lesson={lesson} module={module} />
          <MetricsStrip lesson={lesson} />
          <LessonCanvas />
        </section>
        <StepTimeline lesson={lesson} />
        {lesson.explainer === "osi-journey" && <OsiJourney />}
        {lesson.explainer === "owasp-top10" && <OwaspTop10 />}
      </div>
      <aside className="space-y-4 xl:sticky xl:top-[4.75rem] xl:row-span-2 xl:self-start">
        <TeachingPanel lesson={lesson} />
        <Objectives lesson={lesson} />
        {stepIndex === lesson.steps.length - 1 && (
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            <Link
              to={`/cheatsheets/${module.id}`}
              className="flex-1 rounded-lg border border-line px-3 py-2 text-center hover:bg-panel-2"
            >
              Module cheatsheet
            </Link>
            <Link
              to={`/practice/quiz/${module.id}`}
              className="flex-1 rounded-lg border border-line px-3 py-2 text-center hover:bg-panel-2"
            >
              Module quiz
            </Link>
            <Link
              to={`/design-lab?lesson=${lesson.id}`}
              className="flex-1 rounded-lg border border-line px-3 py-2 text-center hover:bg-panel-2"
            >
              Open in Design Lab
            </Link>
          </div>
        )}
        {next && stepIndex === lesson.steps.length - 1 && (
          <Link
            to={`/learn/${next.id}`}
            className="block rounded-xl border border-accent/50 bg-accent/10 p-4 font-mono text-sm hover:bg-accent/15"
          >
            Next lesson → <span className="font-semibold">{next.title}</span>
          </Link>
        )}
      </aside>
      <div className="min-w-0 xl:col-start-1">
        <SandboxPanel lesson={lesson} />
      </div>
    </div>
  );
}

function ComingSoon({ id }: { id: string }) {
  const module = modules.find((m) => m.lessons.some((l) => l.id === id))!;
  const title = module.lessons.find((l) => l.id === id)!.title;
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-mono text-xs text-muted">
        {module.number}. {module.title}
      </p>
      <h1 className="mt-2 text-2xl font-bold">{title}</h1>
      <p className="mt-3 text-muted">This lesson is on the roadmap but not built yet.</p>
      <Link
        to={`/learn/${lessons[0].id}`}
        className="mt-6 inline-block font-mono text-sm text-accent hover:underline"
      >
        Start with {lessons[0].title} →
      </Link>
    </div>
  );
}

export function LessonPage() {
  const { id } = useParams();
  const lesson = getLesson(id);
  const isStub = !lesson && modules.some((m) => m.lessons.some((l) => l.id === id));

  return (
    <LearnLayout currentId={id}>
      {lesson ? (
        <LessonView key={lesson.id} lesson={lesson} />
      ) : isStub ? (
        <ComingSoon id={id!} />
      ) : (
        <NotFound />
      )}
    </LearnLayout>
  );
}
