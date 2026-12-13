import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";
import { lineOf, range } from "./helpers";

/** Indexes outside [lo, hi]: already ruled out. */
const outside = (n: number, lo: number, hi: number) => range(n).filter((k) => k < lo || k > hi);

// ───────────────────────────── Binary Search ─────────────────────────────

const bsSolution = `function search(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`;

function search(nums: number[], target: number): number {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

function traceBs(nums: number[], target: number): Frame[] {
  const L = (x: string) => lineOf(bsSolution, x);
  let lo = 0;
  let hi = nums.length - 1;
  const f: Frame[] = [
    {
      line: L("let hi"),
      note: `The answer, if it exists, is somewhere in [lo, hi]. Each step halves that range by looking at the middle.`,
      arrays: [{ label: "nums", items: nums, pointers: { lo, hi } }],
      vars: { target: String(target) },
    },
  ];
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const arrays = [{ label: "nums", items: nums, pointers: { lo, mid, hi }, done: outside(nums.length, lo, hi) }];
    if (nums[mid] === target) {
      f.push({ line: L("if (nums[mid] === target) return mid"), note: `nums[${mid}] is ${target}. Found it.`, arrays, result: String(mid) });
      return f;
    }
    if (nums[mid] < target) {
      f.push({ line: L("lo = mid + 1"), note: `nums[${mid}] = ${nums[mid]} < ${target}: the target can only be to the right. Throw away the left half, mid included.`, arrays });
      lo = mid + 1;
    } else {
      f.push({ line: L("else hi = mid - 1"), note: `nums[${mid}] = ${nums[mid]} > ${target}: the target can only be to the left.`, arrays });
      hi = mid - 1;
    }
  }
  f.push({
    line: L("return -1"),
    note: `lo (${lo}) passed hi (${hi}): the range is empty, so ${target} isn't there. ${lo} is where it would be inserted.`,
    arrays: [{ label: "nums", items: nums, done: range(nums.length) }],
    result: "-1",
  });
  return f;
}

const binarySearchProblem: Problem = {
  id: "binary-search",
  title: "Binary Search",
  patternId: "binary-search",
  difficulty: "easy",
  leetcode: { number: 704, slug: "binary-search" },
  entry: "search",
  statement: "Given a sorted array of distinct numbers and a target, return the target's index, or -1. It must run in O(log n).",
  examples: [
    { args: [[-1, 0, 3, 5, 9, 12], 9], input: "nums = [-1, 0, 3, 5, 9, 12], target = 9", output: "4" },
    { args: [[-1, 0, 3, 5, 9, 12], 2], input: "nums = [-1, 0, 3, 5, 9, 12], target = 2", output: "-1" },
  ],
  constraints: ["Sorted ascending, distinct", "O(log n)"],
  approach: [
    { title: "Linear scan", text: "O(n), and ignores the fact that the array is sorted." },
    { title: "Halve the range", text: "Compare with the middle. Sorted order tells you which half can't contain the target, so discard it. 1 million elements take at most 20 steps." },
  ],
  complexity: { time: "O(log n)", space: "O(1)" },
  solution: bsSolution,
  fn: search as Problem["fn"],
  trace: traceBs as Problem["trace"],
  tests: [
    { args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
    { args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
    { args: [[5], 5], expected: 0 },
    { args: [[1, 3], 3], expected: 1 },
    { args: [[1, 3], 0], expected: -1 },
    { args: [[2, 4, 6, 8, 10, 12, 14], 2], expected: 0 },
  ],
  starter: "function search(nums, target) {\n  \n}\n",
  mistakes: [
    "while (lo < hi) with hi = length - 1: the last remaining element is never checked (test 3).",
    "lo = mid instead of mid + 1: an infinite loop when lo and hi are next to each other.",
    "(lo + hi) / 2 without flooring gives a fractional index in JavaScript.",
  ],
  followUps: [
    "In Java or C++, (lo + hi) can overflow: use lo + (hi - lo) / 2.",
    "Return the insertion position instead of -1 (LeetCode 35): return lo.",
    "Where it's real: git bisect, finding a version that broke a build, database B-tree lookups.",
  ],
  sayIt:
    "I keep lo and hi around the part that could still contain the target. Each step compares the middle element: equal, I'm done; smaller, the target must be to the right so lo = mid + 1; bigger, hi = mid - 1. When lo passes hi the range is empty. O(log n) time, O(1) space.",
};

// ───────────────────────────── First and Last Position ─────────────────────────────

const rangeSolution = `function searchRange(nums, target) {
  const first = lowerBound(nums, target);
  if (first === nums.length || nums[first] !== target) return [-1, -1];
  const last = lowerBound(nums, target + 1) - 1;
  return [first, last];
}

// First index whose value is >= x (nums.length if none).
function lowerBound(nums, x) {
  let lo = 0;
  let hi = nums.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}`;

function lowerBound(nums: number[], x: number): number {
  let lo = 0;
  let hi = nums.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function searchRange(nums: number[], target: number): number[] {
  const first = lowerBound(nums, target);
  if (first === nums.length || nums[first] !== target) return [-1, -1];
  return [first, lowerBound(nums, target + 1) - 1];
}

function traceRange(nums: number[], target: number): Frame[] {
  const L = (x: string) => lineOf(rangeSolution, x);
  const f: Frame[] = [];
  const lb = (x: number, label: string) => {
    let lo = 0;
    let hi = nums.length;
    f.push({
      line: L("let hi = nums.length"),
      note: `${label}: find the first index with a value >= ${x}. hi starts at length, because the answer may be "past the end".`,
      arrays: [{ label: "nums", items: nums, pointers: { lo } }],
      vars: { x: String(x), hi: String(hi) },
    });
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      const arrays = [{ label: "nums", items: nums, pointers: { lo, mid }, done: range(nums.length).filter((k) => k < lo || k >= hi) }];
      if (nums[mid] < x) {
        f.push({ line: L("if (nums[mid] < x) lo = mid + 1"), note: `nums[${mid}] = ${nums[mid]} < ${x}: the answer is after mid.`, arrays, vars: { hi: String(hi) } });
        lo = mid + 1;
      } else {
        f.push({ line: L("else hi = mid"), note: `nums[${mid}] = ${nums[mid]} >= ${x}: mid might be the answer, so keep it: hi = mid (not mid - 1).`, arrays, vars: { hi: String(mid) } });
        hi = mid;
      }
    }
    f.push({ line: L("return lo"), note: `lo meets hi at ${lo}.`, arrays: [{ label: "nums", items: nums, pointers: { lo } }] });
    return lo;
  };
  const first = lb(target, "Left edge");
  if (first === nums.length || nums[first] !== target) {
    f.push({
      line: L("return [-1, -1]"),
      note: first === nums.length ? `Every value is smaller than ${target}: it's not there.` : `nums[${first}] is ${nums[first]}, not ${target}: it's not there.`,
      result: show([-1, -1]),
    });
    return f;
  }
  const end = lb(target + 1, "Right edge");
  f.push({
    line: L("const last = lowerBound(nums, target + 1) - 1"),
    note: `The first value >= ${target + 1} is at ${end}, so the last ${target} is just before it, at ${end - 1}. Two O(log n) searches, even if the target appears a million times.`,
    arrays: [{ label: "nums", items: nums, marked: range(end).filter((k) => k >= first) }],
    result: show([first, end - 1]),
  });
  return f;
}

const rangeProblem: Problem = {
  id: "first-last-position",
  title: "Find First and Last Position",
  patternId: "binary-search",
  difficulty: "medium",
  leetcode: { number: 34, slug: "find-first-and-last-position-of-element-in-sorted-array" },
  entry: "searchRange",
  statement:
    "Given a sorted array (with duplicates) and a target, return [first index, last index] of the target, or [-1, -1]. O(log n).",
  examples: [
    { args: [[5, 7, 7, 8, 8, 10], 8], input: "nums = [5, 7, 7, 8, 8, 10], target = 8", output: "[3, 4]" },
    { args: [[5, 7, 7, 8, 8, 10], 6], input: "nums = [5, 7, 7, 8, 8, 10], target = 6", output: "[-1, -1]" },
  ],
  constraints: ["Sorted ascending", "Integers", "O(log n)"],
  approach: [
    { title: "Find one, then walk", text: "Binary search for any match and expand left and right: O(n) when the whole array is the target." },
    { title: "Lower bound, twice", text: "lowerBound(x) = first index with value >= x. The first target is lowerBound(target); the last is lowerBound(target + 1) - 1. A half-open range [lo, hi) with hi = mid keeps the candidate." },
  ],
  complexity: { time: "O(log n)", space: "O(1)" },
  solution: rangeSolution,
  fn: searchRange as Problem["fn"],
  trace: traceRange as Problem["trace"],
  tests: [
    { args: [[5, 7, 7, 8, 8, 10], 8], expected: [3, 4] },
    { args: [[5, 7, 7, 8, 8, 10], 6], expected: [-1, -1] },
    { args: [[], 0], expected: [-1, -1] },
    { args: [[2, 2, 2, 2], 2], expected: [0, 3] },
    { args: [[1, 2, 3], 4], expected: [-1, -1] },
    { args: [[1], 1], expected: [0, 0] },
  ],
  starter: "function searchRange(nums, target) {\n  \n}\n",
  mistakes: [
    "Stopping at the first match you find: it might be in the middle of the run.",
    "Mixing styles: hi = length goes with while (lo < hi) and hi = mid; hi = length - 1 goes with <= and mid - 1.",
    "Forgetting first === nums.length before reading nums[first].",
  ],
  followUps: [
    "Count occurrences of a value in O(log n): last - first + 1.",
    "Upper bound (first value > x) is the same with <= in the comparison.",
    "For non-integers, use upper bound instead of target + 1.",
  ],
  sayIt:
    "I write one helper, lower bound: the first index whose value is at least x, using a half-open range where hi = mid keeps the candidate. The first position is lowerBound(target), and if that isn't the target it's absent. The last is lowerBound(target + 1) minus one. Two binary searches, O(log n).",
};

// ───────────────────────────── Search in Rotated Sorted Array ─────────────────────────────

const rotSolution = `function searchRotated(nums, target) {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[lo] <= nums[mid]) {
      // left half [lo..mid] is sorted
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      // right half [mid..hi] is sorted
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}`;

function searchRotated(nums: number[], target: number): number {
  let lo = 0;
  let hi = nums.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (nums[mid] === target) return mid;
    if (nums[lo] <= nums[mid]) {
      if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
      else lo = mid + 1;
    } else {
      if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  return -1;
}

function traceRot(nums: number[], target: number): Frame[] {
  const L = (x: string) => lineOf(rotSolution, x);
  let lo = 0;
  let hi = nums.length - 1;
  const f: Frame[] = [
    {
      line: L("let hi"),
      note: "The array is sorted but rotated. Key fact: whichever way you split it at mid, at least one half is properly sorted, and you can check whether the target is inside that half.",
      arrays: [{ label: "nums", items: nums, pointers: { lo, hi } }],
      vars: { target: String(target) },
    },
  ];
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const base = { label: "nums", items: nums, pointers: { lo, mid, hi }, done: outside(nums.length, lo, hi) };
    if (nums[mid] === target) {
      f.push({ line: L("if (nums[mid] === target) return mid"), note: `nums[${mid}] is ${target}. Found it.`, arrays: [base], result: String(mid) });
      return f;
    }
    if (nums[lo] <= nums[mid]) {
      const inLeft = nums[lo] <= target && target < nums[mid];
      f.push({
        line: inLeft ? L("&& target < nums[mid]) hi = mid - 1") : L("else lo = mid + 1"),
        note: `nums[lo] = ${nums[lo]} ≤ nums[mid] = ${nums[mid]}, so the left half is sorted: [${nums[lo]} … ${nums[mid]}]. ${target} ${inLeft ? "is" : "isn't"} in that range, so search ${inLeft ? "left" : "right"}.`,
        arrays: [{ ...base, marked: range(mid + 1).filter((k) => k >= lo) }],
      });
      if (inLeft) hi = mid - 1;
      else lo = mid + 1;
    } else {
      const inRight = nums[mid] < target && target <= nums[hi];
      f.push({
        line: inRight ? L("&& target <= nums[hi]) lo = mid + 1") : lineOf(rotSolution, "else hi = mid - 1", L("right half")),
        note: `nums[mid] = ${nums[mid]} < nums[lo] = ${nums[lo]}, so the rotation point is in the left half and the right half is sorted: [${nums[mid]} … ${nums[hi]}]. ${target} ${inRight ? "is" : "isn't"} in it, so search ${inRight ? "right" : "left"}.`,
        arrays: [{ ...base, marked: range(hi + 1).filter((k) => k >= mid) }],
      });
      if (inRight) lo = mid + 1;
      else hi = mid - 1;
    }
  }
  f.push({ line: L("return -1"), note: "The range is empty: not found.", arrays: [{ label: "nums", items: nums, done: range(nums.length) }], result: "-1" });
  return f;
}

const rotatedProblem: Problem = {
  id: "search-rotated",
  title: "Search in Rotated Sorted Array",
  patternId: "binary-search",
  difficulty: "medium",
  leetcode: { number: 33, slug: "search-in-rotated-sorted-array" },
  entry: "searchRotated",
  statement:
    "A sorted array of distinct numbers was rotated at an unknown point (e.g. [0,1,2,4,5,6,7] became [4,5,6,7,0,1,2]). Return the index of target, or -1, in O(log n).",
  examples: [
    { args: [[4, 5, 6, 7, 0, 1, 2], 0], input: "nums = [4, 5, 6, 7, 0, 1, 2], target = 0", output: "4" },
    { args: [[4, 5, 6, 7, 0, 1, 2], 3], input: "nums = [4, 5, 6, 7, 0, 1, 2], target = 3", output: "-1" },
  ],
  constraints: ["Distinct values", "O(log n)"],
  approach: [
    { title: "Find the rotation, then search", text: "Binary-search for the smallest element (the pivot), then do a normal binary search in the correct half. Two passes, still O(log n)." },
    { title: "One pass: one half is always sorted", text: "Compare nums[lo] with nums[mid] to see which half is sorted. If the target lies within that sorted half's range, go there; otherwise go to the other half." },
  ],
  complexity: { time: "O(log n)", space: "O(1)" },
  solution: rotSolution,
  fn: searchRotated as Problem["fn"],
  trace: traceRot as Problem["trace"],
  tests: [
    { args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4 },
    { args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1 },
    { args: [[1], 0], expected: -1 },
    { args: [[3, 1], 1], expected: 1 },
    { args: [[5, 1, 3], 5], expected: 0 },
    { args: [[6, 7, 1, 2, 3, 4, 5], 6], expected: 0 },
    { args: [[1, 2, 3, 4, 5], 4], expected: 3 },
  ],
  starter: "function searchRotated(nums, target) {\n  \n}\n",
  mistakes: [
    "nums[lo] < nums[mid] instead of <=: when lo === mid (two elements left) the left 'half' is one element and is sorted (test 4).",
    "Checking only one end of the sorted half: the target must be between both ends.",
    "Searching linearly with indexOf: correct, but O(n).",
  ],
  followUps: [
    "Find Minimum in Rotated Sorted Array (LeetCode 153): compare nums[mid] with nums[hi].",
    "With duplicates (LeetCode 81): when nums[lo] === nums[mid] === nums[hi] you can't tell, so shrink both ends; worst case O(n).",
  ],
  sayIt:
    "Splitting a rotated sorted array at mid always leaves at least one sorted half, and nums[lo] <= nums[mid] tells me which. If the target lies within that sorted half's range I search there; otherwise it must be in the other half. Each step still halves the range, so it's O(log n).",
};

// ───────────────────────────── Koko Eating Bananas ─────────────────────────────

const kokoSolution = `function minEatingSpeed(piles, h) {
  let lo = 1;
  let hi = Math.max(...piles);
  while (lo < hi) {
    const speed = Math.floor((lo + hi) / 2);
    if (hoursNeeded(piles, speed) <= h) hi = speed;
    else lo = speed + 1;
  }
  return lo;
}

function hoursNeeded(piles, speed) {
  let hours = 0;
  for (const p of piles) hours += Math.ceil(p / speed);
  return hours;
}`;

const hoursNeeded = (piles: number[], speed: number) => piles.reduce((s, p) => s + Math.ceil(p / speed), 0);

function minEatingSpeed(piles: number[], h: number): number {
  let lo = 1;
  let hi = Math.max(...piles);
  while (lo < hi) {
    const speed = Math.floor((lo + hi) / 2);
    if (hoursNeeded(piles, speed) <= h) hi = speed;
    else lo = speed + 1;
  }
  return lo;
}

function traceKoko(piles: number[], h: number): Frame[] {
  const L = (x: string) => lineOf(kokoSolution, x);
  let lo = 1;
  let hi = Math.max(...piles);
  const f: Frame[] = [
    {
      line: L("let hi = Math.max(...piles)"),
      note: `We're not searching the array; we're searching the answer. Speeds run from 1 to ${hi} (the biggest pile: faster never helps, since she eats one pile per hour at most). If a speed works, every faster speed works too, so the answers are sorted: ✗✗✗…✓✓✓. Find the first ✓.`,
      arrays: [{ label: "piles", items: piles }],
      vars: { lo: String(lo), hi: String(hi), h: String(h) },
    },
  ];
  while (lo < hi) {
    const speed = Math.floor((lo + hi) / 2);
    const hours = hoursNeeded(piles, speed);
    const ok = hours <= h;
    f.push({
      line: ok ? L("<= h) hi = speed") : L("else lo = speed + 1"),
      note: `Speed ${speed}: ${piles.map((p) => `⌈${p}/${speed}⌉`).join(" + ")} = ${hours} hours. ${ok ? `≤ ${h}, it works: maybe something slower works too, so hi = ${speed}.` : `> ${h}, too slow: lo = ${speed + 1}.`}`,
      arrays: [{ label: "piles", items: piles, marked: range(piles.length) }],
      vars: { lo: String(lo), speed: String(speed), hi: String(hi), hours: String(hours) },
    });
    if (ok) hi = speed;
    else lo = speed + 1;
  }
  f.push({
    line: L("return lo"),
    note: `lo and hi meet at ${lo}: the slowest speed that finishes within ${h} hours (${hoursNeeded(piles, lo)} hours).`,
    vars: { answer: String(lo) },
    result: String(lo),
  });
  return f;
}

const kokoProblem: Problem = {
  id: "koko-bananas",
  title: "Koko Eating Bananas",
  patternId: "binary-search",
  difficulty: "medium",
  leetcode: { number: 875, slug: "koko-eating-bananas" },
  entry: "minEatingSpeed",
  statement:
    "Koko has piles of bananas and h hours. Each hour she picks a pile and eats up to k bananas from it (if the pile has fewer, she finishes it and waits). Return the minimum integer speed k that lets her eat everything within h hours.",
  examples: [
    { args: [[3, 6, 7, 11], 8], input: "piles = [3, 6, 7, 11], h = 8", output: "4" },
    { args: [[30, 11, 23, 4, 20], 5], input: "piles = [30, 11, 23, 4, 20], h = 5", output: "30" },
  ],
  constraints: ["piles.length ≤ h ≤ 10⁹", "1 ≤ piles[i] ≤ 10⁹"],
  approach: [
    { title: "Try every speed", text: "Check speeds 1, 2, 3… until one works: up to max(piles) checks of O(n) each. Too slow for piles of 10⁹." },
    { title: "Binary search on the answer", text: "'Speed k works' is monotonic: if k works, k + 1 does too. So binary-search the speed range [1, max] for the first speed that works, checking each candidate in O(n)." },
  ],
  complexity: { time: "O(n log max)", space: "O(1)" },
  solution: kokoSolution,
  fn: minEatingSpeed as Problem["fn"],
  trace: traceKoko as Problem["trace"],
  tests: [
    { args: [[3, 6, 7, 11], 8], expected: 4 },
    { args: [[30, 11, 23, 4, 20], 5], expected: 30 },
    { args: [[30, 11, 23, 4, 20], 6], expected: 23 },
    { args: [[1, 1, 1, 1], 4], expected: 1 },
    { args: [[1000000000], 2], expected: 500000000 },
  ],
  starter: "function minEatingSpeed(piles, h) {\n  \n}\n",
  mistakes: [
    "Starting lo at 0: speed 0 divides by zero.",
    "Math.floor instead of Math.ceil for hours: a pile of 7 at speed 4 takes 2 hours, not 1.",
    "Linear search over speeds: times out on piles of 10⁹ (test 5 needs about 30 checks, not 500 million).",
  ],
  followUps: [
    "Same template: Capacity to Ship Packages Within D Days (1011), Split Array Largest Sum (410), Minimum Days to Make Bouquets (1482).",
    "Recognise it: 'minimum X such that condition holds', where a bigger X always helps.",
  ],
  sayIt:
    "Whether a speed works is monotonic: if Koko can finish at speed k, she can at any faster speed. So I binary-search the speed between 1 and the largest pile, checking each candidate by summing ceil(pile / speed). If it fits in h I try slower (hi = speed), otherwise faster (lo = speed + 1). O(n log max).",
};

export const binarySearch: Pattern = {
  id: "binary-search",
  title: "Binary search",
  summary:
    "Halve the search space every step: O(log n). Works on sorted arrays, on arrays that are sorted in pieces (rotated), and on the answer itself whenever 'does X work?' flips from no to yes exactly once.",
  signals: [
    "The input is sorted (or sorted in parts) and O(log n) is expected",
    "Find the first or last position satisfying a condition",
    "\"Minimum speed / capacity / days such that…\": binary search on the answer",
    "The constraint is huge (10⁹) and a linear scan over values would time out",
  ],
  template: `// First index where ok(i) is true (ok is false…false, true…true)
let lo = 0, hi = n;            // answer in [lo, hi]; hi = n means "none"
while (lo < hi) {
  const mid = Math.floor((lo + hi) / 2);
  if (ok(mid)) hi = mid;        // mid could be the answer: keep it
  else lo = mid + 1;            // mid is not: discard it
}
return lo;`,
  gotchas: [
    "Pick one style and keep it: [lo, hi] with <= and mid ± 1, or [lo, hi) with < and hi = mid.",
    "lo = mid (without + 1) loops forever when hi = lo + 1.",
    "Floor the midpoint in JavaScript: (lo + hi) / 2 can be fractional.",
    "Binary search on the answer needs a monotonic check: once true, always true.",
  ],
  problems: [binarySearchProblem, rangeProblem, rotatedProblem, kokoProblem],
};
