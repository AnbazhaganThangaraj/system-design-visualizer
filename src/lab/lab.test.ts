import { describe, expect, it } from "vitest";
import { lessons } from "../course";
import { Simulation } from "../engine/Simulation";
import type { EdgeSpec, NodeType } from "../engine/types";
import {
  connectError,
  decodeDesign,
  designFromLesson,
  designToLesson,
  encodeDesign,
  warnings,
  type Design,
} from "./design";
import { PALETTE } from "./palette";
import { TEMPLATES } from "./templates";

const run = (design: Design, ms = 5000) => {
  const sim = new Simulation(designToLesson(design));
  for (let t = 0; t < ms; t += 16) sim.step(16);
  return sim.snapshot();
};

describe("templates", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s runs and has no warnings", (_id, t) => {
    if (t.id !== "blank") expect(warnings(t.design)).toEqual([]);
    const snap = run(t.design, 8000);
    if (t.id !== "blank") expect(snap.metrics.successRate).toBeGreaterThan(0.9);
  });
});

it("share links round-trip", () => {
  const d = TEMPLATES[2].design;
  const back = decodeDesign(encodeDesign(d))!;
  expect(back.title).toBe(d.title);
  expect(back.edges).toEqual(d.edges);
  expect(back.nodes.map((n) => [n.id, n.type, n.label, n.pos])).toEqual(
    d.nodes.map((n) => [n.id, n.type, n.label, n.pos]),
  );
});

it("share links clamp dangerous values and reject junk", () => {
  const evil = { ...TEMPLATES[1].design };
  evil.nodes = evil.nodes.map((n) =>
    n.type === "client" ? { ...n, props: { ...n.props, rps: 1e9 } } : n,
  );
  const back = decodeDesign(encodeDesign(evil))!;
  expect(back.nodes.find((n) => n.type === "client")!.props!.rps).toBe(200);
  expect(decodeDesign("not-base64!!")).toBeNull();
});

it("refuses loops, self links and links into users or out of servers", () => {
  const d = TEMPLATES[2].design; // users → app → cache → db
  expect(connectError(d, "cache1", "app1")).toMatch(/loop/);
  expect(connectError(d, "app1", "app1")).toMatch(/itself/);
  expect(connectError(d, "app1", "client1")).toMatch(/Users/);
  expect(connectError(d, "service1", "app1")).toMatch(/answers requests itself/);
  expect(connectError(d, "client1", "service1")).toBeNull();
});

it("opens every lesson's diagram as a design that runs", () => {
  for (const lesson of lessons) {
    const d = designFromLesson(lesson);
    expect(d.nodes.length, lesson.id).toBeGreaterThan(0);
    expect(() => run(d, 2000), lesson.id).not.toThrow();
  }
});

it("random designs never crash the engine", () => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const types = PALETTE.map((p) => p.type);
  for (let round = 0; round < 60; round++) {
    const nodes = Array.from({ length: 2 + Math.floor(rand() * 8) }, (_, i) => {
      const type: NodeType = i === 0 ? "client" : types[Math.floor(rand() * types.length)];
      const item = PALETTE.find((p) => p.type === type)!;
      return {
        id: `n${i}`,
        type,
        label: `n${i}`,
        pos: [100 + rand() * 600, 60 + rand() * 300] as [number, number],
        props: { ...item.props },
      };
    });
    const design: Design = { title: "fuzz", nodes, edges: [] };
    for (let k = 0; k < nodes.length * 2; k++) {
      const a = nodes[Math.floor(rand() * nodes.length)].id;
      const b = nodes[Math.floor(rand() * nodes.length)].id;
      if (!connectError(design, a, b)) design.edges.push([a, b] as EdgeSpec);
    }
    expect(() => run(design, 3000)).not.toThrow();
  }
});
