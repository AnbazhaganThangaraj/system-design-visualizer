import type { ControlTarget, PropValue, Snapshot } from "../engine/types";

export interface GoalContext {
  snap: Snapshot;
  /** Snapshot from when the goals last started holding, for counters that must not grow. */
  holdStart: Snapshot | null;
  prop: (target: ControlTarget) => PropValue | undefined;
}

export interface Goal {
  label: string;
  /** Current value, shown next to the goal. */
  value: (ctx: GoalContext) => string;
  pass: (ctx: GoalContext) => boolean;
}

export interface Challenge {
  id: string;
  title: string;
  /** The lesson whose simulation this challenge runs on. */
  lessonId: string;
  /** Apply the lesson's steps up to and including this one before `start`. */
  fromStep: number;
  level: "easy" | "medium" | "hard";
  /** The situation, written as an incident or a request from your team. */
  brief: string;
  start: Record<ControlTarget, PropValue>;
  /** Targets of the lesson controls you're allowed to touch. */
  controls: ControlTarget[];
  goals: Goal[];
  hints: string[];
  /** One working fix, used by the "Show solution" button and by the tests. */
  solution: Record<ControlTarget, PropValue>;
  explanation: string;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
  lessonId?: string;
}

export interface Quiz {
  moduleId: string;
  questions: QuizQuestion[];
}
