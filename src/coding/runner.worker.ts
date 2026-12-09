import { runTests } from "./runner";
import type { TestCase } from "./types";

self.onmessage = (e: MessageEvent<{ code: string; entry: string; tests: TestCase[] }>) => {
  const { code, entry, tests } = e.data;
  self.postMessage(runTests(code, entry, tests));
};
