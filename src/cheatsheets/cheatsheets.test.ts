import { expect, it } from "vitest";
import { cheatsheets } from ".";
import { modules } from "../course";

it("has one cheatsheet per module, each with content", () => {
  expect(cheatsheets.map((c) => c.moduleId).sort()).toEqual(modules.map((m) => m.id).sort());
  for (const c of cheatsheets) {
    expect(c.sections.length).toBeGreaterThan(0);
    expect(c.talkingPoints.length).toBeGreaterThan(0);
  }
});
