import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";

const q = (s: string) => JSON.stringify(s);
const mapEntries = (m: Map<string | number, number>) =>
  [...m].map(([k, v]) => [typeof k === "string" ? q(k) : String(k), String(v)] as [string, string]);
const setEntries = (s: Set<string | number>) =>
  [...s].map((k) => [typeof k === "string" ? q(k) : String(k), ""] as [string, string]);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ───────────────────────────── Valid Anagram ─────────────────────────────

const anagramSolution = `function isAnagram(s, t) {
  if (s.length !== t.length) return false;
  const count = new Map();
  for (const ch of s) {
    count.set(ch, (count.get(ch) || 0) + 1);
  }
  for (const ch of t) {
    if (!count.get(ch)) return false;
    count.set(ch, count.get(ch) - 1);
  }
  return true;
}`;

function isAnagram(s: string, t: string): boolean {
  if (s.length !== t.length) return false;
  const count = new Map<string, number>();
  for (const ch of s) count.set(ch, (count.get(ch) || 0) + 1);
  for (const ch of t) {
    if (!count.get(ch)) return false;
    count.set(ch, count.get(ch)! - 1);
  }
  return true;
}

function traceAnagram(s: string, t: string): Frame[] {
  const f: Frame[] = [];
  const count = new Map<string, number>();
  const view = (i?: number, j?: number) => [
    {
      label: "s",
      items: [...s],
      pointers: i === undefined ? undefined : { ch: i },
      done: range(i === undefined ? (j === undefined ? 0 : s.length) : i),
    },
    {
      label: "t",
      items: [...t],
      pointers: j === undefined ? undefined : { ch: j },
      done: range(j ?? 0),
    },
  ];
  const store = (highlight?: string) => ({
    kind: "map" as const,
    label: "count",
    entries: mapEntries(count),
    highlight: highlight && q(highlight),
  });
  f.push({ line: 2, note: `Lengths ${s.length} and ${t.length}.`, arrays: view() });
  if (s.length !== t.length) {
    f.push({
      line: 2,
      note: "Different lengths can't be anagrams.",
      arrays: view(),
      result: "false",
    });
    return f;
  }
  f.push({ line: 3, note: "Count each character of s.", arrays: view(), store: store() });
  [...s].forEach((ch, i) => {
    count.set(ch, (count.get(ch) || 0) + 1);
    f.push({
      line: 5,
      note: `"${ch}" seen ${count.get(ch)} time${count.get(ch) === 1 ? "" : "s"}.`,
      arrays: view(i),
      store: store(ch),
    });
  });
  for (let j = 0; j < t.length; j++) {
    const ch = t[j];
    if (!count.get(ch)) {
      f.push({
        line: 8,
        note: `t has a "${ch}" that s doesn't have left over, so they're not anagrams.`,
        arrays: view(undefined, j),
        store: store(ch),
        result: "false",
      });
      return f;
    }
    count.set(ch, count.get(ch)! - 1);
    f.push({
      line: 9,
      note: `Use up one "${ch}": ${count.get(ch)} left.`,
      arrays: view(undefined, j),
      store: store(ch),
    });
  }
  f.push({
    line: 11,
    note: "Every character of t matched one in s.",
    arrays: view(undefined, t.length),
    store: store(),
    result: "true",
  });
  return f;
}

const validAnagram: Problem = {
  id: "valid-anagram",
  title: "Valid Anagram",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 242, slug: "valid-anagram" },
  entry: "isAnagram",
  statement:
    "Given two strings s and t, return true if t uses exactly the same letters as s, the same number of times each, just in a different order. Otherwise return false.",
  examples: [
    { args: ["anagram", "nagaram"], input: 's = "anagram", t = "nagaram"', output: "true" },
    {
      args: ["rat", "car"],
      input: 's = "rat", t = "car"',
      output: "false",
      explain: "t has a c, s has a t.",
    },
    { args: ["aab", "aac"], input: 's = "aab", t = "aac"', output: "false" },
  ],
  constraints: ["1 ≤ s.length, t.length ≤ 5 × 10⁴", "s and t contain lowercase English letters"],
  approach: [
    {
      title: "Sort both",
      text: "Sort the characters of each string and compare. Simple, but sorting costs O(n log n).",
    },
    {
      title: "Count instead of sorting",
      text: "Anagrams have identical character counts. Count each character of s in a Map, then walk t and use the counts up. If t needs a character that has run out, they differ.",
    },
    {
      title: "Check the lengths first",
      text: "If the lengths differ, return false straight away. With equal lengths, if t never runs out of a character, every count ends at zero, so there's no need to check the map at the end.",
    },
  ],
  complexity: { time: "O(n)", space: "O(k) for k distinct characters; O(1) for a fixed alphabet" },
  solution: anagramSolution,
  fn: isAnagram as Problem["fn"],
  trace: traceAnagram as Problem["trace"],
  tests: [
    { args: ["anagram", "nagaram"], expected: true },
    { args: ["rat", "car"], expected: false },
    { args: ["aab", "aac"], expected: false },
    { args: ["a", "ab"], expected: false },
    { args: ["aacc", "ccac"], expected: false },
    { args: ["listen", "silent"], expected: true },
    { args: ["x", "x"], expected: true },
  ],
  starter: "function isAnagram(s, t) {\n  \n}\n",
  yours: {
    verdict: "correct",
    code: `var isAnagram = function(s, t) {
    if(s.length !== t.length) {
        return false;
    }
    let map = new Map();
    for(const char of s) {
        console.log(char)
        map.set(char, (map.get(char) || 0) + 1)
    }
    for(const char of t) {
        if (!map.has(char)) {
            return false;
        }
        let count = map.get(char) - 1
        if(count> 0) {
            map.set(char, map.get(char) - 1);
        } else {
            map.delete(char)
        }
    }
    return map.size === 0;
};`,
    review: [
      "Correct, O(n) time.",
      "Remove the console.log inside the loop: leftover logging looks careless in an interview.",
      "You compute count but don't use it: map.set(char, count) reads better.",
      "With equal lengths, map.size === 0 is always true at the end, so return true is enough.",
    ],
  },
  mistakes: [
    "Forgetting the length check, then returning true when t is a subset of s.",
    "Using an object without handling a missing key: undefined - 1 is NaN.",
  ],
  followUps: [
    "Only lowercase letters? Use an array of 26 counts: faster and O(1) space.",
    "Unicode input? A Map handles any character; an array of 26 doesn't.",
  ],
  sayIt:
    "Anagrams have the same character counts, so I'll count s in a hash map and decrement while walking t. If a count would go negative, or the lengths differ, it's not an anagram. That's O(n) time and O(k) space.",
};

// ───────────────────────────── Two Sum ─────────────────────────────

const twoSumSolution = `function twoSum(nums, target) {
  const seen = new Map(); // value -> index
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return [];
}`;

function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need)!, i];
    seen.set(nums[i], i);
  }
  return [];
}

function traceTwoSum(nums: number[], target: number): Frame[] {
  const f: Frame[] = [];
  const seen = new Map<number, number>();
  const store = (h?: number) => ({
    kind: "map" as const,
    label: "seen (value → index)",
    entries: mapEntries(seen),
    highlight: h === undefined ? undefined : String(h),
  });
  f.push({
    line: 2,
    note: `Find two numbers that add up to ${target}. Remember each number's index as we go.`,
    arrays: [{ label: "nums", items: nums }],
    store: store(),
  });
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    f.push({
      line: 4,
      note: `${nums[i]} needs a partner of ${target} − ${nums[i]} = ${need}.`,
      arrays,
      store: store(),
      vars: { i: String(i), need: String(need) },
    });
    if (seen.has(need)) {
      const j = seen.get(need)!;
      f.push({
        line: 5,
        note: `${need} was seen at index ${j}. Found the pair.`,
        arrays: [{ ...arrays[0], marked: [j, i] }],
        store: store(need),
        vars: { i: String(i), need: String(need) },
        result: `[${j}, ${i}]`,
      });
      return f;
    }
    seen.set(nums[i], i);
    f.push({
      line: 6,
      note: `${need} not seen yet. Remember ${nums[i]} at index ${i}.`,
      arrays,
      store: store(nums[i]),
      vars: { i: String(i), need: String(need) },
    });
  }
  f.push({
    line: 8,
    note: "No pair adds up to the target.",
    arrays: [{ label: "nums", items: nums }],
    store: store(),
    result: "[]",
  });
  return f;
}

const twoSumProblem: Problem = {
  id: "two-sum",
  title: "Two Sum",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 1, slug: "two-sum" },
  entry: "twoSum",
  statement:
    "Given an array of numbers and a target, return the indices of the two different elements that add up to the target. There's exactly one answer, and you can return the indices in either order.",
  examples: [
    {
      args: [[2, 7, 11, 15], 9],
      input: "nums = [2,7,11,15], target = 9",
      output: "[0, 1]",
      explain: "2 + 7 = 9",
    },
    { args: [[3, 2, 4], 6], input: "nums = [3,2,4], target = 6", output: "[1, 2]" },
    { args: [[3, 3], 6], input: "nums = [3,3], target = 6", output: "[0, 1]" },
  ],
  constraints: ["2 ≤ nums.length ≤ 10⁴", "Exactly one valid answer"],
  approach: [
    {
      title: "Try every pair",
      text: "Two nested loops check every pair: O(n²), too slow for 10⁴ elements.",
    },
    {
      title: "Look up the complement",
      text: "For each number x, the partner you need is target − x. If you've stored every number seen so far in a Map (value → index), checking for the partner is O(1).",
    },
    {
      title: "Check before you store",
      text: "Look for the partner before adding the current number, so a number never pairs with itself (target 6 with a single 3).",
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: twoSumSolution,
  fn: twoSum as Problem["fn"],
  trace: traceTwoSum as Problem["trace"],
  tests: [
    { args: [[2, 7, 11, 15], 9], expected: [0, 1], unordered: true },
    { args: [[3, 2, 4], 6], expected: [1, 2], unordered: true },
    { args: [[3, 3], 6], expected: [0, 1], unordered: true },
    { args: [[-1, -2, -3, -4, -5], -8], expected: [2, 4], unordered: true },
    { args: [[0, 4, 3, 0], 0], expected: [0, 3], unordered: true },
  ],
  starter: "function twoSum(nums, target) {\n  \n}\n",
  yours: {
    verdict: "correct",
    code: `var twoSum = function(nums, target) {
    let seen = new Map();
    for (let i=0; i<nums.length; i++) {
        const diff = target - nums[i];
        if(seen.has(diff)) {
            return [seen.get(diff), i];
        }
        seen.set(nums[i], i)
    }
    return
};`,
    review: [
      "Correct and optimal, O(n).",
      "Checking seen before adding nums[i] is exactly right: it stops a number pairing with itself.",
      "The bare return at the end gives undefined; return [] keeps the return type consistent.",
    ],
  },
  mistakes: [
    "Storing first and then checking, which pairs an element with itself.",
    "Returning the values instead of the indices.",
    "Sorting first with two pointers loses the original indices unless you keep them.",
  ],
  followUps: [
    "Input already sorted? Two pointers from both ends: O(n) time, O(1) space.",
    "Return all pairs, or count them? Watch for duplicates.",
  ],
  sayIt:
    "For each number I need target minus it. I'll keep a map from value to index of everything seen so far, check for the complement first, then store the current number. One pass, O(n) time and space.",
};

// ───────────────────────────── Contains Duplicate ─────────────────────────────

const dupSolution = `function containsDuplicate(nums) {
  const seen = new Set();
  for (const n of nums) {
    if (seen.has(n)) return true;
    seen.add(n);
  }
  return false;
}`;

function containsDuplicate(nums: number[]): boolean {
  const seen = new Set<number>();
  for (const n of nums) {
    if (seen.has(n)) return true;
    seen.add(n);
  }
  return false;
}

function traceDup(nums: number[]): Frame[] {
  const f: Frame[] = [];
  const seen = new Set<number>();
  const store = (h?: number) => ({
    kind: "set" as const,
    label: "seen",
    entries: setEntries(seen),
    highlight: h === undefined ? undefined : String(h),
  });
  f.push({
    line: 2,
    note: "Keep a set of numbers seen so far.",
    arrays: [{ label: "nums", items: nums }],
    store: store(),
  });
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    if (seen.has(n)) {
      const first = nums.indexOf(n);
      f.push({
        line: 4,
        note: `${n} is already in the set: a duplicate.`,
        arrays: [{ ...arrays[0], marked: [first, i] }],
        store: store(n),
        result: "true",
      });
      return f;
    }
    f.push({ line: 4, note: `${n} not seen before.`, arrays, store: store() });
    seen.add(n);
    f.push({ line: 5, note: `Add ${n} to the set.`, arrays, store: store(n) });
  }
  f.push({
    line: 7,
    note: "Every number was new.",
    arrays: [{ label: "nums", items: nums, done: range(nums.length) }],
    store: store(),
    result: "false",
  });
  return f;
}

const containsDuplicateProblem: Problem = {
  id: "contains-duplicate",
  title: "Contains Duplicate",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 217, slug: "contains-duplicate" },
  entry: "containsDuplicate",
  statement:
    "Given an array of numbers, return true if any value appears at least twice, and false if every value is distinct.",
  examples: [
    { args: [[1, 2, 3, 1]], input: "nums = [1,2,3,1]", output: "true" },
    { args: [[1, 2, 3, 4]], input: "nums = [1,2,3,4]", output: "false" },
    { args: [[1, 1, 1, 3, 3, 4]], input: "nums = [1,1,1,3,3,4]", output: "true" },
  ],
  constraints: ["1 ≤ nums.length ≤ 10⁵"],
  approach: [
    { title: "Compare every pair", text: "Nested loops: O(n²)." },
    {
      title: "Sort",
      text: "After sorting, duplicates sit next to each other: O(n log n), and it changes the input.",
    },
    {
      title: "Remember what you've seen",
      text: "Keep a Set. If the current number is already in it, you've found a duplicate and can stop early.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: dupSolution,
  fn: containsDuplicate as Problem["fn"],
  trace: traceDup as Problem["trace"],
  tests: [
    { args: [[1, 2, 3, 1]], expected: true },
    { args: [[1, 2, 3, 4]], expected: false },
    { args: [[1, 1, 1, 3, 3, 4]], expected: true },
    { args: [[7]], expected: false },
    { args: [[-1, 0, -1]], expected: true },
  ],
  starter: "function containsDuplicate(nums) {\n  \n}\n",
  yours: {
    verdict: "correct",
    code: `var containsDuplicate = function(nums) {
    let seen = new Set();
    for (const num of nums) {
        if(seen.has(num)) {
            return true;
        }
        seen.add(num);
    }
    return false
};`,
    review: [
      "Correct and optimal, and it stops at the first duplicate.",
      "Worth mentioning: new Set(nums).size !== nums.length is a one-liner, but always reads the whole array.",
    ],
  },
  mistakes: ["Using an array and includes() for the seen list, which makes it O(n²)."],
  followUps: [
    "Duplicate within k positions (Contains Duplicate II)? Keep a Map of value → last index, or a sliding window Set of size k.",
    "Memory is tight? Sort in place for O(1) extra space at O(n log n).",
  ],
  sayIt:
    "I'll keep a set of values seen so far; if I meet one that's already in it, there's a duplicate. O(n) time and space, with an early exit.",
};

// ───────────────────────────── First Unique Character ─────────────────────────────

const uniqSolution = `function firstUniqChar(s) {
  const count = new Map();
  for (const ch of s) {
    count.set(ch, (count.get(ch) || 0) + 1);
  }
  for (let i = 0; i < s.length; i++) {
    if (count.get(s[i]) === 1) return i;
  }
  return -1;
}`;

function firstUniqChar(s: string): number {
  const count = new Map<string, number>();
  for (const ch of s) count.set(ch, (count.get(ch) || 0) + 1);
  for (let i = 0; i < s.length; i++) if (count.get(s[i]) === 1) return i;
  return -1;
}

function traceUniq(s: string): Frame[] {
  const f: Frame[] = [];
  const count = new Map<string, number>();
  const store = (h?: string) => ({
    kind: "map" as const,
    label: "count",
    entries: mapEntries(count),
    highlight: h && q(h),
  });
  f.push({
    line: 2,
    note: "First pass: count every character.",
    arrays: [{ label: "s", items: [...s] }],
    store: store(),
  });
  [...s].forEach((ch, i) => {
    count.set(ch, (count.get(ch) || 0) + 1);
    f.push({
      line: 4,
      note: `"${ch}" count is now ${count.get(ch)}.`,
      arrays: [{ label: "s", items: [...s], pointers: { ch: i }, done: range(i) }],
      store: store(ch),
    });
  });
  for (let i = 0; i < s.length; i++) {
    const c = count.get(s[i])!;
    const arrays = [{ label: "s", items: [...s], pointers: { i }, done: range(i) }];
    if (c === 1) {
      f.push({
        line: 7,
        note: `"${s[i]}" appears once: index ${i} is the answer.`,
        arrays: [{ ...arrays[0], marked: [i] }],
        store: store(s[i]),
        result: String(i),
      });
      return f;
    }
    f.push({
      line: 7,
      note: `Second pass: "${s[i]}" appears ${c} times, keep going.`,
      arrays,
      store: store(s[i]),
    });
  }
  f.push({
    line: 9,
    note: "No character appears exactly once.",
    arrays: [{ label: "s", items: [...s], done: range(s.length) }],
    store: store(),
    result: "-1",
  });
  return f;
}

const firstUnique: Problem = {
  id: "first-unique-character",
  title: "First Unique Character in a String",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 387, slug: "first-unique-character-in-a-string" },
  entry: "firstUniqChar",
  statement:
    "Given a string, return the index of the first character that appears only once. If there isn't one, return −1.",
  examples: [
    { args: ["leetcode"], input: 's = "leetcode"', output: "0" },
    { args: ["loveleetcode"], input: 's = "loveleetcode"', output: "2" },
    { args: ["aabbc"], input: 's = "aabbc"', output: "4" },
    { args: ["aabb"], input: 's = "aabb"', output: "-1" },
  ],
  constraints: ["1 ≤ s.length ≤ 10⁵", "Lowercase English letters"],
  approach: [
    {
      title: "Check each character against the rest",
      text: "For each index, scan the whole string to see if it repeats: O(n²).",
    },
    {
      title: "Count, then scan",
      text: "One pass counts every character in a Map. A second pass over the string, in order, returns the first index whose count is 1. The order comes from the string, not the map.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1): at most 26 keys" },
  solution: uniqSolution,
  fn: firstUniqChar as Problem["fn"],
  trace: traceUniq as Problem["trace"],
  tests: [
    { args: ["leetcode"], expected: 0 },
    { args: ["loveleetcode"], expected: 2 },
    { args: ["aabbc"], expected: 4 },
    { args: ["aabb"], expected: -1 },
    { args: ["z"], expected: 0 },
  ],
  starter: "function firstUniqChar(s) {\n  \n}\n",
  yours: {
    verdict: "correct",
    code: `var firstUniqChar = function(s) {
     let map = new Map();

    for(let i = 0; i < s.length; i++) {
        map.set(s[i], (map.get(s[i]) || 0) + 1);
    }

    for(let i = 0; i < s.length; i++) {
        if(map.get(s[i]) === 1) {
            return i;
        }
    }

    return -1;
};`,
    review: [
      "Correct: the standard two-pass solution.",
      "O(n) time, and O(1) space because the alphabet has a fixed size. Say that out loud.",
    ],
  },
  mistakes: [
    "Returning the character instead of its index.",
    "Scanning the map for the first count of 1 instead of the string.",
  ],
  followUps: [
    "A stream of characters, answering after each one? Keep counts plus a queue of candidates, popping ones that repeat.",
  ],
  sayIt:
    "Two passes: count every character in a hash map, then walk the string in order and return the first index with count 1. O(n) time, constant space for a fixed alphabet.",
};

// ───────────────────────────── Intersection of Two Arrays ─────────────────────────────

const interSolution = `function intersection(nums1, nums2) {
  const inSecond = new Set(nums2);
  const result = new Set();
  for (const n of nums1) {
    if (inSecond.has(n)) result.add(n);
  }
  return [...result];
}`;

function intersection(nums1: number[], nums2: number[]): number[] {
  const inSecond = new Set(nums2);
  const result = new Set<number>();
  for (const n of nums1) if (inSecond.has(n)) result.add(n);
  return [...result];
}

function traceInter(nums1: number[], nums2: number[]): Frame[] {
  const f: Frame[] = [];
  const inSecond = new Set(nums2);
  const result = new Set<number>();
  const base = (i?: number) => [
    {
      label: "nums1",
      items: nums1,
      pointers: i === undefined ? undefined : { n: i },
      done: range(i ?? 0),
    },
    { label: "nums2", items: nums2 },
  ];
  const sets = () => ({
    inSecond: `{${[...inSecond].join(", ")}}`,
    result: `{${[...result].join(", ")}}`,
  });
  f.push({
    line: 2,
    note: "Put nums2 in a set so each lookup is O(1).",
    arrays: base(),
    store: { kind: "set", label: "inSecond", entries: setEntries(inSecond) },
  });
  f.push({
    line: 3,
    note: "Collect matches in a set, so each value appears once.",
    arrays: base(),
    store: { kind: "set", label: "result", entries: [] },
    vars: sets(),
  });
  nums1.forEach((n, i) => {
    const hit = inSecond.has(n);
    const fresh = hit && !result.has(n);
    if (hit) result.add(n);
    f.push({
      line: 5,
      note: hit
        ? fresh
          ? `${n} is in nums2: add it.`
          : `${n} is in nums2 but already in the result.`
        : `${n} isn't in nums2.`,
      arrays: base(i),
      store: {
        kind: "set",
        label: "result",
        entries: setEntries(result),
        highlight: hit ? String(n) : undefined,
      },
      vars: sets(),
    });
  });
  f.push({
    line: 7,
    note: "Convert the result set to an array.",
    arrays: base(nums1.length),
    store: { kind: "set", label: "result", entries: setEntries(result) },
    vars: sets(),
    result: `[${[...result].join(", ")}]`,
  });
  return f;
}

const intersectionProblem: Problem = {
  id: "intersection-of-two-arrays",
  title: "Intersection of Two Arrays",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 349, slug: "intersection-of-two-arrays" },
  entry: "intersection",
  statement:
    "Given two arrays, return an array of the values that appear in both. Each value appears once in the result, in any order.",
  examples: [
    {
      args: [
        [1, 2, 2, 1],
        [2, 2],
      ],
      input: "nums1 = [1,2,2,1], nums2 = [2,2]",
      output: "[2]",
    },
    {
      args: [
        [4, 9, 5],
        [9, 4, 9, 8, 4],
      ],
      input: "nums1 = [4,9,5], nums2 = [9,4,9,8,4]",
      output: "[4, 9] (any order)",
    },
  ],
  constraints: ["1 ≤ nums1.length, nums2.length ≤ 1000"],
  approach: [
    {
      title: "Search the other array",
      text: "For each value in nums1, scan nums2 (includes): O(n × m).",
    },
    {
      title: "Hash one side",
      text: "Put nums2 in a Set, then check each value of nums1 against it in O(1). Collect matches in another Set to drop duplicates, and return it as an array.",
    },
  ],
  complexity: { time: "O(n + m)", space: "O(n + m)" },
  solution: interSolution,
  fn: intersection as Problem["fn"],
  trace: traceInter as Problem["trace"],
  tests: [
    {
      args: [
        [1, 2, 2, 1],
        [2, 2],
      ],
      expected: [2],
      unordered: true,
    },
    {
      args: [
        [4, 9, 5],
        [9, 4, 9, 8, 4],
      ],
      expected: [9, 4],
      unordered: true,
    },
    {
      args: [
        [1, 2, 3],
        [4, 5, 6],
      ],
      expected: [],
      unordered: true,
    },
    { args: [[1, 1, 1], [1]], expected: [1], unordered: true },
  ],
  starter: "function intersection(nums1, nums2) {\n  \n}\n",
  yours: {
    verdict: "bug",
    code: `var intersection = function(nums1, nums2) {
    const result = new Set();
    for(let i=0; i<nums1.length; i++) {
        console.log(nums2.includes(nums1[i]))
        if(nums2.includes(nums1[i])) {
            result.add(nums1[i])
        }
    }
    return result
};`,
    review: [
      "Returns a Set, but an array is expected: return [...result]. Run the tests below with your solution to see them fail.",
      "nums2.includes() scans nums2 for every element of nums1, so it's O(n × m). Put nums2 in a Set first to make it O(n + m).",
      "Remove the console.log inside the loop.",
    ],
  },
  mistakes: [
    "Returning the Set itself.",
    "Using includes() on an array inside a loop: hidden O(n) per lookup.",
  ],
  followUps: [
    "Keep duplicates as many times as they appear in both (Intersection II)? Count one array in a Map and decrement.",
    "Both arrays sorted? Two pointers, O(1) extra space.",
    "nums2 too big for memory? Sort and stream it, or hash nums1 instead if it's smaller.",
  ],
  sayIt:
    "I'll hash nums2 into a set for O(1) lookups, then keep each value of nums1 that's in it, using a set for the result to avoid duplicates. O(n + m) time.",
};

// ───────────────────────────── Length of Last Word ─────────────────────────────

const lastWordSolution = `function lengthOfLastWord(s) {
  let i = s.length - 1;
  while (i >= 0 && s[i] === " ") i--;
  let length = 0;
  while (i >= 0 && s[i] !== " ") {
    length++;
    i--;
  }
  return length;
}`;

function lengthOfLastWord(s: string): number {
  let i = s.length - 1;
  while (i >= 0 && s[i] === " ") i--;
  let length = 0;
  while (i >= 0 && s[i] !== " ") {
    length++;
    i--;
  }
  return length;
}

function traceLastWord(s: string): Frame[] {
  const f: Frame[] = [];
  const items = [...s].map((c) => (c === " " ? "␣" : c));
  const view = (i: number, marked: number[] = []) => [
    { label: "s", items, pointers: (i >= 0 ? { i } : {}) as Record<string, number>, marked },
  ];
  let i = s.length - 1;
  f.push({
    line: 2,
    note: "Start at the end of the string.",
    arrays: view(i),
    vars: { i: String(i) },
  });
  while (i >= 0 && s[i] === " ") {
    i--;
    f.push({ line: 3, note: "Skip a trailing space.", arrays: view(i), vars: { i: String(i) } });
  }
  let length = 0;
  const word: number[] = [];
  f.push({
    line: 4,
    note: "Now count letters until the next space.",
    arrays: view(i),
    vars: { i: String(i), length: "0" },
  });
  while (i >= 0 && s[i] !== " ") {
    length++;
    word.push(i);
    i--;
    f.push({
      line: 6,
      note: `"${s[i + 1]}" is part of the last word.`,
      arrays: view(i, [...word]),
      vars: { i: String(i), length: String(length) },
    });
  }
  f.push({
    line: 9,
    note: i >= 0 ? "Hit a space: the word is done." : "Reached the start of the string.",
    arrays: view(i, word),
    vars: { i: String(i), length: String(length) },
    result: String(length),
  });
  return f;
}

const lengthOfLastWordProblem: Problem = {
  id: "length-of-last-word",
  title: "Length of Last Word",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 58, slug: "length-of-last-word" },
  entry: "lengthOfLastWord",
  statement:
    "Given a string of words separated by spaces, return the length of the last word. There may be extra spaces anywhere, including at the end.",
  examples: [
    { args: ["Hello World"], input: 's = "Hello World"', output: "5" },
    {
      args: ["   fly me   to   the moon  "],
      input: 's = "   fly me   to   the moon  "',
      output: "4",
    },
    { args: ["luffy is still joyboy"], input: 's = "luffy is still joyboy"', output: "6" },
  ],
  constraints: ["1 ≤ s.length ≤ 10⁴", "At least one word"],
  approach: [
    {
      title: "Trim and split",
      text: 's.trim().split(" ") and take the last piece. Correct and readable, but it builds an array of every word: O(n) extra space.',
    },
    {
      title: "Scan from the end",
      text: "Not really a hashing problem: it's a string warm-up. Walk back from the end, skip trailing spaces, then count letters until the next space. O(1) extra space and it only reads the last word.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: lastWordSolution,
  fn: lengthOfLastWord as Problem["fn"],
  trace: traceLastWord as Problem["trace"],
  tests: [
    { args: ["Hello World"], expected: 5 },
    { args: ["   fly me   to   the moon  "], expected: 4 },
    { args: ["luffy is still joyboy"], expected: 6 },
    { args: ["a"], expected: 1 },
    { args: ["a   "], expected: 1 },
  ],
  starter: "function lengthOfLastWord(s) {\n  \n}\n",
  yours: {
    verdict: "works",
    code: `var lengthOfLastWord = function(s) {
    const str = s.trim().split(" ");
    return str[str.length-1].length
};`,
    review: [
      "Correct: trimming first means the last piece is never empty, even with several spaces between words.",
      'It creates an array of every word, so expect the follow-up "do it in O(1) space": scan from the end instead.',
    ],
  },
  mistakes: ["Splitting without trimming, so trailing spaces leave an empty last piece."],
  followUps: ["Return the last word itself? Same scan, then slice(i + 1, end)."],
  sayIt:
    "I'll scan from the end: skip trailing spaces, then count characters until I hit a space or the start. O(n) time, O(1) space.",
};

// ───────────────────────────── Majority Element ─────────────────────────────

const majoritySolution = `function majorityElement(nums) {
  const count = new Map();
  for (const n of nums) {
    count.set(n, (count.get(n) || 0) + 1);
    if (count.get(n) > nums.length / 2) return n;
  }
}`;

function majorityElement(nums: number[]): number | undefined {
  const count = new Map<number, number>();
  for (const n of nums) {
    count.set(n, (count.get(n) || 0) + 1);
    if (count.get(n)! > nums.length / 2) return n;
  }
  return undefined;
}

function traceMajority(nums: number[]): Frame[] {
  const f: Frame[] = [];
  const count = new Map<number, number>();
  const half = nums.length / 2;
  const store = (h?: number) => ({
    kind: "map" as const,
    label: "count",
    entries: mapEntries(count),
    highlight: h === undefined ? undefined : String(h),
  });
  f.push({
    line: 2,
    note: `The majority element appears more than ${half} times (half of ${nums.length}).`,
    arrays: [{ label: "nums", items: nums }],
    store: store(),
  });
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    count.set(n, (count.get(n) || 0) + 1);
    const c = count.get(n)!;
    const arrays = [{ label: "nums", items: nums, pointers: { i }, done: range(i) }];
    f.push({
      line: 4,
      note: `${n} has been seen ${c} time${c === 1 ? "" : "s"}.`,
      arrays,
      store: store(n),
      vars: { "n / 2": String(half) },
    });
    if (c > half) {
      const where = nums.map((x, j) => (x === n && j <= i ? j : -1)).filter((j) => j >= 0);
      f.push({
        line: 5,
        note: `${c} > ${half}: ${n} is the majority. Stop early.`,
        arrays: [{ ...arrays[0], marked: where }],
        store: store(n),
        vars: { "n / 2": String(half) },
        result: String(n),
      });
      return f;
    }
    f.push({
      line: 5,
      note: `${c} isn't more than ${half} yet.`,
      arrays,
      store: store(n),
      vars: { "n / 2": String(half) },
    });
  }
  return f;
}

const majorityElementProblem: Problem = {
  id: "majority-element",
  title: "Majority Element",
  patternId: "hashing",
  difficulty: "easy",
  leetcode: { number: 169, slug: "majority-element" },
  entry: "majorityElement",
  statement:
    "Given an array of n numbers, return the value that appears more than n / 2 times. You can assume such a value always exists.",
  examples: [
    { args: [[3, 2, 3]], input: "nums = [3,2,3]", output: "3" },
    { args: [[2, 2, 1, 1, 1, 2, 2]], input: "nums = [2,2,1,1,1,2,2]", output: "2" },
  ],
  constraints: ["1 ≤ n ≤ 5 × 10⁴", "A majority element always exists"],
  approach: [
    {
      title: "Count every value against every other",
      text: "For each value, count it with an inner loop: O(n²).",
    },
    {
      title: "Sort",
      text: "After sorting, the majority element always sits at index n / 2: O(n log n).",
    },
    {
      title: "Count in a Map, stop early",
      text: "Count as you go. The moment a count goes above n / 2, that value is the answer: no need to finish the loop or track the maximum.",
    },
    {
      title: "Boyer–Moore voting (O(1) space)",
      text: "Keep a candidate and a counter. A matching value adds 1, anything else subtracts 1, and when the counter hits 0 the next value becomes the candidate. The majority outnumbers everything else combined, so it's the candidate at the end.",
    },
  ],
  complexity: { time: "O(n)", space: "O(n) with a Map; O(1) with Boyer–Moore" },
  solution: majoritySolution,
  fn: majorityElement as Problem["fn"],
  trace: traceMajority as Problem["trace"],
  tests: [
    { args: [[3, 2, 3]], expected: 3 },
    { args: [[2, 2, 1, 1, 1, 2, 2]], expected: 2 },
    { args: [[1]], expected: 1 },
    { args: [[6, 5, 5]], expected: 5 },
    { args: [[-1, -1, 2]], expected: -1 },
    { args: [[4, 4, 4, 7, 7]], expected: 4 },
  ],
  starter: "function majorityElement(nums) {\n  \n}\n",
  yours: {
    verdict: "bug",
    code: `var majorityElement = function(nums) {
    let map = new Map();
    let maxCount = 0;
    let maxValue;

    for(let i=0; i<nums.length; i++) {
        map.set(nums[i], (map.get(nums[i]) || 0) + 1)
        if(map.get(nums[i])>maxCount) {
            maxCount = map.get(nums[i]);
            maxValue = nums[i]
        }
    }
    console.log("map=", map);
    return {[maxValue]: maxCount}
};`,
    review: [
      "The counting is right, but it returns an object like {2: 4} instead of the value 2: return maxValue.",
      "A majority appears more than n / 2 times, so you can return as soon as a count passes nums.length / 2. Tracking maxCount isn't needed.",
      "Remove the console.log.",
      'Expect the follow-up "O(1) space?": that\'s Boyer–Moore voting (see Approach).',
    ],
  },
  mistakes: [
    "Returning the count, or a {value: count} object, instead of the value.",
    "Using >= n / 2 instead of > n / 2.",
  ],
  followUps: [
    "O(1) space? Boyer–Moore: let cand, cnt = 0; for (const n of nums) { if (cnt === 0) cand = n; cnt += n === cand ? 1 : -1; } return cand;",
    "No guarantee a majority exists? Run Boyer–Moore, then count the candidate once more to confirm.",
    "All values appearing more than n / 3 times (Majority Element II)? Boyer–Moore with two candidates.",
  ],
  sayIt:
    "I'll count occurrences in a hash map and return as soon as a count exceeds n / 2: O(n) time and space. If you want O(1) space, Boyer–Moore voting works because the majority outnumbers all other values combined.",
};

// ───────────────────────────── Group Anagrams ─────────────────────────────

const groupSolution = `function groupAnagrams(strs) {
  const groups = new Map(); // sorted letters -> words
  for (const word of strs) {
    const key = [...word].sort().join("");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  return [...groups.values()];
}`;

function groupAnagrams(strs: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const word of strs) {
    const key = [...word].sort().join("");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(word);
  }
  return [...groups.values()];
}

function traceGroup(strs: string[]): Frame[] {
  const f: Frame[] = [];
  const groups = new Map<string, string[]>();
  const store = (h?: string) => ({
    kind: "map" as const,
    label: "groups (key → words)",
    entries: [...groups].map(([k, v]) => [q(k), `[${v.join(", ")}]`] as [string, string]),
    highlight: h === undefined ? undefined : q(h),
  });
  const shown = strs.map((w) => (w === "" ? '""' : w));
  f.push({
    line: 2,
    note: "Anagrams share the same letters, so sorting a word's letters gives the same key for all of them.",
    arrays: [{ label: "strs", items: shown }],
    store: store(),
  });
  strs.forEach((word, i) => {
    const key = [...word].sort().join("");
    const arrays = [{ label: "strs", items: shown, pointers: { word: i }, done: range(i) }];
    f.push({
      line: 4,
      note: `"${word}" sorted is "${key}".`,
      arrays,
      store: store(groups.has(key) ? key : undefined),
      vars: { key: q(key) },
    });
    const isNew = !groups.has(key);
    if (isNew) groups.set(key, []);
    groups.get(key)!.push(word);
    f.push({
      line: 6,
      note: isNew
        ? `New key "${key}": start a group with "${word}".`
        : `"${key}" exists: add "${word}" to its group.`,
      arrays,
      store: store(key),
      vars: { key: q(key) },
    });
  });
  f.push({
    line: 8,
    note: `${groups.size} group${groups.size === 1 ? "" : "s"}: return the map's values as an array.`,
    arrays: [{ label: "strs", items: shown, done: range(strs.length) }],
    store: store(),
    result: show([...groups.values()]),
  });
  return f;
}

const groupAnagramsProblem: Problem = {
  id: "group-anagrams",
  title: "Group Anagrams",
  patternId: "hashing",
  difficulty: "medium",
  leetcode: { number: 49, slug: "group-anagrams" },
  entry: "groupAnagrams",
  statement:
    "Given a list of words, group together the words that are anagrams of each other (same letters, same counts). Return the groups in any order; the words inside a group can be in any order too.",
  examples: [
    {
      args: [["eat", "tea", "tan", "ate", "nat", "bat"]],
      input: 'strs = ["eat","tea","tan","ate","nat","bat"]',
      output: '[["eat", "tea", "ate"], ["tan", "nat"], ["bat"]] (any order)',
    },
    { args: [[""]], input: 'strs = [""]', output: '[[""]]' },
    { args: [["a"]], input: 'strs = ["a"]', output: '[["a"]]' },
  ],
  constraints: ["1 ≤ strs.length ≤ 10⁴", "0 ≤ strs[i].length ≤ 100", "Lowercase English letters"],
  approach: [
    {
      title: "Compare every pair",
      text: "Check each word against every other with an anagram test: O(n² · k).",
    },
    {
      title: "Give anagrams the same key",
      text: 'Anagrams become identical when their letters are sorted ("eat", "tea" → "aet"). Use that sorted string as a Map key and push each word into its key\'s array. One pass.',
    },
    {
      title: "Skip the sort (follow-up)",
      text: 'Sorting each word costs O(k log k). Instead, count the 26 letters and join the counts into a key like "1#0#0#…#1": O(k) per word, O(n · k) overall.',
    },
  ],
  complexity: {
    time: "O(n · k log k) with sorted keys; O(n · k) with count keys",
    space: "O(n · k)",
  },
  solution: groupSolution,
  fn: groupAnagrams as Problem["fn"],
  trace: traceGroup as Problem["trace"],
  tests: [
    {
      args: [["eat", "tea", "tan", "ate", "nat", "bat"]],
      expected: [["bat"], ["nat", "tan"], ["ate", "eat", "tea"]],
      unordered: true,
    },
    { args: [[""]], expected: [[""]], unordered: true },
    { args: [["a"]], expected: [["a"]], unordered: true },
    {
      args: [["abc", "bca", "cab", "xyz", "zyx", "q"]],
      expected: [["abc", "bca", "cab"], ["xyz", "zyx"], ["q"]],
      unordered: true,
    },
    { args: [["ab", "ba", "ab"]], expected: [["ab", "ba", "ab"]], unordered: true },
  ],
  starter: "function groupAnagrams(strs) {\n  \n}\n",
  yours: {
    verdict: "works",
    code: `var groupAnagrams = function(strs) {
    console.log(strs)
    let map = new Map();
    for(const char of strs) {
        const newchar = [...char].sort().join('')
        console.log(newchar)
            map.set(newchar, (map.get(newchar) || 0 ) + 1);

    }
    let newMap = new Map();
    for(const char of strs) {
        const newchar = [...char].sort().join('');

        let count = map.get(newchar) - 1

        const setVal = newMap.get(newchar) || [];
        newMap.set(newchar, [...setVal, char] );
        if(count> 0) {
            map.set(newchar, map.get(newchar) - 1);
        } else {
            map.delete(newchar)
        }
    }
    return newMap.values().toArray();
};`,
    review: [
      "Correct output, but the first loop and the counts aren't needed: one pass that pushes each word into its sorted key's array is enough.",
      "[...setVal, char] copies the whole group on every add, which is quadratic for big groups. Use push.",
      "newMap.values().toArray() needs a recent runtime (iterator helpers); [...map.values()] works everywhere and is what interviewers expect.",
      "Remove the console.log calls, and name variables for what they hold (word and key rather than char and newchar).",
    ],
  },
  mistakes: [
    "Using the sorted letters as an array key: arrays compare by reference, so join them into a string.",
    "Returning the Map, or its values iterator, instead of an array.",
  ],
  followUps: [
    'Avoid sorting? Key by letter counts: const c = Array(26).fill(0); for (const ch of w) c[ch.charCodeAt(0) - 97]++; key = c.join("#").',
    "Unicode words? Sorting [...word] still works; a fixed 26-slot count doesn't.",
  ],
  sayIt:
    "Anagrams share a canonical form, their sorted letters, so I'll use that as a hash map key and push each word into its group. One pass, O(n · k log k); I can make it O(n · k) by keying on letter counts instead.",
};

export const hashing: Pattern = {
  id: "hashing",
  title: "Arrays & hashing",
  summary:
    'Trade memory for speed: a Map or Set answers "have I seen this?" or "how many?" in O(1), turning many O(n²) searches into one O(n) pass.',
  signals: [
    '"Have I seen this before?" (duplicates, cycles) → Set',
    '"How many of each?" (anagrams, frequencies) → Map of counts',
    '"Find a partner that adds up to…" → Map of value → index, look up the complement',
    "A nested loop that searches for something → hash one side",
  ],
  template: `// Count frequencies
const count = new Map();
for (const x of items) {
  count.set(x, (count.get(x) || 0) + 1);
}

// Seen before?
const seen = new Set();
for (const x of items) {
  if (seen.has(x)) { /* found a repeat */ }
  seen.add(x);
}

// Complement lookup (Two Sum)
const index = new Map();
for (let i = 0; i < nums.length; i++) {
  if (index.has(target - nums[i])) { /* pair found */ }
  index.set(nums[i], i);
}`,
  gotchas: [
    "array.includes() and indexOf() are O(n): inside a loop they make it O(n²).",
    'Map keys keep their type (1 and "1" differ); object keys become strings.',
    "count.get(x) is undefined for a missing key: use (count.get(x) || 0).",
    'Arrays can\'t be Set or Map keys by value: join them into a string key first ("1,2").',
    "Fixed small alphabet (a–z)? An array of 26 counts beats a Map.",
  ],
  problems: [
    validAnagram,
    twoSumProblem,
    containsDuplicateProblem,
    firstUnique,
    majorityElementProblem,
    groupAnagramsProblem,
    intersectionProblem,
    lengthOfLastWordProblem,
  ],
};
