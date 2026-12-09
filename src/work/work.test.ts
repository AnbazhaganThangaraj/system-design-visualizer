import { describe, expect, it } from "vitest";
import { lessons } from "../course";
import { Simulation } from "../engine/Simulation";
import type { ControlTarget } from "../engine/types";
import { workContent } from ".";

// Runs only where the private content exists (your machine). In CI and on Vercel it's absent.
describe.skipIf(!workContent)("private work content", () => {
  // describe.skipIf still collects the body, so never dereference null here.
  const work = workContent ?? { lessons: [], docs: [] };

  it("has unique ids that don't clash with the course", () => {
    const ids = [...work.lessons.map((l) => l.id), ...work.docs.map((d) => d.id)];
    expect(new Set(ids).size).toBe(ids.length);
    const course = new Set(lessons.map((l) => l.id));
    for (const id of ids) expect(course.has(id), id).toBe(false);
  });

  it.each(work.lessons.map((l) => [l.id, l] as const))(
    "%s: controls and highlights point at real nodes, every step runs",
    (_id, lesson) => {
      const nodes = new Set(lesson.nodes.map((n) => n.id));
      for (const c of lesson.controls) {
        expect(nodes.has(c.target.split(".")[0]), c.target).toBe(true);
        if ("also" in c)
          for (const a of c.also ?? []) expect(nodes.has(a.split(".")[0]), a).toBe(true);
      }
      for (const [a, b] of lesson.edges)
        expect(nodes.has(a) && nodes.has(b), `${a}-${b}`).toBe(true);
      const sim = new Simulation(lesson);
      for (const step of lesson.steps) {
        for (const h of step.highlight ?? []) expect(nodes.has(h), h).toBe(true);
        for (const [t, v] of Object.entries(step.set ?? {})) {
          expect(nodes.has(t.split(".")[0]), t).toBe(true);
          sim.setProp(t as ControlTarget, v);
        }
        for (let i = 0; i < 200; i++) sim.step(16);
      }
      expect(sim.snapshot().time).toBeGreaterThan(0);
    },
  );

  it("diagram scenarios follow real nodes", () => {
    for (const doc of work.docs)
      for (const b of doc.blocks) {
        if (b.kind !== "diagram") continue;
        const ids = b.zones.flatMap((z) => z.nodes.map((n) => n.id));
        expect(new Set(ids).size, doc.id).toBe(ids.length);
        for (const s of b.scenarios ?? [])
          for (const id of s.path) expect(ids.includes(id), `${doc.id}/${s.id}/${id}`).toBe(true);
      }
  });
});
