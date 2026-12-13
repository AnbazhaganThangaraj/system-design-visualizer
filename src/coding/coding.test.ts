import { describe, expect, it } from "vitest";
import { allProblems } from ".";
import { equal, runOnce, runTests, show } from "./runner";
import type { Problem } from "./types";

/** The reference answer for some args: the TS reference, or the shown solution run through its driver. */
const reference = (p: Problem, args: unknown[]) =>
  p.harness
    ? runOnce(p.solution, p.entry, args, p.harness, { react: p.react })
    : Promise.resolve(p.fn!(...(structuredClone(args) as never[])));

const asResult = (v: unknown) => (typeof v === "object" && v !== null ? show(v) : String(v));

describe.each(allProblems.map((p) => [p.id, p] as const))("%s", (_id, p) => {
  it("has either a reference function or a test driver", () => {
    expect(Boolean(p.fn) || Boolean(p.harness)).toBe(true);
  });

  it("reference solution passes every test", async () => {
    for (const t of p.tests)
      expect(
        equal(await reference(p, t.args), t.expected, t.unordered),
        JSON.stringify(t.args),
      ).toBe(true);
  });

  it("the solution code shown passes its tests when run like the learner's code", async () => {
    const run = await runTests(p.solution, p.entry, p.tests, p.harness, { react: p.react });
    expect(run.error).toBeUndefined();
    expect(
      run.results.every((r) => r.pass),
      JSON.stringify(run.results),
    ).toBe(true);
  });

  it("the starter code is wrong (so tests mean something)", async () => {
    if (p.tests.length === 0) return;
    const run = await runTests(p.starter, p.entry, p.tests, p.harness, { react: p.react });
    expect(run.error !== undefined || run.results.some((r) => !r.pass)).toBe(true);
  });

  it("examples match the reference", async () => {
    for (const ex of p.examples) {
      const got = await reference(p, ex.args);
      expect(
        ex.output.startsWith(show(got)) || ex.output.includes(String(got)),
        `${ex.input} → ${show(got)}`,
      ).toBe(true);
    }
  });

  it("every walkthrough points at real lines and ends with the right answer", async () => {
    const lines = p.solution.split("\n").length;
    for (const ex of p.examples) {
      const frames = p.trace(...(structuredClone(ex.args) as never[]));
      expect(frames.length).toBeGreaterThan(1);
      expect(frames.length).toBeLessThan(300);
      for (const f of frames) {
        expect(f.line).toBeGreaterThanOrEqual(1);
        expect(f.line).toBeLessThanOrEqual(lines);
      }
      expect(frames[frames.length - 1].result, ex.input).toBe(
        asResult(await reference(p, ex.args)),
      );
    }
  });

  it("the learner's own solution runs, and its verdict matches the tests", async () => {
    if (!p.yours) return;
    const run = await runTests(p.yours.code, p.entry, p.tests, p.harness, { react: p.react });
    expect(run.error).toBeUndefined();
    const allPass = run.results.every((r) => r.pass);
    expect(allPass).toBe(p.yours.verdict !== "bug");
  });
});

describe("runner", () => {
  it("reports syntax errors, missing functions and thrown errors", async () => {
    expect((await runTests("function f( {", "f", [])).error).toBeTruthy();
    expect((await runTests("const g = 1;", "f", [])).error).toMatch(/Couldn't find/);
    const thrown = await runTests("function f() { throw new Error('boom') }", "f", [
      { args: [], expected: 1 },
    ]);
    expect(thrown.results[0].pass).toBe(false);
    expect(thrown.results[0].error).toMatch(/boom/);
    expect(
      (await runTests("console.log('hi', [1]); function f(){return 1}", "f", [])).logs,
    ).toEqual(["hi [1]"]);
  });

  it("drives code through a harness with a virtual clock", async () => {
    const harness = `function __harness(impl, ms) {
      const seen = [];
      impl(() => seen.push(Date.now()), ms);
      __clock.advance(1000);
      return seen;
    }`;
    const code = "function later(fn, ms) { setTimeout(fn, ms); }";
    const run = await runTests(code, "later", [{ args: [250], expected: [250] }], harness);
    expect(run.results[0].pass).toBe(true);
  });

  it("awaits promises, and times out ones that never settle", async () => {
    const ok = await runTests("async function f(x) { return x * 2 }", "f", [
      { args: [21], expected: 42 },
    ]);
    expect(ok.results[0].pass).toBe(true);
    const hang = await runTests("function f() { return new Promise(() => {}) }", "f", [
      { args: [], expected: 1 },
    ]);
    expect(hang.results[0].error).toMatch(/never settled/);
  });
});
