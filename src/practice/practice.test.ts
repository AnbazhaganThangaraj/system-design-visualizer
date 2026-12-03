import { describe, expect, it } from "vitest";
import { getLesson, modules } from "../course";
import { Simulation } from "../engine/Simulation";
import type { ControlTarget, Snapshot } from "../engine/types";
import { challenges, evaluate, expandSet, HOLD_MS, lessonFor, quizzes, WARMUP_MS } from ".";

function run(sim: Simulation, ms: number) {
  for (let t = 0; t < ms; t += 16) sim.step(16);
}

/** Run like the page does: passes once every goal holds for HOLD_MS after warm-up. */
function attempt(sim: Simulation, ch: (typeof challenges)[number], maxMs: number) {
  let holdStart: Snapshot | null = null;
  let last = evaluate(ch, { snap: sim.snapshot(), holdStart: null, prop: (t) => sim.getProp(t) });
  for (let t = 0; t < maxMs; t += 500) {
    run(sim, 500);
    if (t < WARMUP_MS) continue;
    const snap = sim.snapshot();
    last = evaluate(ch, { snap, holdStart, prop: (x) => sim.getProp(x) });
    if (!last.allPass) holdStart = null;
    else if (!holdStart) holdStart = snap;
    else if (snap.time - holdStart.time >= HOLD_MS) return { passed: true, last };
  }
  return { passed: false, last };
}

describe.each(challenges.map((c) => [c.id, c] as const))("challenge %s", (_id, ch) => {
  it("uses a real lesson and real controls", () => {
    const lesson = getLesson(ch.lessonId)!;
    expect(lesson).toBeDefined();
    const targets = new Set(lesson.controls.map((c) => c.target));
    for (const t of ch.controls) expect(targets.has(t), t).toBe(true);
    for (const t of Object.keys(ch.solution))
      expect(ch.controls.includes(t as ControlTarget), t).toBe(true);
  });

  it("fails as given and passes with the solution", () => {
    const lesson = lessonFor(ch);
    const sim = new Simulation(lesson);
    for (const [t, v] of Object.entries(lesson.steps[0].set ?? {}))
      sim.setProp(t as ControlTarget, v);
    const before = attempt(sim, ch, 30_000);
    expect(before.passed, JSON.stringify(before.last.results)).toBe(false);
    for (const [t, v] of expandSet(lesson, ch.solution)) sim.setProp(t, v);
    const after = attempt(sim, ch, 60_000);
    expect(after.passed, JSON.stringify(after.last.results)).toBe(true);
  }, 30_000);
});

it("has a quiz for every module, with valid answers and lesson links", () => {
  expect(quizzes.map((q) => q.moduleId).sort()).toEqual(modules.map((m) => m.id).sort());
  for (const quiz of quizzes)
    for (const q of quiz.questions) {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
      if (q.lessonId) expect(getLesson(q.lessonId), q.lessonId).toBeDefined();
    }
});
