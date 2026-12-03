import type { Lesson, Module } from "../../course/types";
import { Pill } from "./ui";

const LEVEL_STYLE = {
  beginner: "border-emerald-500/50 text-emerald-700 dark:text-emerald-300",
  intermediate: "border-amber-500/50 text-amber-700 dark:text-amber-300",
  advanced: "border-rose-500/50 text-rose-700 dark:text-rose-300",
};

export function LessonHeader({ lesson, module }: { lesson: Lesson; module: Module }) {
  const position = module.lessons.findIndex((l) => l.id === lesson.id) + 1;
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-mono text-xs text-muted">
          {module.number}. {module.title} <span className="text-faint">/</span> Lesson {position} of{" "}
          {module.lessons.length}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{lesson.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">{lesson.promise}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Pill className="border-line text-muted">◷ {lesson.minutes} min</Pill>
        <Pill className={LEVEL_STYLE[lesson.level]}>{lesson.level}</Pill>
        <Pill className="border-violet-500/50 text-violet-700 dark:text-violet-300">
          {lesson.steps.length} steps
        </Pill>
      </div>
    </header>
  );
}
