import { basics } from "./problems/basics";
import { binarySearch } from "./problems/binarySearch";
import { stack } from "./problems/stack";
import { hashing } from "./problems/hashing";
import { jsAsync } from "./problems/jsAsync";
import { jsPolyfills } from "./problems/jsPolyfills";
import { reactHooks } from "./problems/reactHooks";
import { slidingWindow } from "./problems/slidingWindow";
import { twoPointers } from "./problems/twoPointers";
import type { Pattern, Problem } from "./types";

export const patterns: Pattern[] = [basics, jsPolyfills, jsAsync, reactHooks, hashing, twoPointers, slidingWindow, stack, binarySearch];

/** Patterns planned for later, shown on the Coding page. */
export const upcoming = [
  "Linked lists",
  "Trees",
  "Heaps & top-K",
  "Graphs",
  "Tries",
  "Backtracking",
  "Dynamic programming",
  "Greedy & intervals",
  "Bit manipulation",
];

export const allProblems: Problem[] = patterns.flatMap((p) => p.problems);
export const getPattern = (id: string | undefined) => patterns.find((p) => p.id === id);
export const getProblem = (id: string | undefined) => allProblems.find((p) => p.id === id);
