import { describe, expect, it } from "vitest";
import { lessons, modules, totalLessons } from ".";
import { Simulation } from "../engine/Simulation";

it("has 9 modules and 40 lesson slots with unique ids", () => {
  expect(modules).toHaveLength(9);
  expect(totalLessons).toBe(40);
  const ids = modules.flatMap((m) => m.lessons.map((l) => l.id));
  expect(new Set(ids).size).toBe(ids.length);
});

describe.each(lessons.map((l) => [l.id, l] as const))("lesson %s", (_id, lesson) => {
  const ids = new Set(lesson.nodes.map((n) => n.id));
  const objectives = new Set(lesson.objectives.map((o) => o.id));

  it("edges, groups, controls and steps point at real nodes", () => {
    for (const [a, b] of lesson.edges) expect(ids.has(a) && ids.has(b)).toBe(true);
    for (const g of lesson.groups ?? []) for (const n of g.nodes) expect(ids.has(n)).toBe(true);
    const targets = [
      ...lesson.controls.flatMap((c) => [c.target, ...(c.kind !== "select" ? (c.also ?? []) : [])]),
      ...lesson.steps.flatMap((s) => Object.keys(s.set ?? {})),
    ];
    for (const t of targets) expect(ids.has(t.split(".")[0]), t).toBe(true);
    for (const s of lesson.steps) for (const h of s.highlight ?? []) expect(ids.has(h)).toBe(true);
  });

  it("every objective is covered by a step, and every covered id exists", () => {
    const covered = new Set(lesson.steps.flatMap((s) => s.covers ?? []));
    for (const id of covered) expect(objectives.has(id), id).toBe(true);
    for (const id of objectives) expect(covered.has(id), id).toBe(true);
  });

  it("runs every step and computes every metric", () => {
    const sim = new Simulation(lesson);
    for (const step of lesson.steps) {
      for (const [t, v] of Object.entries(step.set ?? {}))
        sim.setProp(t as `${string}.${string}`, v);
      for (let i = 0; i < 300; i++) sim.step(16);
      const ctx = { snap: sim.snapshot(), prop: (t: `${string}.${string}`) => sim.getProp(t) };
      for (const m of lesson.metrics) expect(typeof m.text(ctx)).toBe("string");
    }
  });
});
