import type { PropValue, Scenario, Snapshot, Step, Tone } from "../engine/types";

export type StepKind = "concept" | "problem" | "technique" | "tradeoff" | "recap";

export interface LessonStep extends Step {
  kind: StepKind;
  /** Label under the dot in the step timeline. */
  short: string;
  goodToKnow?: string;
  changes?: { kind: "added" | "changed" | "removed"; text: string }[];
  /** Objective ids this step teaches; they tick off once the learner reaches it. */
  covers?: string[];
}

export interface MetricContext {
  snap: Snapshot;
  /** Snapshot from when the current step began, for "this step" counters. */
  baseline?: Snapshot | null;
  prop: (target: `${string}.${string}`) => PropValue | undefined;
}

export interface LessonMetric {
  label: string;
  text: (ctx: MetricContext) => string;
  tone?: (ctx: MetricContext) => Tone;
}

export type Level = "beginner" | "intermediate" | "advanced";

export interface Lesson extends Scenario {
  moduleId: string;
  minutes: number;
  level: Level;
  /** One-line subtitle under the title. */
  promise: string;
  objectives: { id: string; text: string }[];
  /** 3–4 numbers for the strip above the canvas. The first one is the headline. */
  metrics: LessonMetric[];
  steps: LessonStep[];
  /** Extra interactive panel shown under the step timeline. */
  explainer?: "osi-journey" | "owasp-top10";
}

export interface LessonStub {
  id: string;
  title: string;
  comingSoon: true;
}

export type LessonEntry = Lesson | LessonStub;

export interface Module {
  id: string;
  number: string;
  title: string;
  /** Tailwind colour token used for the folder icon. */
  color: string;
  lessons: LessonEntry[];
}

export function isLesson(entry: LessonEntry): entry is Lesson {
  return !("comingSoon" in entry);
}
