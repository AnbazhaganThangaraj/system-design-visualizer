import { describe, expect, it } from "vitest";
import { getLesson } from ".";
import { search } from "./search";
import { decodeShare, encodeShare } from "./share";
import { Simulation } from "../engine/Simulation";

describe("share links", () => {
  it("round-trips step and control values", () => {
    const lesson = getLesson("timeouts-retries")!;
    const sim = new Simulation(lesson);
    sim.setProp("order.timeoutMs", 1200);
    sim.setProp("order.breaker", true);
    const qs = encodeShare(lesson, 4, (t) => sim.getProp(t));
    const state = decodeShare(lesson, `?${qs}`);
    expect(state.stepIndex).toBe(4);
    const byTarget = Object.fromEntries(state.values.map((v) => [v.targets[0], v.value]));
    expect(byTarget["order.timeoutMs"]).toBe(1200);
    expect(byTarget["order.breaker"]).toBe(true);
  });

  it("ignores junk", () => {
    const lesson = getLesson("caching")!;
    const state = decodeShare(lesson, "?step=99&v=abc~zz");
    expect(state.stepIndex).toBeUndefined();
    expect(state.values).toHaveLength(0);
  });
});

describe("search", () => {
  it("finds lessons by title and steps by content", () => {
    expect(search("cache")[0].title).toBe("Caching");
    expect(search("stampede").some((r) => r.kind === "step")).toBe(true);
    expect(search("raft")[0].ready).toBe(false);
  });
});
