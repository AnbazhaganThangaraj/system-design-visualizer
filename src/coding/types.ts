/** One cell row in the walkthrough, e.g. the characters of a string. */
export interface ArrayView {
  label: string;
  items: (string | number)[];
  /** Named pointers, e.g. { i: 3 }. */
  pointers?: Record<string, number>;
  /** Indices already processed (drawn dimmer). */
  done?: number[];
  /** Indices to emphasise (e.g. the answer). */
  marked?: number[];
}

/** The hash map or set being built. */
export interface StoreView {
  kind: "map" | "set";
  label: string;
  entries: [string, string][];
  /** Key touched in this step. */
  highlight?: string;
}

/** One step of the animated walkthrough. */
export interface Frame {
  /** 1-based line in the problem's `solution` code. */
  line: number;
  note: string;
  arrays?: ArrayView[];
  store?: StoreView;
  vars?: Record<string, string>;
  result?: string;
}

export interface TestCase {
  args: unknown[];
  expected: unknown;
  /** Compare arrays ignoring order. */
  unordered?: boolean;
}

export interface Example {
  args: unknown[];
  /** How to show the call, e.g. `s = "anagram", t = "nagaram"`. */
  input: string;
  output: string;
  explain?: string;
}

export interface Problem {
  id: string;
  title: string;
  patternId: string;
  difficulty: "easy" | "medium" | "hard";
  /** Absent for classic interview programs that aren't on LeetCode. */
  leetcode?: { number: number; slug: string };
  /** Name of the function to implement. */
  entry: string;
  statement: string;
  examples: Example[];
  constraints: string[];
  /** From brute force to the optimal idea. */
  approach: { title: string; text: string }[];
  complexity: { time: string; space: string };
  /** Reference solution shown in the walkthrough; frames point at its lines. */
  solution: string;
  /**
   * Reference implementation, used for tests and to check the walkthrough. Problems with a
   * `harness` leave it out: their shown solution is run through the harness instead.
   */
  fn?: (...args: never[]) => unknown;
  /**
   * Test driver (JavaScript source) defining `function __harness(impl, ...args)`, which uses the
   * learner's implementation like an interviewer would and returns a plain value to compare.
   * Gets a virtual clock: setTimeout & co. are fake, and __clock.advance(ms) moves time.
   */
  harness?: string;
  /**
   * Custom-hook problem: React's hooks, renderHook, act, wait(ms) and a fake localStorage are
   * in scope (a small hooks runtime in the app; tests also check it against real React).
   */
  react?: boolean;
  trace: (...args: never[]) => Frame[];
  tests: TestCase[];
  starter: string;
  /** The learner's own submitted solution, with review notes. */
  yours?: { code: string; verdict: "correct" | "works" | "bug"; review: string[] };
  mistakes: string[];
  followUps: string[];
  /** How to explain it out loud in an interview. */
  sayIt: string;
}

export interface Pattern {
  id: string;
  title: string;
  summary: string;
  /** Clues in a problem that suggest this pattern. */
  signals: string[];
  template: string;
  gotchas: string[];
  problems: Problem[];
  /** Problems that belong here too but live in another pattern. */
  related?: { patternId: string; problemId: string; title: string }[];
}
