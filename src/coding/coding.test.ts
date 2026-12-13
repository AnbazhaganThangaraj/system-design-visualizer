import { describe, expect, it } from "vitest";
import { allProblems } from ".";
import { equal, runTests, show } from "./runner";

describe.each(allProblems.map((p) => [p.id, p] as const))("%s", (_id, p) => {
  it("reference solution passes every test", () => {
    for (const t of p.tests)
      expect(
        equal(p.fn(...(structuredClone(t.args) as never[])), t.expected, t.unordered),
        JSON.stringify(t.args),
      ).toBe(true);
  });

  it("the solution code shown passes its tests when run like the learner's code", () => {
    const run = runTests(p.solution, p.entry, p.tests);
    expect(run.error).toBeUndefined();
    expect(run.results.every((r) => r.pass)).toBe(true);
  });

  it("examples match the reference", () => {
    for (const ex of p.examples) {
      const got = p.fn(...(structuredClone(ex.args) as never[]));
      expect(
        ex.output.startsWith(show(got)) || ex.output.includes(String(got)),
        `${ex.input} → ${show(got)}`,
      ).toBe(true);
    }
  });

  it("every walkthrough points at real lines and ends with the right answer", () => {
    const lines = p.solution.split("\n").length;
    for (const ex of p.examples) {
      const frames = p.trace(...(structuredClone(ex.args) as never[]));
      expect(frames.length).toBeGreaterThan(1);
      expect(frames.length).toBeLessThan(300);
      for (const f of frames) {
        expect(f.line).toBeGreaterThanOrEqual(1);
        expect(f.line).toBeLessThanOrEqual(lines);
      }
      const last = frames[frames.length - 1].result;
      const expected = p.fn(...(structuredClone(ex.args) as never[]));
      expect(last, ex.input).toBe(
        typeof expected === "object" && expected !== null ? show(expected) : String(expected),
      );
    }
  });

  it("the learner's own solution runs, and its verdict matches the tests", () => {
    if (!p.yours) return;
    const run = runTests(p.yours.code, p.entry, p.tests);
    expect(run.error).toBeUndefined();
    const allPass = run.results.every((r) => r.pass);
    expect(allPass).toBe(p.yours.verdict !== "bug");
  });
});

it("runner reports syntax errors, missing functions and thrown errors", () => {
  expect(runTests("function f( {", "f", []).error).toBeTruthy();
  expect(runTests("const g = 1;", "f", []).error).toMatch(/Couldn't find/);
  const thrown = runTests("function f() { throw new Error('boom') }", "f", [
    { args: [], expected: 1 },
  ]);
  expect(thrown.results[0].pass).toBe(false);
  expect(thrown.results[0].error).toMatch(/boom/);
  expect(runTests("console.log('hi', [1]); function f(){return 1}", "f", []).logs).toEqual([
    "hi [1]",
  ]);
});
