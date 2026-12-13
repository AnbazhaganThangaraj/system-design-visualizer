import { show } from "../runner";
import type { ArrayView, Frame, Pattern, Problem } from "../types";
import { between, lineOf, q, range } from "./helpers";

// ───────────────────────────── Valid Palindrome ─────────────────────────────

const vpSolution = `function isPalindrome(s) {
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    while (left < right && !isAlnum(s[left])) left++;
    while (left < right && !isAlnum(s[right])) right--;
    if (s[left].toLowerCase() !== s[right].toLowerCase()) return false;
    left++;
    right--;
  }
  return true;
}

function isAlnum(ch) {
  return /[a-z0-9]/i.test(ch);
}`;

const isAlnum = (ch: string) => /[a-z0-9]/i.test(ch);

function validPalindrome(s: string): boolean {
  let left = 0;
  let right = s.length - 1;
  while (left < right) {
    while (left < right && !isAlnum(s[left])) left++;
    while (left < right && !isAlnum(s[right])) right--;
    if (s[left].toLowerCase() !== s[right].toLowerCase()) return false;
    left++;
    right--;
  }
  return true;
}

function traceVp(s: string): Frame[] {
  const L = (x: string) => lineOf(vpSolution, x);
  const chars = [...s].map((c) => (c === " " ? "␣" : c));
  const f: Frame[] = [];
  let left = 0;
  let right = s.length - 1;
  const done = () => [...range(left), ...range(s.length).filter((k) => k > right)];
  const view = (marked?: number[]) => [
    { label: "s", items: chars, pointers: { left, right }, done: done(), marked },
  ];
  f.push({
    line: L("let right"),
    note: "Pointers at both ends. Skip anything that isn't a letter or digit, and compare ignoring case.",
    arrays: view(),
  });
  while (left < right) {
    if (!isAlnum(s[left]) || !isAlnum(s[right])) {
      while (left < right && !isAlnum(s[left])) left++;
      while (left < right && !isAlnum(s[right])) right--;
      f.push({
        line: L("!isAlnum(s[right])"),
        note: "Skipped spaces and punctuation.",
        arrays: view(),
      });
      if (left >= right) break;
    }
    if (s[left].toLowerCase() !== s[right].toLowerCase()) {
      f.push({
        line: L("toLowerCase() !=="),
        note: `${q(s[left])} vs ${q(s[right])}: different, so not a palindrome.`,
        arrays: view([left, right]),
        result: "false",
      });
      return f;
    }
    f.push({
      line: L("toLowerCase() !=="),
      note: `${q(s[left])} and ${q(s[right])} match. Move both inward.`,
      arrays: view([left, right]),
    });
    left++;
    right--;
  }
  f.push({
    line: L("return true"),
    note: "The pointers met: every pair matched.",
    arrays: [{ label: "s", items: chars, done: range(s.length) }],
    result: "true",
  });
  return f;
}

const validPalindromeProblem: Problem = {
  id: "valid-palindrome",
  title: "Valid Palindrome",
  patternId: "two-pointers",
  difficulty: "easy",
  leetcode: { number: 125, slug: "valid-palindrome" },
  entry: "isPalindrome",
  statement:
    "Return true if the string is a palindrome after ignoring every character that isn't a letter or digit, and ignoring case.",
  examples: [
    {
      args: ["A man, a plan, a canal: Panama"],
      input: 's = "A man, a plan, a canal: Panama"',
      output: "true",
    },
    {
      args: ["race a car"],
      input: 's = "race a car"',
      output: "false",
      explain: '"raceacar" isn\'t a palindrome',
    },
  ],
  constraints: ["1 ≤ s.length ≤ 2 × 10⁵", "Printable ASCII"],
  approach: [
    {
      title: "Clean, then compare",
      text: "Build a cleaned lower-case copy and compare it with its reverse: O(n), but O(n) extra space and two extra copies.",
    },
    {
      title: "Two pointers, skipping as you go",
      text: "Move left and right inward, skipping non-alphanumerics on each side before comparing. No copies: O(1) extra space.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: vpSolution,
  fn: validPalindrome as Problem["fn"],
  trace: traceVp as Problem["trace"],
  tests: [
    { args: ["A man, a plan, a canal: Panama"], expected: true },
    { args: ["race a car"], expected: false },
    { args: [" "], expected: true },
    { args: ["0P"], expected: false },
    { args: [".,"], expected: true },
    { args: ["ab_a"], expected: true },
  ],
  starter: "function isPalindrome(s) {\n  \n}\n",
  mistakes: [
    "Forgetting left < right inside the skipping loops: on a string of only punctuation they run off the end.",
    "Treating digits as skippable: \"0P\" must compare '0' with 'p'.",
    "/\\w/ counts the underscore as a word character; use [a-z0-9] with the i flag.",
  ],
  followUps: [
    "Allowed to delete at most one character? On the first mismatch, try skipping either side (LeetCode 680).",
    "Longest palindromic substring? Expand around each centre: O(n²).",
  ],
  sayIt:
    "Two pointers from both ends. Each side first skips characters that aren't letters or digits, then I compare lower-cased characters. A mismatch means false; if the pointers meet, it's true. O(n) time, O(1) space, no cleaned copy.",
};

// ───────────────────────────── Two Sum II ─────────────────────────────

const ts2Solution = `function twoSum(numbers, target) {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left + 1, right + 1];
    if (sum < target) left++;
    else right--;
  }
  return [];
}`;

function twoSumSorted(numbers: number[], target: number): number[] {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left + 1, right + 1];
    if (sum < target) left++;
    else right--;
  }
  return [];
}

function traceTs2(numbers: number[], target: number): Frame[] {
  const L = (x: string) => lineOf(ts2Solution, x);
  const f: Frame[] = [];
  let left = 0;
  let right = numbers.length - 1;
  const view = (marked?: number[]) => [
    {
      label: "numbers",
      items: numbers,
      pointers: { left, right },
      done: [...range(left), ...range(numbers.length).filter((k) => k > right)],
      marked,
    },
  ];
  f.push({
    line: L("let right"),
    note: `Sorted input: start with the smallest and the largest. Target ${target}.`,
    arrays: view(),
  });
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) {
      f.push({
        line: L("if (sum === target)"),
        note: `${numbers[left]} + ${numbers[right]} = ${target}. Found it (1-based indices).`,
        arrays: view([left, right]),
        vars: { sum: String(sum) },
        result: show([left + 1, right + 1]),
      });
      return f;
    }
    if (sum < target) {
      f.push({
        line: L("if (sum < target) left++"),
        note: `${sum} is too small: the only way to grow it is a bigger left value, so move left right.`,
        arrays: view(),
        vars: { sum: String(sum) },
      });
      left++;
    } else {
      f.push({
        line: L("else right--"),
        note: `${sum} is too big: move right left to shrink it.`,
        arrays: view(),
        vars: { sum: String(sum) },
      });
      right--;
    }
  }
  f.push({ line: L("return []"), note: "No pair found.", arrays: view(), result: "[]" });
  return f;
}

const twoSumIIProblem: Problem = {
  id: "two-sum-sorted",
  title: "Two Sum II (sorted input)",
  patternId: "two-pointers",
  difficulty: "medium",
  leetcode: { number: 167, slug: "two-sum-ii-input-array-is-sorted" },
  entry: "twoSum",
  statement:
    "The array is sorted in ascending order. Return the 1-based indices of the two numbers that add up to the target, using O(1) extra space. Exactly one answer exists.",
  examples: [
    { args: [[2, 7, 11, 15], 9], input: "numbers = [2,7,11,15], target = 9", output: "[1, 2]" },
    {
      args: [[1, 3, 4, 6, 8, 11], 10],
      input: "numbers = [1,3,4,6,8,11], target = 10",
      output: "[3, 4]",
      explain: "4 + 6",
    },
  ],
  constraints: ["Sorted ascending", "Exactly one solution", "O(1) extra space"],
  approach: [
    {
      title: "Hash map (Two Sum I)",
      text: "Works in O(n), but uses O(n) space, and ignores the fact that the input is sorted.",
    },
    {
      title: "Binary search per element",
      text: "For each value, binary-search for target − value: O(n log n), O(1) space.",
    },
    {
      title: "Two pointers from both ends",
      text: "If the sum is too small, the left value can't be part of any answer with a smaller right, so move left up; if too big, move right down. Each step discards one element: O(n).",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: ts2Solution,
  fn: twoSumSorted as Problem["fn"],
  trace: traceTs2 as Problem["trace"],
  tests: [
    { args: [[2, 7, 11, 15], 9], expected: [1, 2] },
    { args: [[2, 3, 4], 6], expected: [1, 3] },
    { args: [[-1, 0], -1], expected: [1, 2] },
    { args: [[1, 3, 4, 6, 8, 11], 10], expected: [3, 4] },
  ],
  starter: "function twoSum(numbers, target) {\n  \n}\n",
  mistakes: [
    "Returning 0-based indices when the problem asks for 1-based.",
    "Moving the wrong pointer: too small → left++, too big → right--.",
    "left <= right lets one element pair with itself.",
  ],
  followUps: [
    "Not sorted? Use a hash map (Two Sum), or sort with the original indices kept.",
    "All pairs, or pairs with a sum below the target? Count with the same pointer moves.",
    "Three numbers? Fix one and run this inside a loop: 3Sum.",
  ],
  sayIt:
    "Because it's sorted, I put pointers at both ends. If the sum is too small, moving right down can only make it smaller, so I move left up; if it's too big I move right down. Every step rules out one number. O(n) time, O(1) space.",
};

// ───────────────────────────── Remove Duplicates from Sorted Array ─────────────────────────────

const rdSolution = `function removeDuplicates(nums) {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      write++;
    }
  }
  return write;
}`;

function removeDuplicatesSorted(nums: number[]): number {
  if (nums.length === 0) return 0;
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      write++;
    }
  }
  return write;
}

function traceRd(input: number[]): Frame[] {
  const L = (x: string) => lineOf(rdSolution, x);
  const nums = [...input];
  const f: Frame[] = [];
  if (nums.length === 0) return [{ line: 2, note: "Empty array.", result: "0" }];
  let write = 1;
  f.push({
    line: L("let write = 1"),
    note: "nums[0] is always kept. write = where the next new value goes; read scans ahead.",
    arrays: [{ label: "nums", items: [...nums], pointers: { write, read: 1 }, done: [0] }],
    vars: { k: "1" },
  });
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      f.push({
        line: L("nums[write] = nums[read]"),
        note: `${nums[read]} differs from the last kept value: copy it to position ${write}.`,
        arrays: [
          {
            label: "nums",
            items: [...nums],
            pointers: { write, read },
            done: range(write + 1),
            marked: [write],
          },
        ],
        vars: { k: String(write + 1) },
      });
      write++;
    } else {
      f.push({
        line: L("if (nums[read] !== nums[write - 1])"),
        note: `${nums[read]} equals the last kept value: a duplicate, skip it.`,
        arrays: [
          { label: "nums", items: [...nums], pointers: { write, read }, done: range(write) },
        ],
        vars: { k: String(write) },
      });
    }
  }
  f.push({
    line: L("return write"),
    note: `The first ${write} slots hold the unique values; what's after them doesn't matter.`,
    arrays: [{ label: "nums", items: [...nums], done: range(write) }],
    vars: { k: String(write) },
    result: String(write),
  });
  return f;
}

const removeDuplicatesSortedProblem: Problem = {
  id: "remove-duplicates-sorted",
  title: "Remove Duplicates from Sorted Array",
  patternId: "two-pointers",
  difficulty: "easy",
  leetcode: { number: 26, slug: "remove-duplicates-from-sorted-array" },
  entry: "removeDuplicates",
  statement:
    "The array is sorted. Remove duplicates in place so each value appears once at the front, keeping the order, and return k, the number of unique values. Use O(1) extra space.",
  examples: [
    { args: [[1, 1, 2]], input: "nums = [1,1,2]", output: "2", explain: "nums starts [1, 2, …]" },
    {
      args: [[0, 0, 1, 1, 1, 2, 2, 3, 3, 4]],
      input: "nums = [0,0,1,1,1,2,2,3,3,4]",
      output: "5",
      explain: "nums starts [0, 1, 2, 3, 4, …]",
    },
  ],
  constraints: ["Sorted ascending", "In place, O(1) extra space"],
  approach: [
    {
      title: "Set",
      text: "new Set(nums) gives the unique values, but it uses O(n) space and doesn't change nums in place.",
    },
    {
      title: "Read and write pointers",
      text: "Sorted means duplicates are neighbours. read scans; whenever it finds a value different from the last kept one, copy it to write and advance write.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: rdSolution,
  fn: removeDuplicatesSorted as Problem["fn"],
  trace: traceRd as Problem["trace"],
  tests: [
    { args: [[1, 1, 2]], expected: 2 },
    { args: [[0, 0, 1, 1, 1, 2, 2, 3, 3, 4]], expected: 5 },
    { args: [[]], expected: 0 },
    { args: [[7]], expected: 1 },
    { args: [[1, 2, 3]], expected: 3 },
  ],
  starter: "function removeDuplicates(nums) {\n  \n}\n",
  mistakes: [
    "Comparing nums[read] with nums[read - 1]: it works here, but comparing with the last written value (nums[write - 1]) is the version that generalises.",
    "splice() inside the loop: O(n²) and it shifts indices under you.",
    "Forgetting the empty-array case.",
  ],
  followUps: [
    "Allow each value at most twice (LeetCode 80)? Compare with nums[write - 2] and start write at 2.",
    "Unsorted input? Use a Set (Remove duplicates, in the basics set).",
  ],
  sayIt:
    "Duplicates are adjacent because it's sorted. write points at the next slot for a new value, read scans ahead. When nums[read] differs from the last kept value, I copy it to write and move write on. write ends up as the count. O(n), in place.",
};

// ───────────────────────────── Squares of a Sorted Array ─────────────────────────────

const sqSolution = `function sortedSquares(nums) {
  const result = new Array(nums.length);
  let left = 0;
  let right = nums.length - 1;
  for (let k = nums.length - 1; k >= 0; k--) {
    if (Math.abs(nums[left]) > Math.abs(nums[right])) {
      result[k] = nums[left] * nums[left];
      left++;
    } else {
      result[k] = nums[right] * nums[right];
      right--;
    }
  }
  return result;
}`;

function sortedSquares(nums: number[]): number[] {
  const result = new Array<number>(nums.length);
  let left = 0;
  let right = nums.length - 1;
  for (let k = nums.length - 1; k >= 0; k--) {
    if (Math.abs(nums[left]) > Math.abs(nums[right])) {
      result[k] = nums[left] * nums[left];
      left++;
    } else {
      result[k] = nums[right] * nums[right];
      right--;
    }
  }
  return result;
}

function traceSq(nums: number[]): Frame[] {
  const L = (x: string) => lineOf(sqSolution, x);
  const f: Frame[] = [];
  const result: (number | string)[] = nums.map(() => "·");
  let left = 0;
  let right = nums.length - 1;
  const views = (k?: number): ArrayView[] => [
    {
      label: "nums",
      items: nums,
      pointers: { left, right },
      done: [...range(left), ...range(nums.length).filter((i) => i > right)],
    },
    {
      label: "result",
      items: [...result],
      pointers: k === undefined ? undefined : { k },
      done: k === undefined ? range(nums.length) : range(nums.length).filter((i) => i > k),
    },
  ];
  f.push({
    line: L("let right"),
    note: "The biggest square comes from one of the two ends (a large negative or a large positive). Fill the result from the back.",
    arrays: views(nums.length - 1),
  });
  for (let k = nums.length - 1; k >= 0; k--) {
    if (Math.abs(nums[left]) > Math.abs(nums[right])) {
      result[k] = nums[left] * nums[left];
      f.push({
        line: L("result[k] = nums[left]"),
        note: `|${nums[left]}| > |${nums[right]}|: ${nums[left]}² = ${result[k]} goes to position ${k}.`,
        arrays: views(k),
      });
      left++;
    } else {
      result[k] = nums[right] * nums[right];
      f.push({
        line: L("result[k] = nums[right]"),
        note: `|${nums[right]}| ≥ |${nums[left]}|: ${nums[right]}² = ${result[k]} goes to position ${k}.`,
        arrays: views(k),
      });
      right--;
    }
  }
  f.push({
    line: L("return result"),
    note: "Filled largest-first from the back, so it's sorted.",
    arrays: [{ label: "result", items: [...result], done: range(nums.length) }],
    result: show(result),
  });
  return f;
}

const squaresProblem: Problem = {
  id: "squares-of-sorted-array",
  title: "Squares of a Sorted Array",
  patternId: "two-pointers",
  difficulty: "easy",
  leetcode: { number: 977, slug: "squares-of-a-sorted-array" },
  entry: "sortedSquares",
  statement:
    "Given a sorted array (which may contain negatives), return the squares of each number, also sorted, in O(n).",
  examples: [
    { args: [[-4, -1, 0, 3, 10]], input: "nums = [-4,-1,0,3,10]", output: "[0, 1, 9, 16, 100]" },
    { args: [[-7, -3, 2, 3, 11]], input: "nums = [-7,-3,2,3,11]", output: "[4, 9, 9, 49, 121]" },
  ],
  constraints: ["Sorted ascending", "O(n) expected"],
  approach: [
    {
      title: "Square, then sort",
      text: "nums.map(x => x * x).sort((a, b) => a - b): correct, O(n log n).",
    },
    {
      title: "Two pointers from the ends",
      text: "The largest square is always at one of the two ends. Compare absolute values, put the bigger square at the back of the result, and move that pointer inward. O(n).",
    },
  ],
  complexity: { time: "O(n)", space: "O(n) for the output" },
  solution: sqSolution,
  fn: sortedSquares as Problem["fn"],
  trace: traceSq as Problem["trace"],
  tests: [
    { args: [[-4, -1, 0, 3, 10]], expected: [0, 1, 9, 16, 100] },
    { args: [[-7, -3, 2, 3, 11]], expected: [4, 9, 9, 49, 121] },
    { args: [[1, 2, 3]], expected: [1, 4, 9] },
    { args: [[-3, -2, -1]], expected: [1, 4, 9] },
    { args: [[0]], expected: [0] },
  ],
  starter: "function sortedSquares(nums) {\n  \n}\n",
  mistakes: [
    "Filling from the front: the smallest square could be anywhere in the middle, but the largest is always at an end.",
    "sort() without a comparator after squaring: [100, 9].sort() puts 100 first.",
  ],
  followUps: [
    "Merge two sorted arrays: the same fill-from-one-end idea (Merge Sorted Array).",
    "Apply any convex function (ax² + bx + c) to a sorted array and keep it sorted (LeetCode 360).",
  ],
  sayIt:
    "The squares are smallest in the middle and largest at the ends, so I compare the absolute values at both ends, write the bigger square into the result from the back, and move that pointer in. One pass, O(n).",
};

// ───────────────────────────── Merge Sorted Array ─────────────────────────────

const mergeSolution = `function merge(nums1, m, nums2, n) {
  let i = m - 1;
  let j = n - 1;
  for (let k = m + n - 1; k >= 0; k--) {
    if (j < 0) break;
    if (i >= 0 && nums1[i] > nums2[j]) {
      nums1[k] = nums1[i];
      i--;
    } else {
      nums1[k] = nums2[j];
      j--;
    }
  }
  return nums1;
}`;

function merge(nums1: number[], m: number, nums2: number[], n: number): number[] {
  let i = m - 1;
  let j = n - 1;
  for (let k = m + n - 1; k >= 0; k--) {
    if (j < 0) break;
    if (i >= 0 && nums1[i] > nums2[j]) {
      nums1[k] = nums1[i];
      i--;
    } else {
      nums1[k] = nums2[j];
      j--;
    }
  }
  return nums1;
}

function traceMerge(input1: number[], m: number, nums2: number[], n: number): Frame[] {
  const L = (x: string) => lineOf(mergeSolution, x);
  const nums1 = [...input1];
  const f: Frame[] = [];
  let i = m - 1;
  let j = n - 1;
  const views = (k: number, marked?: number[]): ArrayView[] => [
    {
      label: "nums1",
      items: [...nums1],
      pointers: { ...(i >= 0 ? { i } : {}), k },
      done: between(k + 1, m + n - 1),
      marked,
    },
    {
      label: "nums2",
      items: nums2,
      pointers: j >= 0 ? { j } : undefined,
      done: between(j + 1, n - 1),
    },
  ];
  f.push({
    line: L("let j = n - 1"),
    note: "Fill nums1 from the back, so nothing is overwritten before it's been moved. i and j point at the largest unplaced values.",
    arrays: views(m + n - 1),
  });
  for (let k = m + n - 1; k >= 0; k--) {
    if (j < 0) {
      f.push({
        line: L("if (j < 0) break"),
        note: "nums2 is used up. What's left of nums1 is already in place.",
        arrays: views(k),
      });
      break;
    }
    if (i >= 0 && nums1[i] > nums2[j]) {
      nums1[k] = nums1[i];
      f.push({
        line: L("nums1[k] = nums1[i]"),
        note: `${nums1[i]} (nums1) > ${nums2[j]} (nums2): place ${nums1[i]} at ${k}.`,
        arrays: views(k, [k]),
      });
      i--;
    } else {
      nums1[k] = nums2[j];
      f.push({
        line: L("nums1[k] = nums2[j]"),
        note:
          i >= 0
            ? `${nums2[j]} (nums2) ≥ ${nums1[i]} (nums1): place ${nums2[j]} at ${k}.`
            : `nums1 is used up: place ${nums2[j]} at ${k}.`,
        arrays: views(k, [k]),
      });
      j--;
    }
  }
  f.push({
    line: L("return nums1"),
    note: "Merged and sorted, in place.",
    arrays: [{ label: "nums1", items: [...nums1], done: range(m + n) }],
    result: show(nums1),
  });
  return f;
}

const mergeProblem: Problem = {
  id: "merge-sorted-array",
  title: "Merge Sorted Array",
  patternId: "two-pointers",
  difficulty: "easy",
  leetcode: { number: 88, slug: "merge-sorted-array" },
  entry: "merge",
  statement:
    "nums1 has m sorted values followed by n zeros of free space; nums2 has n sorted values. Merge nums2 into nums1 in place so nums1 is fully sorted. Return nums1 (LeetCode returns nothing).",
  examples: [
    {
      args: [[1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3],
      input: "nums1 = [1,2,3,0,0,0], m = 3, nums2 = [2,5,6], n = 3",
      output: "[1, 2, 2, 3, 5, 6]",
    },
    {
      args: [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3],
      input: "nums1 = [4,5,6,0,0,0], m = 3, nums2 = [1,2,3], n = 3",
      output: "[1, 2, 3, 4, 5, 6]",
    },
  ],
  constraints: ["nums1.length == m + n", "Both parts sorted ascending"],
  approach: [
    {
      title: "Copy, then sort",
      text: "Copy nums2 into the free space and sort: O((m+n) log(m+n)).",
    },
    {
      title: "Merge from the front",
      text: "Needs a temporary copy of nums1, or you overwrite values you haven't placed yet.",
    },
    {
      title: "Merge from the back",
      text: "The free space is at the end, so write the largest remaining value there and move backwards. Nothing gets overwritten early. O(m + n), O(1) space.",
    },
  ],
  complexity: { time: "O(m + n)", space: "O(1)" },
  solution: mergeSolution,
  fn: merge as Problem["fn"],
  trace: traceMerge as Problem["trace"],
  tests: [
    { args: [[1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3], expected: [1, 2, 2, 3, 5, 6] },
    { args: [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3], expected: [1, 2, 3, 4, 5, 6] },
    { args: [[1], 1, [], 0], expected: [1] },
    { args: [[0], 0, [1], 1], expected: [1] },
  ],
  starter: "function merge(nums1, m, nums2, n) {\n  \n  return nums1;\n}\n",
  mistakes: [
    "Merging from the front and overwriting nums1 values before they're placed.",
    "Stopping when i runs out: the rest of nums2 still has to be copied.",
    "Continuing when j runs out isn't needed: what's left of nums1 is already in place.",
  ],
  followUps: [
    "Merge k sorted arrays? A min-heap of the current heads: O(N log k).",
    "This is the merge step of merge sort.",
  ],
  sayIt:
    "The free space is at the end of nums1, so I merge backwards: pointers at the last real value of each array and at the last slot. The larger value goes in the slot. When nums2 runs out I can stop, because the rest of nums1 is already in place. O(m + n), in place.",
};

// ───────────────────────────── Container With Most Water ─────────────────────────────

const cwSolution = `function maxArea(height) {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    const area = Math.min(height[left], height[right]) * (right - left);
    best = Math.max(best, area);
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}`;

function maxArea(height: number[]): number {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    const area = Math.min(height[left], height[right]) * (right - left);
    best = Math.max(best, area);
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}

function traceCw(height: number[]): Frame[] {
  const L = (x: string) => lineOf(cwSolution, x);
  const f: Frame[] = [];
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  let bestPair: number[] = [];
  const view = (marked?: number[]) => [
    {
      label: "height",
      items: height,
      pointers: { left, right },
      done: [...range(left), ...range(height.length).filter((k) => k > right)],
      marked,
    },
  ];
  f.push({
    line: L("let best"),
    note: "Start with the widest container: the two ends.",
    arrays: view(),
    vars: { best: "0" },
  });
  while (left < right) {
    const area = Math.min(height[left], height[right]) * (right - left);
    if (area > best) bestPair = [left, right];
    best = Math.max(best, area);
    f.push({
      line: L("best = Math.max"),
      note: `min(${height[left]}, ${height[right]}) × width ${right - left} = ${area}${area === best ? " (the best so far)" : ""}.`,
      arrays: view([left, right]),
      vars: { area: String(area), best: String(best) },
    });
    if (height[left] < height[right]) {
      f.push({
        line: L("if (height[left] < height[right]) left++"),
        note: `The left wall (${height[left]}) is shorter, so it limits the height. Any narrower container using it can only be worse: move left.`,
        arrays: view(),
        vars: { best: String(best) },
      });
      left++;
    } else {
      f.push({
        line: L("else right--"),
        note: `The right wall (${height[right]}) is shorter or equal: move right.`,
        arrays: view(),
        vars: { best: String(best) },
      });
      right--;
    }
  }
  f.push({
    line: L("return best"),
    note: `The largest area is ${best}.`,
    arrays: [{ label: "height", items: height, done: range(height.length), marked: bestPair }],
    vars: { best: String(best) },
    result: String(best),
  });
  return f;
}

const containerProblem: Problem = {
  id: "container-with-most-water",
  title: "Container With Most Water",
  patternId: "two-pointers",
  difficulty: "medium",
  leetcode: { number: 11, slug: "container-with-most-water" },
  entry: "maxArea",
  statement:
    "height[i] is the height of a vertical line at position i. Pick two lines that, with the x-axis, hold the most water. Return that amount: the shorter height × the distance between them.",
  examples: [
    {
      args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]],
      input: "height = [1,8,6,2,5,4,8,3,7]",
      output: "49",
      explain: "lines at 1 and 8: min(8, 7) × 7",
    },
    { args: [[1, 1]], input: "height = [1,1]", output: "1" },
  ],
  constraints: ["2 ≤ height.length ≤ 10⁵"],
  approach: [
    { title: "Every pair", text: "Check all pairs: O(n²), too slow for 10⁵." },
    {
      title: "Shrink from the wider end",
      text: "Start with the widest pair. The shorter wall limits the area; keeping it while moving the other wall in only makes things narrower and never taller. So that shorter wall can be discarded: move it inward. O(n).",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: cwSolution,
  fn: maxArea as Problem["fn"],
  trace: traceCw as Problem["trace"],
  tests: [
    { args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49 },
    { args: [[1, 1]], expected: 1 },
    { args: [[4, 3, 2, 1, 4]], expected: 16 },
    { args: [[1, 2, 1]], expected: 2 },
  ],
  starter: "function maxArea(height) {\n  \n}\n",
  mistakes: [
    "Moving the taller wall: the area can never improve that way.",
    "Using the taller wall's height instead of the shorter one.",
    "Confusing this with Trapping Rain Water, which sums water over every position.",
  ],
  followUps: [
    "Why is it safe to discard the shorter wall? Every container it could still form is narrower and no taller, so none beats the one just measured.",
    "Trapping Rain Water (LeetCode 42): two pointers with running left and right maxima.",
  ],
  sayIt:
    "I start with the widest container, the two ends. The area is limited by the shorter wall, and any narrower container with that wall can't be bigger, so I move the shorter wall inward and keep the best area seen. Each step discards one line: O(n).",
};

// ───────────────────────────── 3Sum ─────────────────────────────

const threeSolution = `function threeSum(nums) {
  nums.sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let left = i + 1;
    let right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum === 0) {
        result.push([nums[i], nums[left], nums[right]]);
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
      } else if (sum < 0) {
        left++;
      } else {
        right--;
      }
    }
  }
  return result;
}`;

function threeSum(input: number[]): number[][] {
  const nums = [...input].sort((a, b) => a - b);
  const result: number[][] = [];
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let left = i + 1;
    let right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum === 0) {
        result.push([nums[i], nums[left], nums[right]]);
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
      } else if (sum < 0) {
        left++;
      } else {
        right--;
      }
    }
  }
  return result;
}

function traceThree(input: number[]): Frame[] {
  const L = (x: string) => lineOf(threeSolution, x);
  const nums = [...input].sort((a, b) => a - b);
  const f: Frame[] = [];
  const result: number[][] = [];
  const vars = () => ({ found: String(result.length) });
  f.push({
    line: L("nums.sort"),
    note: `Sort first (numerically): ${show(nums)}. Now duplicates sit together and two pointers work.`,
    arrays: [{ label: "nums", items: nums }],
    vars: vars(),
  });
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) {
      f.push({
        line: L("continue"),
        note: `${nums[i]} is the same as the previous anchor: skip it, or we'd repeat the same triplets.`,
        arrays: [{ label: "nums", items: nums, pointers: { i } }],
        vars: vars(),
      });
      continue;
    }
    let left = i + 1;
    let right = nums.length - 1;
    f.push({
      line: L("let right"),
      note: `Anchor ${nums[i]}: look for two numbers to its right that add up to ${-nums[i]}.`,
      arrays: [{ label: "nums", items: nums, pointers: { i, left, right }, done: range(i) }],
      vars: vars(),
    });
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      const arrays = [{ label: "nums", items: nums, pointers: { i, left, right }, done: range(i) }];
      if (sum === 0) {
        result.push([nums[i], nums[left], nums[right]]);
        f.push({
          line: L("result.push"),
          note: `${nums[i]} + ${nums[left]} + ${nums[right]} = 0: a triplet. Move both pointers, skipping repeats of ${nums[left]}.`,
          arrays: [{ ...arrays[0], marked: [i, left, right] }],
          vars: vars(),
        });
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
      } else if (sum < 0) {
        f.push({
          line: L("} else if (sum < 0)"),
          note: `Sum ${sum} is too small: move left up.`,
          arrays,
          vars: vars(),
        });
        left++;
      } else {
        f.push({
          line: L("} else {"),
          note: `Sum ${sum} is too big: move right down.`,
          arrays,
          vars: vars(),
        });
        right--;
      }
    }
  }
  f.push({
    line: L("return result"),
    note: `${result.length} unique triplet${result.length === 1 ? "" : "s"}.`,
    arrays: [{ label: "nums", items: nums, done: range(nums.length) }],
    vars: vars(),
    result: show(result),
  });
  return f;
}

const threeSumProblem: Problem = {
  id: "three-sum",
  title: "3Sum",
  patternId: "two-pointers",
  difficulty: "medium",
  leetcode: { number: 15, slug: "3sum" },
  entry: "threeSum",
  statement:
    "Return every unique triplet [a, b, c] from the array with a + b + c = 0. No duplicate triplets; the order of triplets doesn't matter.",
  examples: [
    {
      args: [[-1, 0, 1, 2, -1, -4]],
      input: "nums = [-1,0,1,2,-1,-4]",
      output: "[[-1, -1, 2], [-1, 0, 1]]",
    },
    { args: [[0, 0, 0, 0]], input: "nums = [0,0,0,0]", output: "[[0, 0, 0]]" },
  ],
  constraints: ["3 ≤ nums.length ≤ 3000"],
  approach: [
    {
      title: "Three loops",
      text: "Every triplet: O(n³), plus de-duplicating with a Set of sorted keys.",
    },
    {
      title: "Fix one, Two Sum the rest",
      text: "Sort. For each anchor nums[i], find pairs to its right summing to −nums[i] with two pointers (Two Sum II). O(n²) in total.",
    },
    {
      title: "Skip duplicates in place",
      text: "Because it's sorted, equal values are adjacent: skip a repeated anchor, and after a match skip repeated left values. No Set needed.",
    },
  ],
  complexity: { time: "O(n²)", space: "O(1) besides the output (the sort may use O(log n))" },
  solution: threeSolution,
  fn: threeSum as Problem["fn"],
  trace: traceThree as Problem["trace"],
  tests: [
    {
      args: [[-1, 0, 1, 2, -1, -4]],
      expected: [
        [-1, -1, 2],
        [-1, 0, 1],
      ],
      unordered: true,
    },
    { args: [[0, 1, 1]], expected: [], unordered: true },
    { args: [[0, 0, 0, 0]], expected: [[0, 0, 0]], unordered: true },
    {
      args: [[-2, 0, 1, 1, 2]],
      expected: [
        [-2, 0, 2],
        [-2, 1, 1],
      ],
      unordered: true,
    },
  ],
  starter: "function threeSum(nums) {\n  \n}\n",
  mistakes: [
    "nums.sort() without (a, b) => a - b sorts negatives wrongly as strings.",
    "Skipping duplicate anchors with nums[i] === nums[i + 1]: that skips valid triplets like [-1, -1, 2].",
    "Not skipping duplicates after a match, which produces repeated triplets.",
  ],
  followUps: [
    "3Sum Closest (LeetCode 16): track the sum nearest the target instead.",
    "4Sum: one more outer loop, O(n³).",
    "Early exit: if nums[i] > 0 after sorting, no triplet can sum to 0.",
  ],
  sayIt:
    "Sort, then for each anchor run Two Sum II on the part to its right with two pointers, looking for −anchor. Sorting puts duplicates together, so I skip a repeated anchor and, after a match, skip repeated left values. That keeps the triplets unique without a Set. O(n²).",
};

export const twoPointers: Pattern = {
  id: "two-pointers",
  title: "Two pointers",
  summary:
    "Two indices moving through the data so each step rules something out: from both ends towards the middle (sorted pairs, palindromes), or a slow writer behind a fast reader (in-place filtering). Turns many O(n²) scans into O(n) with O(1) space.",
  signals: [
    "The input is sorted (or sorting it first is fine) and you need a pair or triplet with a sum",
    "Compare from both ends: palindromes, reversing, containers",
    "Modify an array in place with O(1) space: remove, dedupe, move items",
    "Merge two sorted sequences",
  ],
  template: `// Both ends inward (sorted pair search)
let left = 0, right = nums.length - 1;
while (left < right) {
  const sum = nums[left] + nums[right];
  if (sum === target) return [left, right];
  if (sum < target) left++;
  else right--;
}

// Slow writer, fast reader (in-place filter)
let write = 0;
for (let read = 0; read < nums.length; read++) {
  if (keep(nums[read])) nums[write++] = nums[read];
}
return write;  // new length`,
  gotchas: [
    "Sort numbers with (a, b) => a - b; the default sort is by string.",
    "while (left < right), not <=, unless an element may pair with itself.",
    "Inner skipping loops also need left < right, or they run off the end.",
    "Sorting loses original indices: keep [value, index] pairs if you need them.",
  ],
  problems: [
    validPalindromeProblem,
    twoSumIIProblem,
    removeDuplicatesSortedProblem,
    squaresProblem,
    mergeProblem,
    containerProblem,
    threeSumProblem,
  ],
  related: [
    { patternId: "basics", problemId: "move-zeroes", title: "Move Zeroes (read/write pointers)" },
    { patternId: "basics", problemId: "reverse-string", title: "Reverse a string" },
    { patternId: "basics", problemId: "palindrome-string", title: "Is the string a palindrome?" },
  ],
};
