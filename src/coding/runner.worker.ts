import { runTests } from "./runner";
import type { TestCase } from "./types";

self.onmessage = async (
  e: MessageEvent<{
    code: string;
    entry: string;
    tests: TestCase[];
    harness?: string;
    react?: boolean;
  }>,
) => {
  const { code, entry, tests, harness, react } = e.data;
  self.postMessage(await runTests(code, entry, tests, harness, { react }));
};
