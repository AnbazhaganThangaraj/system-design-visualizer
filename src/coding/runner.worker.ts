import { runTests } from "./runner";
import type { TestCase } from "./types";

self.onmessage = async (
  e: MessageEvent<{ code: string; entry: string; tests: TestCase[]; harness?: string }>,
) => {
  const { code, entry, tests, harness } = e.data;
  self.postMessage(await runTests(code, entry, tests, harness));
};
