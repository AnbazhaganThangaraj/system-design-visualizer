import { getLesson } from "../course";
import type { Lesson } from "../course/types";
import type { ControlTarget, PropValue } from "../engine/types";
import { challenges } from "./challenges";
import type { Challenge, GoalContext } from "./types";

export { challenges };
export { quizzes } from "./quizzes";

/** Goals must all hold for this long, in simulated time, to pass. */
export const HOLD_MS = 10_000;
/** Ignore the first seconds after a reset or change, while queues and windows settle. */
export const WARMUP_MS = 6_000;

export const getChallenge = (id: string | undefined) => challenges.find((c) => c.id === id);

/** The starting settings: the lesson's steps up to `fromStep`, then the challenge's own. */
export function startState(ch: Challenge, lesson: Lesson): Record<ControlTarget, PropValue> {
  const set: Record<ControlTarget, PropValue> = {};
  for (const step of lesson.steps.slice(0, ch.fromStep + 1)) Object.assign(set, step.set ?? {});
  return { ...set, ...ch.start };
}

/** A one-step lesson that runs the challenge on its lesson's simulation. */
export function lessonFor(ch: Challenge): Lesson {
  const base = getLesson(ch.lessonId);
  if (!base) throw new Error(`Challenge ${ch.id}: unknown lesson ${ch.lessonId}`);
  const allowed = new Set(ch.controls);
  return {
    ...base,
    id: `practice-${ch.id}`,
    title: ch.title,
    summary: ch.brief,
    controls: base.controls.filter((c) => allowed.has(c.target)),
    steps: [
      {
        kind: "problem",
        short: "Challenge",
        title: ch.title,
        text: ch.brief,
        set: startState(ch, base),
      },
    ],
  };
}

/** Settings to apply for a set of control values, including each control's linked targets. */
export function expandSet(
  lesson: Lesson,
  values: Record<ControlTarget, PropValue>,
): [ControlTarget, PropValue][] {
  const out: [ControlTarget, PropValue][] = [];
  for (const [t, v] of Object.entries(values) as [ControlTarget, PropValue][]) {
    out.push([t, v]);
    const control = lesson.controls.find((c) => c.target === t);
    if (control && control.kind !== "select") for (const a of control.also ?? []) out.push([a, v]);
  }
  return out;
}

export function evaluate(ch: Challenge, ctx: GoalContext) {
  const results = ch.goals.map((g) => ({ label: g.label, value: g.value(ctx), pass: g.pass(ctx) }));
  return { results, allPass: results.every((r) => r.pass) };
}
