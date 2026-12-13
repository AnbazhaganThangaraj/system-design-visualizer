// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { outputQuestions, outputTopics } from "./output";
import { captureReact } from "./reactCapture";
import { show } from "./runner";

/** Run a snippet with a recording console and let its timers and promises finish. */
async function capture(code: string): Promise<string[]> {
  const lines: string[] = [];
  const console = {
    log: (...a: unknown[]) =>
      lines.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" ")),
  };
  new Function("console", code)(console);
  await new Promise((r) => setTimeout(r, 50));
  return lines;
}

describe("predict-the-output questions", () => {
  it("have unique ids and known topics", () => {
    expect(new Set(outputQuestions.map((q) => q.id)).size).toBe(outputQuestions.length);
    for (const q of outputQuestions) expect(outputTopics).toContain(q.topic);
  });

  it.each(outputQuestions.map((q) => [q.id, q] as const))(
    "%s: the stated output is what the code really prints, and exactly one option matches",
    async (_id, q) => {
      const got = q.react ? await captureReact(q.code, q.react.actions) : await capture(q.code);
      expect(got).toEqual(q.output);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options.filter((o) => o === q.output.join("\n"))).toHaveLength(1);
    },
  );
});
