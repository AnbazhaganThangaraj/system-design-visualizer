import { show } from "../runner";
import type { ArrayView, Frame, Pattern, Problem } from "../types";
import { lineOf, q, range } from "./helpers";

const inf = (n: number) => (n === -Infinity ? "-∞" : n === Infinity ? "∞" : String(n));

// ───────────────────────────── 1. Find duplicates ─────────────────────────────

const dupsSolution = `function findDuplicates(nums) {
  const seen = new Set();
  const dups = new Set();
  for (const n of nums) {
    if (seen.has(n)) dups.add(n);
    else seen.add(n);
  }
  return [...dups];
}`;

function findDuplicates(nums: number[]): number[] {
  const seen = new Set<number>();
  const dups = new Set<number>();
  for (const n of nums) {
    if (seen.has(n)) dups.add(n);
    else seen.add(n);
  }
  return [...dups];
}

function traceDups(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(dupsSolution, s);
  const f: Frame[] = [];
  const seen = new Set<number>();
  const dups = new Set<number>();
  const store = (h?: number) => ({
    kind: "set" as const,
    label: "seen",
    entries: [...seen].map((k) => [String(k), ""] as [string, string]),
    highlight: h === undefined ? undefined : String(h),
  });
  const vars = () => ({ dups: show([...dups]) });
  f.push({
    line: L("const dups"),
    note: "Two sets: everything seen so far, and the values already known to repeat.",
    arrays: [{ label: "nums", items: nums }],
    store: store(),
    vars: vars(),
  });
  nums.forEach((n, i) => {
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    if (seen.has(n)) {
      dups.add(n);
      f.push({
        line: L("if (seen.has(n))"),
        note: `${n} was seen before: it's a duplicate. Adding it to a set means it's reported once, however often it repeats.`,
        arrays: [{ ...arrays[0], marked: [i] }],
        store: store(n),
        vars: vars(),
      });
    } else {
      seen.add(n);
      f.push({
        line: L("else seen.add(n)"),
        note: `${n} is new: remember it.`,
        arrays,
        store: store(n),
        vars: vars(),
      });
    }
  });
  f.push({
    line: L("return [...dups]"),
    note: "Spread the set into an array.",
    arrays: [{ label: "nums", items: nums, done: range(nums.length) }],
    store: store(),
    vars: vars(),
    result: show([...dups]),
  });
  return f;
}

const findDuplicatesProblem: Problem = {
  id: "find-duplicates",
  title: "Find duplicate elements",
  patternId: "basics",
  difficulty: "easy",
  entry: "findDuplicates",
  statement:
    "Return every value that appears more than once in the array, each reported once, in the order its first repeat is found.",
  examples: [
    {
      args: [[1, 2, 3, 2, 4, 1]],
      input: "nums = [1,2,3,2,4,1]",
      output: "[2, 1]",
      explain: "2 repeats first, then 1",
    },
    {
      args: [[5, 5, 5]],
      input: "nums = [5,5,5]",
      output: "[5]",
      explain: "Reported once, not twice",
    },
  ],
  constraints: ["0 ≤ nums.length ≤ 10⁵"],
  approach: [
    {
      title: "Compare every pair",
      text: "Two nested loops find repeats in O(n²), and report a value several times unless you add more checks.",
    },
    {
      title: "Sort, then compare neighbours",
      text: "After sorting, equal values sit side by side: O(n log n). But it changes the order and the original array.",
    },
    {
      title: "Two sets, one pass",
      text: 'A Set of values seen so far answers "have I seen this?" in O(1). A second Set collects the duplicates, so each is reported once.',
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: dupsSolution,
  fn: findDuplicates as Problem["fn"],
  trace: traceDups as Problem["trace"],
  tests: [
    { args: [[1, 2, 3, 2, 4, 1]], expected: [2, 1] },
    { args: [[5, 5, 5]], expected: [5] },
    { args: [[1, 2, 3]], expected: [] },
    { args: [[]], expected: [] },
    { args: [[3, 1, 3, 1, 3]], expected: [3, 1] },
  ],
  starter: "function findDuplicates(nums) {\n  \n}\n",
  mistakes: [
    "Pushing to a result array every time a repeat is seen, so [5,5,5] gives [5, 5].",
    "nums.indexOf(n) !== i inside a loop: correct, but O(n²).",
    'Using an object as the seen-store: keys become strings, so 1 and "1" collide.',
  ],
  followUps: [
    "Count how many times each value repeats: use a Map of counts instead.",
    "Values are 1..n and you may not use extra space? Mark visited values by negating nums[|x| − 1] (LeetCode 442).",
  ],
  sayIt:
    "I'll walk the array once with a Set of seen values. If a value is already in it, it's a duplicate, so I add it to a second Set so each duplicate is reported once. O(n) time and space.",
};

// ───────────────────────────── 2. Remove duplicates ─────────────────────────────

const removeSolution = `function removeDuplicates(arr) {
  const seen = new Set();
  const result = [];
  for (const x of arr) {
    if (!seen.has(x)) {
      seen.add(x);
      result.push(x);
    }
  }
  return result;
}`;

function removeDuplicates(arr: (string | number)[]): (string | number)[] {
  const seen = new Set<string | number>();
  const result: (string | number)[] = [];
  for (const x of arr) {
    if (!seen.has(x)) {
      seen.add(x);
      result.push(x);
    }
  }
  return result;
}

function traceRemove(arr: (string | number)[]): Frame[] {
  const L = (s: string) => lineOf(removeSolution, s);
  const f: Frame[] = [];
  const seen = new Set<string | number>();
  const result: (string | number)[] = [];
  const views = (i?: number): ArrayView[] => [
    {
      label: "arr",
      items: arr,
      pointers: i === undefined ? undefined : { i },
      done: range(i ?? arr.length),
    },
    { label: "result", items: [...result] },
  ];
  f.push({
    line: L("const result"),
    note: "Keep a Set of values already kept, and build a new array.",
    arrays: views(0),
  });
  arr.forEach((x, i) => {
    const label = typeof x === "string" ? q(x) : String(x);
    if (!seen.has(x)) {
      seen.add(x);
      result.push(x);
      f.push({ line: L("result.push(x)"), note: `${label} is new: keep it.`, arrays: views(i) });
    } else {
      f.push({
        line: L("if (!seen.has(x))"),
        note: `${label} was already kept: skip it.`,
        arrays: views(i),
      });
    }
  });
  f.push({
    line: L("return result"),
    note: "First occurrences, in their original order.",
    arrays: views(),
    result: show(result),
  });
  return f;
}

const removeDuplicatesProblem: Problem = {
  id: "remove-duplicates",
  title: "Remove duplicates from an array",
  patternId: "basics",
  difficulty: "easy",
  entry: "removeDuplicates",
  statement:
    "Return a new array with duplicates removed, keeping the first occurrence of each value in its original order.",
  examples: [
    { args: [[1, 2, 2, 3, 1]], input: "arr = [1,2,2,3,1]", output: "[1, 2, 3]" },
    { args: [["a", "b", "a", "c"]], input: 'arr = ["a","b","a","c"]', output: '["a", "b", "c"]' },
  ],
  constraints: ["Values are numbers or strings"],
  approach: [
    {
      title: "indexOf / filter",
      text: "arr.filter((x, i) => arr.indexOf(x) === i) is short but O(n²): indexOf scans from the start each time.",
    },
    {
      title: "Set lookup",
      text: "Track kept values in a Set: one pass, O(1) checks, order preserved.",
    },
    {
      title: "One-liner",
      text: "[...new Set(arr)] does exactly this, because a Set keeps insertion order. Say it, then show the loop if they ask you not to use it.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: removeSolution,
  fn: removeDuplicates as Problem["fn"],
  trace: traceRemove as Problem["trace"],
  tests: [
    { args: [[1, 2, 2, 3, 1]], expected: [1, 2, 3] },
    { args: [["a", "b", "a", "c"]], expected: ["a", "b", "c"] },
    { args: [[]], expected: [] },
    { args: [[7, 7, 7]], expected: [7] },
    { args: [[1, "1", 1]], expected: [1, "1"] },
  ],
  starter: "function removeDuplicates(arr) {\n  \n}\n",
  mistakes: [
    'Using an object as the lookup: 1 and "1" become the same key.',
    "Splicing elements out of the array while looping over it, which skips the next element.",
    "Sorting first: it removes duplicates but loses the original order.",
  ],
  followUps: [
    "Array is sorted and must be changed in place with O(1) space? Use two pointers (Remove Duplicates from Sorted Array, in the Two pointers set).",
    "Remove duplicate objects by a key (same id)? Keep a Set of ids.",
  ],
  sayIt:
    "In an interview I'd mention [...new Set(arr)] first. Done by hand: one pass with a Set of values already kept, pushing each value the first time I see it. O(n) time and space, and it keeps the original order.",
};

// ───────────────────────────── 3. Second largest ─────────────────────────────

const secondSolution = `function secondLargest(nums) {
  let first = -Infinity;
  let second = -Infinity;
  for (const n of nums) {
    if (n > first) {
      second = first;
      first = n;
    } else if (n > second && n < first) {
      second = n;
    }
  }
  return second === -Infinity ? null : second;
}`;

function secondLargest(nums: number[]): number | null {
  let first = -Infinity;
  let second = -Infinity;
  for (const n of nums) {
    if (n > first) {
      second = first;
      first = n;
    } else if (n > second && n < first) {
      second = n;
    }
  }
  return second === -Infinity ? null : second;
}

function traceSecond(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(secondSolution, s);
  const f: Frame[] = [];
  let first = -Infinity;
  let second = -Infinity;
  const vars = () => ({ first: inf(first), second: inf(second) });
  f.push({
    line: L("let second"),
    note: "Track the two largest distinct values, starting below any number.",
    arrays: [{ label: "nums", items: nums }],
    vars: vars(),
  });
  nums.forEach((n, i) => {
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    if (n > first) {
      second = first;
      first = n;
      f.push({
        line: L("first = n"),
        note: `${n} is a new largest: the old largest becomes second.`,
        arrays,
        vars: vars(),
      });
    } else if (n > second && n < first) {
      second = n;
      f.push({
        line: L("second = n;"),
        note: `${n} is between them: new second.`,
        arrays,
        vars: vars(),
      });
    } else {
      f.push({
        line: L("} else if"),
        note:
          n === first
            ? `${n} equals the largest: ignore it, so duplicates don't count.`
            : `${n} is too small to matter.`,
        arrays,
        vars: vars(),
      });
    }
  });
  const res = second === -Infinity ? null : second;
  f.push({
    line: L("return second"),
    note: res === null ? "No second distinct value exists." : `The second largest is ${res}.`,
    arrays: [
      {
        label: "nums",
        items: nums,
        done: range(nums.length),
        marked: res === null ? [] : [nums.indexOf(res)],
      },
    ],
    vars: vars(),
    result: String(res),
  });
  return f;
}

const secondLargestProblem: Problem = {
  id: "second-largest",
  title: "Second largest number",
  patternId: "basics",
  difficulty: "easy",
  entry: "secondLargest",
  statement:
    "Return the second largest distinct value in the array, or null if there isn't one (fewer than two distinct values).",
  examples: [
    { args: [[12, 35, 1, 10, 34, 1]], input: "nums = [12,35,1,10,34,1]", output: "34" },
    {
      args: [[10, 10, 10]],
      input: "nums = [10,10,10]",
      output: "null",
      explain: "Only one distinct value",
    },
  ],
  constraints: ["0 ≤ nums.length ≤ 10⁵", "Values may be negative"],
  approach: [
    {
      title: "Sort descending",
      text: "Sort, then walk to the first value smaller than the top. O(n log n), and the default sort compares as strings unless you pass (a, b) => b - a.",
    },
    {
      title: "Two passes",
      text: "Find the max, then the max of values below it. O(n), simple and correct.",
    },
    {
      title: "One pass, two variables",
      text: "Keep first and second. A bigger value pushes first down to second; a value strictly between them replaces second. Ignoring n === first handles duplicates.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: secondSolution,
  fn: secondLargest as Problem["fn"],
  trace: traceSecond as Problem["trace"],
  tests: [
    { args: [[12, 35, 1, 10, 34, 1]], expected: 34 },
    { args: [[10, 10, 10]], expected: null },
    { args: [[5, 9]], expected: 5 },
    { args: [[-3, -1, -2]], expected: -2 },
    { args: [[7]], expected: null },
    { args: [[4, 4, 3, 4]], expected: 3 },
  ],
  starter: "function secondLargest(nums) {\n  \n}\n",
  mistakes: [
    "nums.sort() without a comparator sorts as strings: [10, 9, 1] becomes [1, 10, 9].",
    "Taking sorted[1] without skipping duplicates: [10, 10, 9] gives 10.",
    "Starting first and second at 0, which breaks for all-negative arrays.",
  ],
  followUps: [
    "Kth largest? Sort for small inputs; a min-heap of size k for big ones (O(n log k)), or quickselect (average O(n)).",
    "Second smallest: the same with the comparisons flipped.",
  ],
  sayIt:
    "One pass keeping the largest and second largest. When I see a new maximum, the old one becomes second. A value strictly between them becomes the new second. I start both at minus infinity so negatives work, and return null if second never changed. O(n), O(1) space.",
};

// ───────────────────────────── 4. Missing number ─────────────────────────────

const missingSolution = `function missingNumber(nums) {
  const n = nums.length;
  let missing = (n * (n + 1)) / 2;
  for (const x of nums) {
    missing -= x;
  }
  return missing;
}`;

function missingNumber(nums: number[]): number {
  const n = nums.length;
  let missing = (n * (n + 1)) / 2;
  for (const x of nums) missing -= x;
  return missing;
}

function traceMissing(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(missingSolution, s);
  const f: Frame[] = [];
  const n = nums.length;
  let missing = (n * (n + 1)) / 2;
  f.push({
    line: L("let missing"),
    note: `The numbers 0..${n} add up to n(n+1)/2 = ${missing}. Subtract what's actually there; what remains is the missing one.`,
    arrays: [{ label: "nums", items: nums }],
    vars: { n: String(n), missing: String(missing) },
  });
  nums.forEach((x, i) => {
    missing -= x;
    f.push({
      line: L("missing -= x"),
      note: `Subtract ${x}.`,
      arrays: [{ label: "nums", items: nums, pointers: { i }, done: range(i) }],
      vars: { n: String(n), missing: String(missing) },
    });
  });
  f.push({
    line: L("return missing"),
    note: `${missing} is the number that never got subtracted.`,
    arrays: [{ label: "nums", items: nums, done: range(n) }],
    vars: { n: String(n), missing: String(missing) },
    result: String(missing),
  });
  return f;
}

const missingNumberProblem: Problem = {
  id: "missing-number",
  title: "Missing number",
  patternId: "basics",
  difficulty: "easy",
  leetcode: { number: 268, slug: "missing-number" },
  entry: "missingNumber",
  statement:
    "The array holds n distinct numbers taken from 0, 1, …, n, so exactly one number in that range is missing. Return it.",
  examples: [
    { args: [[3, 0, 1]], input: "nums = [3,0,1]", output: "2" },
    { args: [[9, 6, 4, 2, 3, 5, 7, 0, 1]], input: "nums = [9,6,4,2,3,5,7,0,1]", output: "8" },
  ],
  constraints: ["n == nums.length", "All values are distinct and in [0, n]"],
  approach: [
    { title: "Check each candidate", text: "For each k in 0..n, nums.includes(k): O(n²)." },
    {
      title: "Set or sort",
      text: "Put the values in a Set and look for the absent one: O(n) time but O(n) space. Sorting is O(n log n).",
    },
    {
      title: "Expected sum minus actual sum",
      text: "0 + 1 + … + n = n(n+1)/2. Subtract every value; the remainder is the missing number. O(n) time, O(1) space.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: missingSolution,
  fn: missingNumber as Problem["fn"],
  trace: traceMissing as Problem["trace"],
  tests: [
    { args: [[3, 0, 1]], expected: 2 },
    { args: [[0, 1]], expected: 2 },
    { args: [[9, 6, 4, 2, 3, 5, 7, 0, 1]], expected: 8 },
    { args: [[1]], expected: 0 },
    { args: [[0]], expected: 1 },
  ],
  starter: "function missingNumber(nums) {\n  \n}\n",
  mistakes: [
    "Using nums.length − 1 as n: the range is 0..n, where n is the array length.",
    "Assuming the range starts at 1 when it starts at 0 (or the reverse): read the statement.",
  ],
  followUps: [
    "Worried about overflow in other languages? XOR every index and value: pairs cancel and the missing number remains.",
    "Two numbers missing? Use the sum and the sum of squares, or XOR-partitioning.",
    "Numbers 1..n with one duplicate and one missing? Count, or use the sum and sum-of-squares equations.",
  ],
  sayIt:
    "The numbers 0 to n add up to n(n+1)/2. I subtract every value in the array from that; what's left is the missing number. One pass, constant space.",
};

// ───────────────────────────── 5. Min and max ─────────────────────────────

const minMaxSolution = `function minMax(nums) {
  let min = nums[0];
  let max = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < min) min = nums[i];
    if (nums[i] > max) max = nums[i];
  }
  return [min, max];
}`;

function minMax(nums: number[]): [number, number] {
  let min = nums[0];
  let max = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < min) min = nums[i];
    if (nums[i] > max) max = nums[i];
  }
  return [min, max];
}

function traceMinMax(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(minMaxSolution, s);
  const f: Frame[] = [];
  let min = nums[0];
  let max = nums[0];
  const vars = () => ({ min: String(min), max: String(max) });
  f.push({
    line: L("let max"),
    note: "Start both at the first element, not 0, so all-negative arrays work.",
    arrays: [{ label: "nums", items: nums, pointers: { i: 0 } }],
    vars: vars(),
  });
  for (let i = 1; i < nums.length; i++) {
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    const x = nums[i];
    if (x < min) {
      min = x;
      f.push({
        line: L("if (nums[i] < min)"),
        note: `${x} is a new minimum.`,
        arrays,
        vars: vars(),
      });
    } else if (x > max) {
      max = x;
      f.push({
        line: L("if (nums[i] > max)"),
        note: `${x} is a new maximum.`,
        arrays,
        vars: vars(),
      });
    } else {
      f.push({
        line: L("if (nums[i] > max)"),
        note: `${x} changes neither.`,
        arrays,
        vars: vars(),
      });
    }
  }
  f.push({
    line: L("return [min, max]"),
    note: "One pass found both.",
    arrays: [
      {
        label: "nums",
        items: nums,
        done: range(nums.length),
        marked: [nums.indexOf(min), nums.indexOf(max)],
      },
    ],
    vars: vars(),
    result: show([min, max]),
  });
  return f;
}

const minMaxProblem: Problem = {
  id: "min-max",
  title: "Minimum and maximum",
  patternId: "basics",
  difficulty: "easy",
  entry: "minMax",
  statement: "Return [min, max] of a non-empty array of numbers in a single pass.",
  examples: [
    { args: [[3, 7, -2, 9, 4]], input: "nums = [3,7,-2,9,4]", output: "[-2, 9]" },
    { args: [[5]], input: "nums = [5]", output: "[5, 5]" },
  ],
  constraints: ["1 ≤ nums.length ≤ 10⁶"],
  approach: [
    {
      title: "Built-ins",
      text: "Math.min(...nums) and Math.max(...nums) are fine for small arrays, but spreading a huge array can exceed the call-stack argument limit, and it's two passes.",
    },
    { title: "Sort", text: "Sort and take both ends: O(n log n), and it changes the array." },
    { title: "One loop", text: "Start both at nums[0] and update as you go: O(n), O(1)." },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: minMaxSolution,
  fn: minMax as Problem["fn"],
  trace: traceMinMax as Problem["trace"],
  tests: [
    { args: [[3, 7, -2, 9, 4]], expected: [-2, 9] },
    { args: [[5]], expected: [5, 5] },
    { args: [[-5, -1, -9]], expected: [-9, -1] },
    { args: [[2, 2, 2]], expected: [2, 2] },
  ],
  starter: "function minMax(nums) {\n  \n}\n",
  mistakes: [
    "Initialising min and max to 0: wrong for all-negative or all-positive arrays.",
    "Math.max(...hugeArray): RangeError on very large arrays.",
    "Math.max() of an empty array is -Infinity, not an error: handle empty input explicitly if allowed.",
  ],
  followUps: [
    "Minimise comparisons? Compare elements in pairs: about 1.5n comparisons instead of 2n.",
    "Return their indices too, or the range (max − min).",
  ],
  sayIt:
    "I start min and max at the first element, then update both in one loop. O(n) time, O(1) space, and no spread, so it works on huge arrays.",
};

// ───────────────────────────── 6. Move zeros ─────────────────────────────

const moveSolution = `function moveZeroes(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) {
      [nums[write], nums[read]] = [nums[read], nums[write]];
      write++;
    }
  }
  return nums;
}`;

function moveZeroes(nums: number[]): number[] {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) {
      [nums[write], nums[read]] = [nums[read], nums[write]];
      write++;
    }
  }
  return nums;
}

function traceMove(input: number[]): Frame[] {
  const L = (s: string) => lineOf(moveSolution, s);
  const nums = [...input];
  const f: Frame[] = [];
  let write = 0;
  f.push({
    line: L("let write"),
    note: "write marks where the next non-zero belongs; read scans every element.",
    arrays: [{ label: "nums", items: [...nums], pointers: { write: 0, read: 0 } }],
  });
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) {
      const v = nums[read];
      [nums[write], nums[read]] = [nums[read], nums[write]];
      f.push({
        line: L("[nums[write], nums[read]]"),
        note:
          write === read
            ? `${v} is non-zero and already in place.`
            : `${v} is non-zero: swap it forward to position ${write}.`,
        arrays: [
          { label: "nums", items: [...nums], pointers: { write, read }, done: range(write + 1) },
        ],
      });
      write++;
    } else {
      f.push({
        line: L("if (nums[read] !== 0)"),
        note: "A zero: skip it. It will be swapped back later.",
        arrays: [
          { label: "nums", items: [...nums], pointers: { write, read }, done: range(write) },
        ],
      });
    }
  }
  f.push({
    line: L("return nums"),
    note: "Non-zeros kept their order; zeros ended up at the back.",
    arrays: [{ label: "nums", items: [...nums], done: range(write) }],
    result: show(nums),
  });
  return f;
}

const moveZeroesProblem: Problem = {
  id: "move-zeroes",
  title: "Move all zeros to the end",
  patternId: "basics",
  difficulty: "easy",
  leetcode: { number: 283, slug: "move-zeroes" },
  entry: "moveZeroes",
  statement:
    "Move every 0 to the end of the array in place, keeping the relative order of the non-zero elements. Return the array (LeetCode returns nothing; returning it here makes it testable).",
  examples: [
    { args: [[0, 1, 0, 3, 12]], input: "nums = [0,1,0,3,12]", output: "[1, 3, 12, 0, 0]" },
    { args: [[0]], input: "nums = [0]", output: "[0]" },
  ],
  constraints: ["Do it in place, O(1) extra space"],
  approach: [
    {
      title: "New array",
      text: "Copy the non-zeros, then pad with zeros: O(n), but O(n) extra space, and not in place.",
    },
    {
      title: "Shift on every zero",
      text: "Remove each zero and push it to the end: splice is O(n), so O(n²) in total.",
    },
    {
      title: "Read and write pointers",
      text: "read visits everything; write marks the next slot for a non-zero. Swap each non-zero into place. One pass, in place, order kept.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: moveSolution,
  fn: moveZeroes as Problem["fn"],
  trace: traceMove as Problem["trace"],
  tests: [
    { args: [[0, 1, 0, 3, 12]], expected: [1, 3, 12, 0, 0] },
    { args: [[0]], expected: [0] },
    { args: [[1, 2, 3]], expected: [1, 2, 3] },
    { args: [[0, 0, 1]], expected: [1, 0, 0] },
    { args: [[4, 0, 5, 0, 0, 6]], expected: [4, 5, 6, 0, 0, 0] },
  ],
  starter: "function moveZeroes(nums) {\n  \n  return nums;\n}\n",
  mistakes: [
    "Sorting: it doesn't keep the non-zero order.",
    "Splicing while looping forward skips the element after each removed zero.",
    "Building a new array when the question says in place.",
  ],
  followUps: [
    "Fewer writes? Copy non-zeros forward first, then fill the tail with zeros in a second loop.",
    "Move a given value, or keep zeros at the front? Same two-pointer idea.",
  ],
  sayIt:
    "Two pointers: read scans every element, write points at where the next non-zero should go. Each time read finds a non-zero, I swap it to write and advance write. Zeros drift to the end, the order of the others is kept, one pass, in place.",
};

// ───────────────────────────── 7. Max consecutive 1s ─────────────────────────────

const onesSolution = `function findMaxConsecutiveOnes(nums) {
  let best = 0;
  let run = 0;
  for (const n of nums) {
    if (n === 1) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}`;

function findMaxConsecutiveOnes(nums: number[]): number {
  let best = 0;
  let run = 0;
  for (const n of nums) {
    if (n === 1) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}

function traceOnes(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(onesSolution, s);
  const f: Frame[] = [];
  let best = 0;
  let run = 0;
  let bestEnd = -1;
  f.push({
    line: L("let run"),
    note: "run = length of the current streak of 1s; best = longest seen.",
    arrays: [{ label: "nums", items: nums }],
    vars: { run: "0", best: "0" },
  });
  nums.forEach((n, i) => {
    if (n === 1) {
      run++;
      if (run > best) bestEnd = i;
      best = Math.max(best, run);
      f.push({
        line: L("best = Math.max"),
        note: `A 1: the streak grows to ${run}${run === best ? " (the longest so far)" : ""}.`,
        arrays: [
          {
            label: "nums",
            items: nums,
            pointers: { i },
            done: range(i),
            marked: range(run).map((k) => i - k),
          },
        ],
        vars: { run: String(run), best: String(best) },
      });
    } else {
      run = 0;
      f.push({
        line: L("run = 0"),
        note: "A 0 breaks the streak: reset run.",
        arrays: [{ label: "nums", items: nums, pointers: { i }, done: range(i) }],
        vars: { run: "0", best: String(best) },
      });
    }
  });
  f.push({
    line: L("return best"),
    note: `The longest streak has ${best} ones.`,
    arrays: [
      {
        label: "nums",
        items: nums,
        done: range(nums.length),
        marked: range(best).map((k) => bestEnd - k),
      },
    ],
    vars: { run: String(run), best: String(best) },
    result: String(best),
  });
  return f;
}

const maxOnesProblem: Problem = {
  id: "max-consecutive-ones",
  title: "Maximum consecutive 1s",
  patternId: "basics",
  difficulty: "easy",
  leetcode: { number: 485, slug: "max-consecutive-ones" },
  entry: "findMaxConsecutiveOnes",
  statement: "Given an array of 0s and 1s, return the length of the longest run of consecutive 1s.",
  examples: [
    { args: [[1, 1, 0, 1, 1, 1]], input: "nums = [1,1,0,1,1,1]", output: "3" },
    { args: [[1, 0, 1, 1, 0, 1]], input: "nums = [1,0,1,1,0,1]", output: "2" },
  ],
  constraints: ["nums[i] is 0 or 1"],
  approach: [
    {
      title: "Start a count at every 1",
      text: "For each position, count 1s forward: O(n²) in the worst case.",
    },
    {
      title: "One running counter",
      text: "Increase run on a 1, reset it on a 0, and keep the best run seen. One pass, two variables.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: onesSolution,
  fn: findMaxConsecutiveOnes as Problem["fn"],
  trace: traceOnes as Problem["trace"],
  tests: [
    { args: [[1, 1, 0, 1, 1, 1]], expected: 3 },
    { args: [[1, 0, 1, 1, 0, 1]], expected: 2 },
    { args: [[0, 0]], expected: 0 },
    { args: [[1]], expected: 1 },
    { args: [[1, 1, 1, 1]], expected: 4 },
  ],
  starter: "function findMaxConsecutiveOnes(nums) {\n  \n}\n",
  mistakes: [
    "Only updating best when a 0 appears: a streak that runs to the end of the array is never counted.",
    "Forgetting to reset run on a 0.",
  ],
  followUps: [
    "You may flip one 0 (LeetCode 487) or k zeros (LeetCode 1004)? A sliding window that allows at most k zeros inside.",
  ],
  sayIt:
    "I keep a running count of the current streak and the best so far. A 1 extends the streak and maybe updates best; a 0 resets it. Updating best on every 1 means a streak at the very end still counts. O(n), O(1).",
};

// ───────────────────────────── 8. Flatten ─────────────────────────────

type Nested = (number | Nested)[];

const flattenSolution = `function flatten(arr) {
  const result = [];
  for (const item of arr) {
    if (Array.isArray(item)) {
      result.push(...flatten(item));
    } else {
      result.push(item);
    }
  }
  return result;
}`;

function flatten(arr: Nested): number[] {
  const result: number[] = [];
  for (const item of arr) {
    if (Array.isArray(item)) result.push(...flatten(item));
    else result.push(item);
  }
  return result;
}

function traceFlatten(input: Nested): Frame[] {
  const L = (s: string) => lineOf(flattenSolution, s);
  const f: Frame[] = [];
  const out: number[] = [];
  const walk = (arr: Nested, depth: number) => {
    const items = arr.map((x) => (Array.isArray(x) ? show(x) : x));
    f.push({
      line: L("const result"),
      note:
        depth === 0
          ? "Walk the top-level array."
          : `Recursive call, depth ${depth}: flatten ${show(arr)}.`,
      arrays: [
        { label: `arr (depth ${depth})`, items },
        { label: "flattened so far", items: [...out] },
      ],
      vars: { depth: String(depth) },
    });
    arr.forEach((item, i) => {
      if (Array.isArray(item)) {
        f.push({
          line: L("if (Array.isArray(item))"),
          note: `${show(item)} is an array: flatten it first (recursion).`,
          arrays: [
            { label: `arr (depth ${depth})`, items, pointers: { i }, done: range(i) },
            { label: "flattened so far", items: [...out] },
          ],
          vars: { depth: String(depth) },
        });
        walk(item, depth + 1);
        f.push({
          line: L("result.push(...flatten(item))"),
          note: `Back at depth ${depth}: its values are appended in order.`,
          arrays: [
            { label: `arr (depth ${depth})`, items, pointers: { i }, done: range(i + 1) },
            { label: "flattened so far", items: [...out] },
          ],
          vars: { depth: String(depth) },
        });
      } else {
        out.push(item);
        f.push({
          line: L("result.push(item);"),
          note: `${item} is a plain value: append it.`,
          arrays: [
            { label: `arr (depth ${depth})`, items, pointers: { i }, done: range(i + 1) },
            { label: "flattened so far", items: [...out], marked: [out.length - 1] },
          ],
          vars: { depth: String(depth) },
        });
      }
    });
  };
  walk(input, 0);
  f.push({
    line: L("return result"),
    note: "Every nested value, in reading order, at one level.",
    arrays: [{ label: "result", items: [...out] }],
    result: show(out),
  });
  return f;
}

const flattenProblem: Problem = {
  id: "flatten-array",
  title: "Flatten a nested array",
  patternId: "basics",
  difficulty: "medium",
  entry: "flatten",
  statement:
    "Flatten an arbitrarily nested array of numbers into a single-level array, keeping the order. Don't use Array.prototype.flat.",
  examples: [
    { args: [[1, [2, [3, [4]], 5]]], input: "arr = [1,[2,[3,[4]],5]]", output: "[1, 2, 3, 4, 5]" },
    { args: [[[1, 2], [], [[3]]]], input: "arr = [[1,2],[],[[3]]]", output: "[1, 2, 3]" },
  ],
  constraints: ["Any depth of nesting", "Leaves are numbers"],
  approach: [
    {
      title: "Built-in",
      text: "arr.flat(Infinity) does it in one call; mention it, then implement it yourself.",
    },
    {
      title: "Recursion",
      text: "For each item: if it's an array, flatten it and append the result; otherwise append the item. The call stack tracks where you are in each level.",
    },
    {
      title: "Iterative with a stack",
      text: "Push items onto a stack (in reverse) and pop: arrays get expanded, values go to the output. This avoids the recursion depth limit for very deep nesting.",
    },
  ],
  complexity: { time: "O(n) for n total values", space: "O(d) recursion depth" },
  solution: flattenSolution,
  fn: flatten as Problem["fn"],
  trace: traceFlatten as Problem["trace"],
  tests: [
    { args: [[1, [2, [3, [4]], 5]]], expected: [1, 2, 3, 4, 5] },
    { args: [[[1, 2], [], [[3]]]], expected: [1, 2, 3] },
    { args: [[]], expected: [] },
    { args: [[1, 2, 3]], expected: [1, 2, 3] },
    { args: [[[[[[7]]]]]], expected: [7] },
  ],
  starter: "function flatten(arr) {\n  \n}\n",
  mistakes: [
    "typeof item === 'object' to detect arrays: null and plain objects match too. Use Array.isArray.",
    "result.concat(flatten(item)) without assigning: concat returns a new array and changes nothing.",
    "Only flattening one level (a single loop with spread).",
  ],
  followUps: [
    "Flatten only to a given depth: pass depth and stop recursing at 0 (how flat(depth) works).",
    "Flatten a nested object into dotted keys ({ a: { b: 1 } } → { 'a.b': 1 }): the same recursion over Object.entries.",
    "Write it with reduce: arr.reduce((acc, x) => acc.concat(Array.isArray(x) ? flatten(x) : x), []).",
  ],
  sayIt:
    "I'd mention arr.flat(Infinity) first. By hand, it's recursive: loop over the items, and if an item is an array, flatten it and append its values, otherwise append the item. Each value is visited once, so O(n) time, plus recursion depth in stack space. For very deep input, an explicit stack avoids stack overflow.",
};

// ───────────────────────────── 9. Sum ─────────────────────────────

const sumSolution = `function sumArray(nums) {
  let total = 0;
  for (const n of nums) {
    total += n;
  }
  return total;
}`;

function sumArray(nums: number[]): number {
  let total = 0;
  for (const n of nums) total += n;
  return total;
}

function traceSum(nums: number[]): Frame[] {
  const L = (s: string) => lineOf(sumSolution, s);
  const f: Frame[] = [];
  let total = 0;
  f.push({
    line: L("let total"),
    note: "Start the running total at 0, the identity for addition. It's also the right answer for an empty array.",
    arrays: [{ label: "nums", items: nums }],
    vars: { total: "0" },
  });
  nums.forEach((n, i) => {
    total += n;
    f.push({
      line: L("total += n"),
      note: `Add ${n}.`,
      arrays: [{ label: "nums", items: nums, pointers: { i }, done: range(i) }],
      vars: { total: String(total) },
    });
  });
  f.push({
    line: L("return total"),
    note: `The sum is ${total}.`,
    arrays: [{ label: "nums", items: nums, done: range(nums.length) }],
    vars: { total: String(total) },
    result: String(total),
  });
  return f;
}

const sumProblem: Problem = {
  id: "sum-of-array",
  title: "Sum of array elements",
  patternId: "basics",
  difficulty: "easy",
  entry: "sumArray",
  statement: "Return the sum of all numbers in the array (0 for an empty array).",
  examples: [
    { args: [[1, 2, 3, 4]], input: "nums = [1,2,3,4]", output: "10" },
    { args: [[]], input: "nums = []", output: "0" },
  ],
  constraints: ["Numbers may be negative"],
  approach: [
    {
      title: "Loop with an accumulator",
      text: "Start at 0 and add each value: O(n), the version to write by hand.",
    },
    {
      title: "reduce",
      text: "nums.reduce((sum, n) => sum + n, 0). Always pass the initial 0: without it, an empty array throws a TypeError.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: sumSolution,
  fn: sumArray as Problem["fn"],
  trace: traceSum as Problem["trace"],
  tests: [
    { args: [[1, 2, 3, 4]], expected: 10 },
    { args: [[]], expected: 0 },
    { args: [[-5, 5, 10]], expected: 10 },
    { args: [[7]], expected: 7 },
  ],
  starter: "function sumArray(nums) {\n  \n}\n",
  mistakes: [
    "reduce without an initial value: an empty array throws a TypeError.",
    'Summing strings from an input field: "1" + "2" is "12". Convert with Number() first.',
    "Expecting 0.1 + 0.2 === 0.3: floating-point sums need rounding for money (or use integers in paise or cents).",
  ],
  followUps: [
    "Sum of a nested array? Flatten first, or recurse.",
    "Many range-sum queries? Build prefix sums once, then each query is prefix[r + 1] − prefix[l] in O(1).",
  ],
  sayIt:
    "A loop with an accumulator starting at 0, so an empty array gives 0. With reduce I'd always pass the 0 as the initial value for the same reason. O(n), O(1).",
};

// ───────────────────────────── 10. Reverse a string ─────────────────────────────

const reverseSolution = `function reverseString(str) {
  let reversed = "";
  for (let i = str.length - 1; i >= 0; i--) {
    reversed += str[i];
  }
  return reversed;
}`;

function reverseString(str: string): string {
  let reversed = "";
  for (let i = str.length - 1; i >= 0; i--) reversed += str[i];
  return reversed;
}

function traceReverse(str: string): Frame[] {
  const L = (s: string) => lineOf(reverseSolution, s);
  const f: Frame[] = [];
  let reversed = "";
  const chars = [...str];
  f.push({
    line: L('let reversed = ""'),
    note: "Build the answer one character at a time, starting empty.",
    arrays: [{ label: "str", items: chars }],
    vars: { reversed: q("") },
  });
  for (let i = str.length - 1; i >= 0; i--) {
    reversed += str[i];
    f.push({
      line: L("reversed += str[i]"),
      note: `Take ${q(str[i])} from position ${i} and append it.`,
      arrays: [
        {
          label: "str",
          items: chars,
          pointers: { i },
          done: range(str.length).filter((k) => k > i),
        },
      ],
      vars: { reversed: q(reversed) },
    });
  }
  f.push({
    line: L("return reversed"),
    note: "Read backwards, written forwards.",
    arrays: [{ label: "reversed", items: [...reversed] }],
    result: reversed,
  });
  return f;
}

const reverseStringProblem: Problem = {
  id: "reverse-string",
  title: "Reverse a string (no built-ins)",
  patternId: "basics",
  difficulty: "easy",
  entry: "reverseString",
  statement: "Return the string reversed, without split(), reverse() or join().",
  examples: [
    { args: ["hello"], input: 's = "hello"', output: '"olleh"' },
    { args: ["JavaScript"], input: 's = "JavaScript"', output: '"tpircSavaJ"' },
  ],
  constraints: ["ASCII characters"],
  approach: [
    {
      title: "Built-in chain",
      text: 'str.split("").reverse().join("") is the one-liner they want you to avoid. Mention it anyway.',
    },
    {
      title: "Loop backwards",
      text: "Walk from the last index to 0 and append each character to a new string. Strings are immutable in JS, so you always build a new one.",
    },
    {
      title: "Two pointers on a char array",
      text: "If you're given an array of characters (LeetCode 344), swap the ends and move inward: O(1) extra space, in place.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n) for the new string" },
  solution: reverseSolution,
  fn: reverseString as Problem["fn"],
  trace: traceReverse as Problem["trace"],
  tests: [
    { args: ["hello"], expected: "olleh" },
    { args: ["JavaScript"], expected: "tpircSavaJ" },
    { args: [""], expected: "" },
    { args: ["a"], expected: "a" },
    { args: ["ab cd"], expected: "dc ba" },
  ],
  starter: "function reverseString(str) {\n  \n}\n",
  mistakes: [
    'Starting at str.length instead of str.length − 1: str[str.length] is undefined, and you\'d append "undefined".',
    "Trying to swap characters in place: str[0] = 'x' silently does nothing, because strings are immutable.",
    'split("") breaks emoji and other surrogate pairs; [...str] or Array.from(str) splits by code point.',
  ],
  followUps: [
    'Reverse the words, not the letters ("I love JS" → "JS love I").',
    "Reverse each word in place but keep the word order.",
    "Recursive version: reverse(str.slice(1)) + str[0]. Mention that it's O(n²) because of slicing.",
  ],
  sayIt:
    "Strings are immutable, so I build a new one: loop from the last index down to 0 and append each character. O(n) time and space. If they gave me a character array instead, I'd swap from both ends with two pointers, in place.",
};

// ───────────────────────────── 11. Palindrome ─────────────────────────────

const palSolution = `function isPalindrome(str) {
  const s = str.toLowerCase();
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    if (s[left] !== s[right]) return false;
    left++;
    right--;
  }
  return true;
}`;

function isPalindrome(str: string): boolean {
  const s = str.toLowerCase();
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    if (s[left] !== s[right]) return false;
    left++;
    right--;
  }
  return true;
}

function tracePal(str: string): Frame[] {
  const L = (s: string) => lineOf(palSolution, s);
  const s = str.toLowerCase();
  const chars = [...s];
  const f: Frame[] = [];
  let left = 0;
  let right = s.length - 1;
  const outer = (l: number, r: number) => [...range(l), ...range(s.length).filter((k) => k > r)];
  f.push({
    line: L("let right"),
    note: "Lower-case it, then compare from both ends towards the middle.",
    arrays: [{ label: "s", items: chars, pointers: { left, right } }],
  });
  while (left < right) {
    if (s[left] !== s[right]) {
      f.push({
        line: L("if (s[left] !== s[right])"),
        note: `${q(s[left])} ≠ ${q(s[right])}: not a palindrome.`,
        arrays: [
          {
            label: "s",
            items: chars,
            pointers: { left, right },
            done: outer(left, right),
            marked: [left, right],
          },
        ],
        result: "false",
      });
      return f;
    }
    f.push({
      line: L("if (s[left] !== s[right])"),
      note: `${q(s[left])} = ${q(s[right])}: matches, move both inward.`,
      arrays: [{ label: "s", items: chars, pointers: { left, right }, done: outer(left, right) }],
    });
    left++;
    right--;
  }
  f.push({
    line: L("return true"),
    note: "The pointers met without a mismatch.",
    arrays: [{ label: "s", items: chars, done: range(s.length) }],
    result: "true",
  });
  return f;
}

const palindromeProblem: Problem = {
  id: "palindrome-string",
  title: "Is the string a palindrome?",
  patternId: "basics",
  difficulty: "easy",
  entry: "isPalindrome",
  statement:
    "Return true if the string reads the same forwards and backwards, ignoring letter case. (The harder version that also ignores spaces and punctuation is Valid Palindrome, in the Two pointers set.)",
  examples: [
    { args: ["Racecar"], input: 's = "Racecar"', output: "true" },
    { args: ["hello"], input: 's = "hello"', output: "false" },
  ],
  constraints: ["0 ≤ s.length ≤ 10⁵"],
  approach: [
    {
      title: "Compare with the reverse",
      text: 's === s.split("").reverse().join(""): short, but builds a whole reversed copy and always reads everything.',
    },
    {
      title: "Two pointers",
      text: "Compare the first and last characters, then move inward. Stop at the first mismatch; no extra string needed.",
    },
  ],
  complexity: {
    time: "O(n)",
    space: "O(n) for the lower-cased copy (O(1) if you compare case-insensitively per character)",
  },
  solution: palSolution,
  fn: isPalindrome as Problem["fn"],
  trace: tracePal as Problem["trace"],
  tests: [
    { args: ["Racecar"], expected: true },
    { args: ["hello"], expected: false },
    { args: [""], expected: true },
    { args: ["a"], expected: true },
    { args: ["abBA"], expected: true },
    { args: ["ab"], expected: false },
  ],
  starter: "function isPalindrome(str) {\n  \n}\n",
  mistakes: [
    'Forgetting case: "Racecar" fails a strict comparison.',
    "Looping while left <= right: harmless here, but it compares the middle character with itself.",
    "Comparing the whole reversed string when a mismatch at the ends could have stopped you early.",
  ],
  followUps: [
    'Ignore spaces and punctuation ("A man, a plan…"): skip non-alphanumerics with the pointers (Valid Palindrome).',
    "Can it become a palindrome by deleting at most one character? (LeetCode 680.)",
    "Is a number a palindrome, without converting it to a string?",
  ],
  sayIt:
    "I lower-case the string and compare characters from both ends moving inward, returning false at the first mismatch. O(n) time, and no reversed copy needed.",
};

// ───────────────────────────── 12. Longest word ─────────────────────────────

const longestSolution = `function longestWord(sentence) {
  const words = sentence.split(" ");
  let longest = "";
  for (const word of words) {
    if (word.length > longest.length) longest = word;
  }
  return longest;
}`;

function longestWord(sentence: string): string {
  const words = sentence.split(" ");
  let longest = "";
  for (const word of words) if (word.length > longest.length) longest = word;
  return longest;
}

function traceLongest(sentence: string): Frame[] {
  const L = (s: string) => lineOf(longestSolution, s);
  const words = sentence.split(" ");
  const f: Frame[] = [];
  let longest = "";
  f.push({
    line: L("const words"),
    note: "Split the sentence on spaces into words.",
    arrays: [{ label: "words", items: words }],
    vars: { longest: q("") },
  });
  words.forEach((w, i) => {
    const longer = w.length > longest.length;
    if (longer) longest = w;
    f.push({
      line: L("if (word.length > longest.length)"),
      note: longer
        ? `${q(w)} (${w.length} letters) is the longest so far.`
        : `${q(w)} (${w.length}) isn't longer than ${q(longest)} (${longest.length}).`,
      arrays: [
        {
          label: "words",
          items: words,
          pointers: { i },
          done: range(i),
          marked: [words.indexOf(longest)],
        },
      ],
      vars: { longest: q(longest) },
    });
  });
  f.push({
    line: L("return longest"),
    note: "Strictly greater (>) means the first of equally long words wins.",
    arrays: [
      { label: "words", items: words, done: range(words.length), marked: [words.indexOf(longest)] },
    ],
    vars: { longest: q(longest) },
    result: longest,
  });
  return f;
}

const longestWordProblem: Problem = {
  id: "longest-word",
  title: "Longest word in a sentence",
  patternId: "basics",
  difficulty: "easy",
  entry: "longestWord",
  statement:
    "Return the longest word in a sentence of space-separated words. If several are equally long, return the first.",
  examples: [
    {
      args: ["I love system design interviews"],
      input: 'sentence = "I love system design interviews"',
      output: '"interviews"',
    },
    {
      args: ["a bb cc"],
      input: 'sentence = "a bb cc"',
      output: '"bb"',
      explain: "bb and cc tie; the first wins",
    },
  ],
  constraints: ["Words are separated by single spaces"],
  approach: [
    {
      title: "Sort by length",
      text: "words.sort((a, b) => b.length - a.length)[0] works, but it's O(n log n) and the tie order depends on sort stability.",
    },
    {
      title: "One pass",
      text: "Keep the longest so far and replace it only when a word is strictly longer, so ties keep the first. O(n).",
    },
  ],
  complexity: { time: "O(n) characters", space: "O(n) for the words array" },
  solution: longestSolution,
  fn: longestWord as Problem["fn"],
  trace: traceLongest as Problem["trace"],
  tests: [
    { args: ["I love system design interviews"], expected: "interviews" },
    { args: ["a bb cc"], expected: "bb" },
    { args: ["hello"], expected: "hello" },
    { args: ["one three five"], expected: "three" },
  ],
  starter: "function longestWord(sentence) {\n  \n}\n",
  mistakes: [
    "Using >= instead of >: ties return the last word instead of the first.",
    'Counting punctuation as part of a word ("interviews!"); split on /\\W+/ or strip it first if that matters.',
    'Multiple spaces create empty-string "words" with split(" "); split(/\\s+/) handles them.',
  ],
  followUps: [
    "Return all the longest words, or their length only.",
    "Ignore punctuation: sentence.split(/[^A-Za-z]+/).",
  ],
  sayIt:
    "Split on spaces, then one pass keeping the longest word, replacing it only when a word is strictly longer so the first one wins ties. O(n).",
};

// ───────────────────────────── 13. Character frequency ─────────────────────────────

const freqSolution = `function charFrequency(str) {
  const freq = {};
  for (const ch of str) {
    freq[ch] = (freq[ch] || 0) + 1;
  }
  return freq;
}`;

function charFrequency(str: string): Record<string, number> {
  const freq: Record<string, number> = {};
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
  return freq;
}

function traceFreq(str: string): Frame[] {
  const L = (s: string) => lineOf(freqSolution, s);
  const chars = [...str];
  const f: Frame[] = [];
  const freq: Record<string, number> = {};
  const store = (h?: string) => ({
    kind: "map" as const,
    label: "freq",
    entries: Object.entries(freq).map(([k, v]) => [q(k), String(v)] as [string, string]),
    highlight: h === undefined ? undefined : q(h),
  });
  f.push({
    line: L("const freq = {}"),
    note: "An object maps each character to how often it appears.",
    arrays: [{ label: "str", items: chars }],
    store: store(),
  });
  chars.forEach((ch, i) => {
    freq[ch] = (freq[ch] || 0) + 1;
    f.push({
      line: L("freq[ch] = (freq[ch] || 0) + 1"),
      note:
        freq[ch] === 1
          ? `${q(ch)} is new: count 1. (freq[ch] is undefined, so || 0 starts it at zero.)`
          : `${q(ch)} again: count ${freq[ch]}.`,
      arrays: [{ label: "str", items: chars, pointers: { i }, done: range(i) }],
      store: store(ch),
    });
  });
  f.push({
    line: L("return freq"),
    note: "Each character with its count, in first-seen order.",
    arrays: [{ label: "str", items: chars, done: range(chars.length) }],
    store: store(),
    result: show(freq),
  });
  return f;
}

const charFrequencyProblem: Problem = {
  id: "character-frequency",
  title: "Character frequency",
  patternId: "basics",
  difficulty: "easy",
  entry: "charFrequency",
  statement:
    "Return an object mapping each character of the string (spaces included) to the number of times it appears.",
  examples: [
    { args: ["hello"], input: 's = "hello"', output: '{"h":1,"e":1,"l":2,"o":1}' },
    { args: ["aab b"], input: 's = "aab b"', output: '{"a":2,"b":2," ":1}' },
  ],
  constraints: ["Any characters"],
  approach: [
    {
      title: "Count each character separately",
      text: "For each distinct character, count with a loop or split(ch).length − 1: O(n × distinct).",
    },
    {
      title: "One pass with an object (or Map)",
      text: "freq[ch] = (freq[ch] || 0) + 1 for every character. O(n). A Map is safer for arbitrary keys; an object is what most interviewers expect for characters.",
    },
  ],
  complexity: { time: "O(n)", space: "O(k) for k distinct characters" },
  solution: freqSolution,
  fn: charFrequency as Problem["fn"],
  trace: traceFreq as Problem["trace"],
  tests: [
    { args: ["hello"], expected: { h: 1, e: 1, l: 2, o: 1 } },
    { args: ["aab b"], expected: { a: 2, b: 2, " ": 1 } },
    { args: [""], expected: {} },
    { args: ["zzz"], expected: { z: 3 } },
  ],
  starter: "function charFrequency(str) {\n  \n}\n",
  mistakes: [
    "freq[ch]++ on a missing key: undefined + 1 is NaN. Use (freq[ch] || 0) + 1.",
    'for…in over a string iterates indices as strings ("0", "1"), not characters. Use for…of.',
    'Forgetting case: count "A" and "a" together by lower-casing first, if the question wants that.',
  ],
  followUps: [
    "The most frequent character: track the max while counting.",
    "First non-repeating character: count first, then a second pass to find the first count of 1 (see First Unique Character).",
    "Only letters, ignoring case: if (/[a-z]/i.test(ch)) and ch.toLowerCase().",
  ],
  sayIt:
    "One pass with an object: for each character I set freq[ch] = (freq[ch] || 0) + 1. The || 0 handles the first time I see a character. O(n) time, O(k) space for k distinct characters.",
};

export const basics: Pattern = {
  id: "basics",
  title: "Array & string basics",
  summary:
    "The classic warm-up programs asked in JavaScript interviews: duplicates, min and max, missing numbers, flattening, reversing, palindromes and counting. Each one is a single pass with the right variable or data structure.",
  signals: [
    '"Without built-in methods" → write the loop yourself, but name the built-in first',
    "Track a best-so-far value (max, min, longest, streak) → one pass, a variable or two",
    '"Have I seen it?" or "how many?" → Set or object/Map of counts',
    "In place, O(1) space → two pointers (read/write, or both ends)",
    "Nested to any depth → recursion, or an explicit stack",
  ],
  template: `// Best so far, one pass
let best = nums[0];
for (const n of nums) if (n > best) best = n;

// Counting
const count = {};
for (const x of items) count[x] = (count[x] || 0) + 1;

// Read/write pointers (in-place filter)
let write = 0;
for (let read = 0; read < nums.length; read++) {
  if (keep(nums[read])) nums[write++] = nums[read];
}

// Both ends inward
let l = 0, r = s.length - 1;
while (l < r) { /* compare s[l], s[r] */ l++; r--; }`,
  gotchas: [
    "arr.sort() sorts as strings: [10, 9, 1].sort() → [1, 10, 9]. Pass (a, b) => a - b.",
    "Math.max(...arr) throws on very large arrays (too many arguments), and Math.max() of [] is -Infinity.",
    "reduce without an initial value throws on an empty array.",
    "Strings are immutable: str[0] = 'x' does nothing. Build a new string.",
    "typeof [] is 'object': use Array.isArray().",
    'split("") breaks emoji; use [...str] to split by character.',
  ],
  problems: [
    findDuplicatesProblem,
    removeDuplicatesProblem,
    secondLargestProblem,
    missingNumberProblem,
    minMaxProblem,
    moveZeroesProblem,
    maxOnesProblem,
    flattenProblem,
    sumProblem,
    reverseStringProblem,
    palindromeProblem,
    longestWordProblem,
    charFrequencyProblem,
  ],
  related: [
    {
      patternId: "hashing",
      problemId: "first-unique-character",
      title: "First non-repeating character",
    },
    {
      patternId: "hashing",
      problemId: "valid-anagram",
      title: "Check whether two strings are anagrams",
    },
  ],
};
