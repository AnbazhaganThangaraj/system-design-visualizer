import type { ArrayView, Frame, Pattern, Problem, StoreView } from "../types";
import { between, lineOf, q, range } from "./helpers";

const countEntries = (m: Map<string, number>) =>
  [...m].map(([k, v]) => [q(k), String(v)] as [string, string]);

// ───────────────────────────── Maximum Average Subarray I ─────────────────────────────

const avgSolution = `function findMaxAverage(nums, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += nums[i];
  let best = sum;
  for (let right = k; right < nums.length; right++) {
    sum += nums[right] - nums[right - k];
    best = Math.max(best, sum);
  }
  return best / k;
}`;

function findMaxAverage(nums: number[], k: number): number {
  let sum = 0;
  for (let i = 0; i < k; i++) sum += nums[i];
  let best = sum;
  for (let right = k; right < nums.length; right++) {
    sum += nums[right] - nums[right - k];
    best = Math.max(best, sum);
  }
  return best / k;
}

function traceAvg(nums: number[], k: number): Frame[] {
  const L = (x: string) => lineOf(avgSolution, x);
  const f: Frame[] = [];
  let sum = 0;
  for (let i = 0; i < k; i++) sum += nums[i];
  let best = sum;
  f.push({
    line: L("for (let i = 0; i < k; i++)"),
    note: `Sum the first window of ${k}: ${sum}.`,
    arrays: [{ label: "nums", items: nums, pointers: { left: 0, right: k - 1 }, marked: range(k) }],
    vars: { sum: String(sum), best: String(best) },
  });
  for (let right = k; right < nums.length; right++) {
    const out = nums[right - k];
    sum += nums[right] - out;
    const better = sum > best;
    best = Math.max(best, sum);
    f.push({
      line: L("sum += nums[right] - nums[right - k]"),
      note: `Slide: add ${nums[right]}, drop ${out}. Sum ${sum}${better ? ", a new best" : ""}. No need to re-add the whole window.`,
      arrays: [
        {
          label: "nums",
          items: nums,
          pointers: { left: right - k + 1, right },
          marked: between(right - k + 1, right),
          done: range(right - k + 1),
        },
      ],
      vars: { sum: String(sum), best: String(best) },
    });
  }
  f.push({
    line: L("return best / k"),
    note: `Best sum ${best} ÷ ${k}.`,
    vars: { best: String(best) },
    result: String(best / k),
  });
  return f;
}

const maxAverageProblem: Problem = {
  id: "max-average-subarray",
  title: "Maximum Average Subarray I",
  patternId: "sliding-window",
  difficulty: "easy",
  leetcode: { number: 643, slug: "maximum-average-subarray-i" },
  entry: "findMaxAverage",
  statement:
    "Find the contiguous subarray of exactly length k with the largest average, and return that average.",
  examples: [
    {
      args: [[1, 12, -5, -6, 50, 3], 4],
      input: "nums = [1,12,-5,-6,50,3], k = 4",
      output: "12.75",
      explain: "(12 − 5 − 6 + 50) / 4",
    },
    { args: [[5], 1], input: "nums = [5], k = 1", output: "5" },
  ],
  constraints: ["1 ≤ k ≤ nums.length ≤ 10⁵"],
  approach: [
    { title: "Sum every window", text: "Recompute each window's sum from scratch: O(n·k)." },
    {
      title: "Fixed sliding window",
      text: "Moving the window one step changes only two elements: add the one entering, subtract the one leaving. Every window then costs O(1): O(n) in total.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: avgSolution,
  fn: findMaxAverage as Problem["fn"],
  trace: traceAvg as Problem["trace"],
  tests: [
    { args: [[1, 12, -5, -6, 50, 3], 4], expected: 12.75 },
    { args: [[5], 1], expected: 5 },
    { args: [[0, 4, 0, 3, 2], 1], expected: 4 },
    { args: [[-1, -2, -3], 2], expected: -1.5 },
  ],
  starter: "function findMaxAverage(nums, k) {\n  \n}\n",
  mistakes: [
    "Starting best at 0: with all-negative numbers the answer is negative. Start at the first window's sum.",
    "Dividing every window by k inside the loop: compare sums, divide once at the end.",
    "Off-by-one: the element leaving is nums[right − k], not nums[right − k + 1].",
  ],
  followUps: [
    "Count windows of size k with an average ≥ threshold (LeetCode 1343).",
    "Variable-length windows: see Minimum Size Subarray Sum.",
  ],
  sayIt:
    "It's a fixed-size window. I sum the first k elements, then slide one step at a time: add the element entering, subtract the one leaving, and keep the best sum. Each step is O(1), so O(n) overall, and I divide by k once at the end.",
};

// ───────────────────────────── Best Time to Buy and Sell Stock ─────────────────────────────

const stockSolution = `function maxProfit(prices) {
  let minPrice = Infinity;
  let best = 0;
  for (const price of prices) {
    if (price < minPrice) minPrice = price;
    else best = Math.max(best, price - minPrice);
  }
  return best;
}`;

function maxProfit(prices: number[]): number {
  let minPrice = Infinity;
  let best = 0;
  for (const price of prices) {
    if (price < minPrice) minPrice = price;
    else best = Math.max(best, price - minPrice);
  }
  return best;
}

function traceStock(prices: number[]): Frame[] {
  const L = (x: string) => lineOf(stockSolution, x);
  const f: Frame[] = [];
  let minPrice = Infinity;
  let best = 0;
  let buy = -1;
  let bestPair: number[] = [];
  f.push({
    line: L("let best = 0"),
    note: "The window runs from the cheapest day so far (buy) to today (sell).",
    arrays: [{ label: "prices", items: prices }],
    vars: { minPrice: "∞", best: "0" },
  });
  prices.forEach((price, i) => {
    if (price < minPrice) {
      minPrice = price;
      buy = i;
      f.push({
        line: L("if (price < minPrice)"),
        note: `${price} is the cheapest so far: move the buy day here (the window's left edge jumps).`,
        arrays: [{ label: "prices", items: prices, pointers: { buy, sell: i }, done: range(i) }],
        vars: { minPrice: String(minPrice), best: String(best) },
      });
    } else {
      const profit = price - minPrice;
      if (profit > best) bestPair = [buy, i];
      best = Math.max(best, profit);
      f.push({
        line: L("else best = Math.max"),
        note: `Sell at ${price} after buying at ${minPrice}: profit ${profit}${profit === best && profit > 0 ? " (the best so far)" : ""}.`,
        arrays: [
          {
            label: "prices",
            items: prices,
            pointers: { buy, sell: i },
            done: range(i),
            marked: between(buy, i),
          },
        ],
        vars: { minPrice: String(minPrice), best: String(best) },
      });
    }
  });
  f.push({
    line: L("return best"),
    note:
      best === 0 ? "Prices only fell: no profitable trade, so 0." : `The best trade earns ${best}.`,
    arrays: [{ label: "prices", items: prices, done: range(prices.length), marked: bestPair }],
    vars: { best: String(best) },
    result: String(best),
  });
  return f;
}

const stockProblem: Problem = {
  id: "best-time-to-buy-sell-stock",
  title: "Best Time to Buy and Sell Stock",
  patternId: "sliding-window",
  difficulty: "easy",
  leetcode: { number: 121, slug: "best-time-to-buy-and-sell-stock" },
  entry: "maxProfit",
  statement:
    "prices[i] is a stock's price on day i. Buy on one day and sell on a later day. Return the maximum profit, or 0 if no profit is possible.",
  examples: [
    {
      args: [[7, 1, 5, 3, 6, 4]],
      input: "prices = [7,1,5,3,6,4]",
      output: "5",
      explain: "Buy at 1, sell at 6",
    },
    { args: [[7, 6, 4, 3, 1]], input: "prices = [7,6,4,3,1]", output: "0" },
  ],
  constraints: ["1 ≤ prices.length ≤ 10⁵"],
  approach: [
    { title: "Every buy/sell pair", text: "Two loops over all pairs: O(n²)." },
    {
      title: "Track the cheapest day so far",
      text: "For each day as the sell day, the best buy day is the cheapest one before it. Keep that minimum as you go: one pass. It's a window whose left edge jumps to any new minimum.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: stockSolution,
  fn: maxProfit as Problem["fn"],
  trace: traceStock as Problem["trace"],
  tests: [
    { args: [[7, 1, 5, 3, 6, 4]], expected: 5 },
    { args: [[7, 6, 4, 3, 1]], expected: 0 },
    { args: [[2, 4, 1]], expected: 2 },
    { args: [[1]], expected: 0 },
    { args: [[3, 2, 6, 5, 0, 3]], expected: 4 },
  ],
  starter: "function maxProfit(prices) {\n  \n}\n",
  mistakes: [
    "Subtracting the global minimum from the global maximum: the minimum might come after the maximum.",
    "Returning a negative profit when prices only fall: the answer is 0 (don't trade).",
  ],
  followUps: [
    "Unlimited trades (LeetCode 122): add every upward step.",
    "At most two trades, or with a cooldown or a fee: dynamic programming over states.",
  ],
  sayIt:
    "Treat each day as the sell day. The best buy day is the cheapest day before it, so I keep the running minimum and the best price − minimum. One pass, O(1) space.",
};

// ───────────────────────────── Longest Substring Without Repeating Characters ─────────────────────────────

const lswSolution = `function lengthOfLongestSubstring(s) {
  const lastSeen = new Map();
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch) >= left) {
      left = lastSeen.get(ch) + 1;
    }
    lastSeen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}`;

function lengthOfLongestSubstring(s: string): number {
  const lastSeen = new Map<string, number>();
  let left = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch)! >= left) left = lastSeen.get(ch)! + 1;
    lastSeen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

function traceLsw(s: string): Frame[] {
  const L = (x: string) => lineOf(lswSolution, x);
  const chars = [...s];
  const f: Frame[] = [];
  const lastSeen = new Map<string, number>();
  let left = 0;
  let best = 0;
  const store = (h?: string): StoreView => ({
    kind: "map",
    label: "lastSeen (char → index)",
    entries: [...lastSeen].map(([k, v]) => [q(k), String(v)] as [string, string]),
    highlight: h === undefined ? undefined : q(h),
  });
  f.push({
    line: L("let best = 0"),
    note: "The window s[left..right] never contains a repeated character. lastSeen remembers where each character was last.",
    arrays: [{ label: "s", items: chars }],
    store: store(),
    vars: { best: "0" },
  });
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch)! >= left) {
      const was = lastSeen.get(ch)!;
      left = was + 1;
      f.push({
        line: L("left = lastSeen.get(ch) + 1"),
        note: `${q(ch)} is already in the window (at ${was}). Jump left past it to ${left}.`,
        arrays: [
          {
            label: "s",
            items: chars,
            pointers: { left, right },
            done: range(left),
            marked: between(left, right - 1),
          },
        ],
        store: store(ch),
        vars: { best: String(best) },
      });
    }
    lastSeen.set(ch, right);
    const len = right - left + 1;
    const better = len > best;
    best = Math.max(best, len);
    f.push({
      line: L("best = Math.max"),
      note: `Window ${q(s.slice(left, right + 1))}, length ${len}${better ? ": the longest so far" : ""}.`,
      arrays: [
        {
          label: "s",
          items: chars,
          pointers: { left, right },
          done: range(left),
          marked: between(left, right),
        },
      ],
      store: store(ch),
      vars: { best: String(best) },
    });
  }
  f.push({
    line: L("return best"),
    note: `The longest substring without repeats has length ${best}.`,
    arrays: [{ label: "s", items: chars, done: range(chars.length) }],
    vars: { best: String(best) },
    result: String(best),
  });
  return f;
}

const longestSubstringProblem: Problem = {
  id: "longest-substring-no-repeat",
  title: "Longest Substring Without Repeating Characters",
  patternId: "sliding-window",
  difficulty: "medium",
  leetcode: { number: 3, slug: "longest-substring-without-repeating-characters" },
  entry: "lengthOfLongestSubstring",
  statement: "Return the length of the longest substring (contiguous) with no repeated characters.",
  examples: [
    { args: ["abcabcbb"], input: 's = "abcabcbb"', output: "3", explain: '"abc"' },
    {
      args: ["pwwkew"],
      input: 's = "pwwkew"',
      output: "3",
      explain: '"wke" (a substring, not a subsequence)',
    },
  ],
  constraints: ["0 ≤ s.length ≤ 5 × 10⁴"],
  approach: [
    {
      title: "Check every substring",
      text: "All O(n²) substrings, each checked for repeats: O(n³).",
    },
    {
      title: "Grow and shrink a window with a Set",
      text: "Extend right; while the new character is already in the Set, remove s[left] and move left. Each character enters and leaves once: O(n).",
    },
    {
      title: "Jump left directly",
      text: "Store each character's last index. On a repeat inside the window, jump left to one past that index in a single step. Check that the old index is ≥ left, so stale entries are ignored.",
    },
  ],
  complexity: { time: "O(n)", space: "O(min(n, alphabet))" },
  solution: lswSolution,
  fn: lengthOfLongestSubstring as Problem["fn"],
  trace: traceLsw as Problem["trace"],
  tests: [
    { args: ["abcabcbb"], expected: 3 },
    { args: ["bbbbb"], expected: 1 },
    { args: ["pwwkew"], expected: 3 },
    { args: [""], expected: 0 },
    { args: ["abba"], expected: 2 },
    { args: [" "], expected: 1 },
  ],
  starter: "function lengthOfLongestSubstring(s) {\n  \n}\n",
  mistakes: [
    'Jumping left backwards on a stale entry ("abba"): only move left if the last index is ≥ left.',
    "Restarting the scan from left + 1 after a repeat: that's O(n²).",
    "Confusing substring (contiguous) with subsequence.",
  ],
  followUps: [
    "At most k distinct characters (LeetCode 340): a Map of counts, shrink while map.size > k.",
    "Return the substring itself: remember the left index when best improves.",
  ],
  sayIt:
    "A sliding window that never contains a repeat. I extend right one character at a time and remember each character's last index. If the new character was last seen inside the window, I jump left to just past it. The answer is the largest window. Each character is processed once: O(n).",
};

// ───────────────────────────── Max Consecutive Ones III ─────────────────────────────

const ones3Solution = `function longestOnes(nums, k) {
  let left = 0;
  let zeros = 0;
  let best = 0;
  for (let right = 0; right < nums.length; right++) {
    if (nums[right] === 0) zeros++;
    while (zeros > k) {
      if (nums[left] === 0) zeros--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}`;

function longestOnes(nums: number[], k: number): number {
  let left = 0;
  let zeros = 0;
  let best = 0;
  for (let right = 0; right < nums.length; right++) {
    if (nums[right] === 0) zeros++;
    while (zeros > k) {
      if (nums[left] === 0) zeros--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}

function traceOnes3(nums: number[], k: number): Frame[] {
  const L = (x: string) => lineOf(ones3Solution, x);
  const f: Frame[] = [];
  let left = 0;
  let zeros = 0;
  let best = 0;
  const view = (right: number): ArrayView[] => [
    {
      label: "nums",
      items: nums,
      pointers: { left, right },
      done: range(left),
      marked: between(left, right),
    },
  ];
  f.push({
    line: L("let best = 0"),
    note: `Find the longest window containing at most ${k} zero${k === 1 ? "" : "s"} (the ones you'd flip).`,
    arrays: [{ label: "nums", items: nums }],
    vars: { zeros: "0", best: "0" },
  });
  for (let right = 0; right < nums.length; right++) {
    if (nums[right] === 0) zeros++;
    if (zeros > k) {
      while (zeros > k) {
        if (nums[left] === 0) zeros--;
        left++;
      }
      f.push({
        line: L("while (zeros > k)"),
        note: `Too many zeros: move left until the window has ${k} again.`,
        arrays: view(right),
        vars: { zeros: String(zeros), best: String(best) },
      });
    }
    const len = right - left + 1;
    const better = len > best;
    best = Math.max(best, len);
    f.push({
      line: L("best = Math.max"),
      note: `${nums[right] === 0 ? "A zero joins (flip it). " : ""}Window length ${len} with ${zeros} zero${zeros === 1 ? "" : "s"}${better ? ": the best so far" : ""}.`,
      arrays: view(right),
      vars: { zeros: String(zeros), best: String(best) },
    });
  }
  f.push({
    line: L("return best"),
    note: `The longest run of 1s after flipping at most ${k} zeros is ${best}.`,
    vars: { best: String(best) },
    result: String(best),
  });
  return f;
}

const maxOnesIIIProblem: Problem = {
  id: "max-consecutive-ones-iii",
  title: "Max Consecutive Ones III",
  patternId: "sliding-window",
  difficulty: "medium",
  leetcode: { number: 1004, slug: "max-consecutive-ones-iii" },
  entry: "longestOnes",
  statement:
    "Given an array of 0s and 1s and an integer k, return the longest run of 1s you can get by flipping at most k zeros.",
  examples: [
    {
      args: [[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2],
      input: "nums = [1,1,1,0,0,0,1,1,1,1,0], k = 2",
      output: "6",
    },
    {
      args: [[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3],
      input: "nums = [0,0,1,1,0,0,1,1,1,0,1,1,0,0,0,1,1,1,1], k = 3",
      output: "10",
    },
  ],
  constraints: ["nums[i] is 0 or 1", "0 ≤ k ≤ nums.length"],
  approach: [
    {
      title: "Rephrase it",
      text: "Flipping at most k zeros means: find the longest window containing at most k zeros. No actual flipping needed.",
    },
    {
      title: "Variable window",
      text: "Extend right and count zeros. While there are more than k, move left (decrementing when a zero leaves). Track the largest valid window. O(n).",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: ones3Solution,
  fn: longestOnes as Problem["fn"],
  trace: traceOnes3 as Problem["trace"],
  tests: [
    { args: [[1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0], 2], expected: 6 },
    { args: [[0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1], 3], expected: 10 },
    { args: [[0, 0, 0], 0], expected: 0 },
    { args: [[1, 1, 1], 0], expected: 3 },
    { args: [[0, 0, 0], 5], expected: 3 },
  ],
  starter: "function longestOnes(nums, k) {\n  \n}\n",
  mistakes: [
    "Actually flipping values in the array: you only need to count zeros in the window.",
    "Using if instead of while to shrink: correct here, but while is the general template.",
  ],
  followUps: [
    "k = 1 is LeetCode 487; k = 0 is Max Consecutive Ones (in the basics set).",
    'The same template works for "longest window with at most k bad items" in general.',
  ],
  sayIt:
    "Flipping at most k zeros is the same as finding the longest window with at most k zeros in it. I grow the window to the right, counting zeros; when there are more than k, I move left until there aren't. The biggest window seen is the answer. O(n), O(1).",
};

// ───────────────────────────── Longest Repeating Character Replacement ─────────────────────────────

const lrcrSolution = `function characterReplacement(s, k) {
  const count = new Map();
  let left = 0;
  let maxFreq = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    count.set(ch, (count.get(ch) || 0) + 1);
    maxFreq = Math.max(maxFreq, count.get(ch));
    while (right - left + 1 - maxFreq > k) {
      count.set(s[left], count.get(s[left]) - 1);
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}`;

function characterReplacement(s: string, k: number): number {
  const count = new Map<string, number>();
  let left = 0;
  let maxFreq = 0;
  let best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    count.set(ch, (count.get(ch) || 0) + 1);
    maxFreq = Math.max(maxFreq, count.get(ch)!);
    while (right - left + 1 - maxFreq > k) {
      count.set(s[left], count.get(s[left])! - 1);
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}

function traceLrcr(s: string, k: number): Frame[] {
  const L = (x: string) => lineOf(lrcrSolution, x);
  const chars = [...s];
  const f: Frame[] = [];
  const count = new Map<string, number>();
  let left = 0;
  let maxFreq = 0;
  let best = 0;
  const store = (h?: string): StoreView => ({
    kind: "map",
    label: "count (in window)",
    entries: countEntries(count),
    highlight: h === undefined ? undefined : q(h),
  });
  const view = (right: number): ArrayView[] => [
    {
      label: "s",
      items: chars,
      pointers: { left, right },
      done: range(left),
      marked: between(left, right),
    },
  ];
  f.push({
    line: L("let best = 0"),
    note: `A window is fine if window length − (count of its most common letter) ≤ ${k}: that's how many letters you'd replace.`,
    arrays: [{ label: "s", items: chars }],
    store: store(),
  });
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    count.set(ch, (count.get(ch) || 0) + 1);
    maxFreq = Math.max(maxFreq, count.get(ch)!);
    if (right - left + 1 - maxFreq > k) {
      while (right - left + 1 - maxFreq > k) {
        count.set(s[left], count.get(s[left])! - 1);
        left++;
      }
      f.push({
        line: L("while (right - left + 1 - maxFreq > k)"),
        note: `Needs more than ${k} replacement${k === 1 ? "" : "s"}: move left one step.`,
        arrays: view(right),
        store: store(),
        vars: { maxFreq: String(maxFreq), best: String(best) },
      });
    }
    const len = right - left + 1;
    const better = len > best;
    best = Math.max(best, len);
    f.push({
      line: L("best = Math.max(best, right - left + 1)"),
      note: (() => {
        const actual = Math.max(...between(left, right).map((i) => count.get(s[i]) ?? 0));
        const w = q(s.slice(left, right + 1));
        return actual < maxFreq
          ? `Window ${w}: length ${len}. Its real top count is ${actual}, but maxFreq stays ${maxFreq} (stale on purpose): the window just slides at length ${len} and can only grow once a letter truly appears more than ${maxFreq} times.`
          : `Window ${w}: length ${len}, most common letter ×${maxFreq}, replacements needed ${len - maxFreq}${better ? ". Best so far" : ""}.`;
      })(),
      arrays: view(right),
      store: store(ch),
      vars: { maxFreq: String(maxFreq), best: String(best) },
    });
  }
  f.push({
    line: L("return best"),
    note: `Longest window: ${best}.`,
    vars: { best: String(best) },
    result: String(best),
  });
  return f;
}

const charReplacementProblem: Problem = {
  id: "longest-repeating-replacement",
  title: "Longest Repeating Character Replacement",
  patternId: "sliding-window",
  difficulty: "medium",
  leetcode: { number: 424, slug: "longest-repeating-character-replacement" },
  entry: "characterReplacement",
  statement:
    "You may replace at most k characters of an uppercase string with any letter. Return the length of the longest substring of one repeated letter you can make.",
  examples: [
    {
      args: ["ABAB", 2],
      input: 's = "ABAB", k = 2',
      output: "4",
      explain: "Replace both A's (or both B's)",
    },
    {
      args: ["AABABBA", 1],
      input: 's = "AABABBA", k = 1',
      output: "4",
      explain: '"AABA" → "AAAA"',
    },
  ],
  constraints: ["Uppercase letters", "0 ≤ k ≤ s.length"],
  approach: [
    {
      title: "The validity test",
      text: "A window can be made uniform if its length minus the count of its most frequent letter is at most k: replace everything else.",
    },
    {
      title: "Variable window with counts",
      text: "Extend right, update the count and maxFreq. While the window needs more than k replacements, shrink from the left. Track the largest valid window.",
    },
    {
      title: "Why maxFreq never decreases",
      text: "When left moves, maxFreq may become stale (too high). That's fine: the answer only grows when a window beats the best, which needs a genuinely higher maxFreq. So the window never shrinks below the best, and stale values can't produce a wrong larger answer.",
    },
  ],
  complexity: { time: "O(n)", space: "O(26)" },
  solution: lrcrSolution,
  fn: characterReplacement as Problem["fn"],
  trace: traceLrcr as Problem["trace"],
  tests: [
    { args: ["ABAB", 2], expected: 4 },
    { args: ["AABABBA", 1], expected: 4 },
    { args: ["AAAA", 0], expected: 4 },
    { args: ["ABCDE", 1], expected: 2 },
    { args: ["A", 0], expected: 1 },
  ],
  starter: "function characterReplacement(s, k) {\n  \n}\n",
  mistakes: [
    "Recomputing the max count over all 26 letters on every step: still O(26n), fine, but the stale-maxFreq trick is the expected insight.",
    "Checking validity with the count of s[right] instead of the window's most frequent letter.",
  ],
  followUps: [
    "Why is a stale maxFreq safe? The answer only improves with a real higher frequency, so overestimating never returns too large a window.",
    "Binary/bit version: Max Consecutive Ones III is this problem with a two-letter alphabet.",
  ],
  sayIt:
    "A window works if its length minus its most frequent letter's count is at most k. I extend right, keep letter counts and the highest count seen, and shrink from the left while the window needs more than k replacements. The largest window is the answer. O(n).",
};

// ───────────────────────────── Minimum Size Subarray Sum ─────────────────────────────

const minLenSolution = `function minSubArrayLen(target, nums) {
  let left = 0;
  let sum = 0;
  let best = Infinity;
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= nums[left];
      left++;
    }
  }
  return best === Infinity ? 0 : best;
}`;

function minSubArrayLen(target: number, nums: number[]): number {
  let left = 0;
  let sum = 0;
  let best = Infinity;
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    while (sum >= target) {
      best = Math.min(best, right - left + 1);
      sum -= nums[left];
      left++;
    }
  }
  return best === Infinity ? 0 : best;
}

function traceMinLen(target: number, nums: number[]): Frame[] {
  const L = (x: string) => lineOf(minLenSolution, x);
  const f: Frame[] = [];
  let left = 0;
  let sum = 0;
  let best = Infinity;
  const fmt = (n: number) => (n === Infinity ? "∞" : String(n));
  f.push({
    line: L("let best = Infinity"),
    note: `Find the shortest window whose sum is at least ${target}. Grow it until it's big enough, then shrink it from the left.`,
    arrays: [{ label: "nums", items: nums }],
    vars: { sum: "0", best: "∞" },
  });
  for (let right = 0; right < nums.length; right++) {
    sum += nums[right];
    f.push({
      line: L("sum += nums[right]"),
      note: `Add ${nums[right]}: sum ${sum}${sum >= target ? ` ≥ ${target}` : ""}.`,
      arrays: [
        {
          label: "nums",
          items: nums,
          pointers: { left, right },
          done: range(left),
          marked: between(left, right),
        },
      ],
      vars: { sum: String(sum), best: fmt(best) },
    });
    while (sum >= target) {
      const len = right - left + 1;
      best = Math.min(best, len);
      f.push({
        line: L("best = Math.min"),
        note: `Window of length ${len} reaches ${target}. Try dropping ${nums[left]} from the left to see if a shorter one works.`,
        arrays: [
          {
            label: "nums",
            items: nums,
            pointers: { left, right },
            done: range(left),
            marked: between(left, right),
          },
        ],
        vars: { sum: String(sum), best: fmt(best) },
      });
      sum -= nums[left];
      left++;
    }
  }
  const res = best === Infinity ? 0 : best;
  f.push({
    line: L("return best"),
    note: res === 0 ? "No window reached the target." : `Shortest length: ${res}.`,
    vars: { best: fmt(best) },
    result: String(res),
  });
  return f;
}

const minLenProblem: Problem = {
  id: "minimum-size-subarray-sum",
  title: "Minimum Size Subarray Sum",
  patternId: "sliding-window",
  difficulty: "medium",
  leetcode: { number: 209, slug: "minimum-size-subarray-sum" },
  entry: "minSubArrayLen",
  statement:
    "Given positive integers and a target, return the length of the shortest contiguous subarray whose sum is at least target, or 0 if none exists.",
  examples: [
    {
      args: [7, [2, 3, 1, 2, 4, 3]],
      input: "target = 7, nums = [2,3,1,2,4,3]",
      output: "2",
      explain: "[4, 3]",
    },
    { args: [11, [1, 1, 1, 1]], input: "target = 11, nums = [1,1,1,1]", output: "0" },
  ],
  constraints: ["All numbers are positive", "1 ≤ nums.length ≤ 10⁵"],
  approach: [
    { title: "Every subarray", text: "All start/end pairs with running sums: O(n²)." },
    {
      title: "Grow, then shrink",
      text: "Extend right until the sum reaches the target, then shrink from the left while it still does, recording the length. Both pointers only move forward: O(n).",
    },
    {
      title: "Why positive numbers matter",
      text: "Adding an element always increases the sum and removing one always decreases it, so shrinking is safe. With negatives, use prefix sums with a monotonic deque instead.",
    },
  ],
  complexity: { time: "O(n)", space: "O(1)" },
  solution: minLenSolution,
  fn: minSubArrayLen as Problem["fn"],
  trace: traceMinLen as Problem["trace"],
  tests: [
    { args: [7, [2, 3, 1, 2, 4, 3]], expected: 2 },
    { args: [4, [1, 4, 4]], expected: 1 },
    { args: [11, [1, 1, 1, 1]], expected: 0 },
    { args: [15, [1, 2, 3, 4, 5]], expected: 5 },
  ],
  starter: "function minSubArrayLen(target, nums) {\n  \n}\n",
  mistakes: [
    "Shrinking with if instead of while: you may be able to drop several elements.",
    "Returning Infinity instead of 0 when nothing qualifies.",
    "Using this window on arrays with negative numbers: shrinking is no longer safe.",
  ],
  followUps: [
    "Negative numbers allowed (LeetCode 862): prefix sums plus a monotonic deque.",
    "Count subarrays with sum exactly k: prefix sums with a hash map (LeetCode 560).",
  ],
  sayIt:
    "With positive numbers, a window's sum only grows as it widens. I extend right until the sum reaches the target, then shrink from the left as long as it still does, recording each length. Each element enters and leaves once: O(n).",
};

// ───────────────────────────── Permutation in String ─────────────────────────────

const permSolution = `function checkInclusion(s1, s2) {
  if (s1.length > s2.length) return false;
  const need = new Map();
  for (const ch of s1) need.set(ch, (need.get(ch) || 0) + 1);
  const window = new Map();
  for (let right = 0; right < s2.length; right++) {
    const ch = s2[right];
    window.set(ch, (window.get(ch) || 0) + 1);
    if (right >= s1.length) {
      const out = s2[right - s1.length];
      window.set(out, window.get(out) - 1);
      if (window.get(out) === 0) window.delete(out);
    }
    if (sameCounts(need, window)) return true;
  }
  return false;
}

function sameCounts(a, b) {
  if (a.size !== b.size) return false;
  for (const [ch, n] of a) if (b.get(ch) !== n) return false;
  return true;
}`;

function sameCounts(a: Map<string, number>, b: Map<string, number>) {
  if (a.size !== b.size) return false;
  for (const [ch, n] of a) if (b.get(ch) !== n) return false;
  return true;
}

function checkInclusion(s1: string, s2: string): boolean {
  if (s1.length > s2.length) return false;
  const need = new Map<string, number>();
  for (const ch of s1) need.set(ch, (need.get(ch) || 0) + 1);
  const window = new Map<string, number>();
  for (let right = 0; right < s2.length; right++) {
    const ch = s2[right];
    window.set(ch, (window.get(ch) || 0) + 1);
    if (right >= s1.length) {
      const out = s2[right - s1.length];
      window.set(out, window.get(out)! - 1);
      if (window.get(out) === 0) window.delete(out);
    }
    if (sameCounts(need, window)) return true;
  }
  return false;
}

function tracePerm(s1: string, s2: string): Frame[] {
  const L = (x: string) => lineOf(permSolution, x);
  const chars = [...s2];
  const f: Frame[] = [];
  const need = new Map<string, number>();
  for (const ch of s1) need.set(ch, (need.get(ch) || 0) + 1);
  const window = new Map<string, number>();
  const k = s1.length;
  f.push({
    line: L("for (const ch of s1)"),
    note: `A permutation of ${q(s1)} has exactly these letter counts. Slide a window of length ${k} over s2 and compare counts.`,
    arrays: [{ label: "s2", items: chars }],
    store: { kind: "map", label: "need", entries: countEntries(need) },
  });
  for (let right = 0; right < s2.length; right++) {
    const ch = s2[right];
    window.set(ch, (window.get(ch) || 0) + 1);
    let note = `${q(ch)} enters the window.`;
    if (right >= k) {
      const out = s2[right - k];
      window.set(out, window.get(out)! - 1);
      if (window.get(out) === 0) window.delete(out);
      note = `${q(ch)} enters, ${q(out)} leaves.`;
    }
    const left = Math.max(0, right - k + 1);
    const match = sameCounts(need, window);
    f.push({
      line: L("if (sameCounts(need, window))"),
      note: `${note} Window ${q(s2.slice(left, right + 1))}${match ? " has the same counts: a permutation!" : right >= k - 1 ? ": counts differ." : " is still filling."}`,
      arrays: [
        {
          label: "s2",
          items: chars,
          pointers: { left, right },
          done: range(left),
          marked: between(left, right),
        },
      ],
      store: {
        kind: "map",
        label: "window counts",
        entries: countEntries(window),
        highlight: q(ch),
      },
      ...(match ? { result: "true" } : {}),
    });
    if (match) return f;
  }
  f.push({
    line: lineOf(permSolution, "return false;", L("if (sameCounts(need, window))")),
    note: "No window matched.",
    result: "false",
  });
  return f;
}

const permutationProblem: Problem = {
  id: "permutation-in-string",
  title: "Permutation in String",
  patternId: "sliding-window",
  difficulty: "medium",
  leetcode: { number: 567, slug: "permutation-in-string" },
  entry: "checkInclusion",
  statement:
    "Return true if s2 contains a permutation of s1 as a contiguous substring (an anagram of s1 appears in s2).",
  examples: [
    {
      args: ["ab", "eidbaooo"],
      input: 's1 = "ab", s2 = "eidbaooo"',
      output: "true",
      explain: '"ba" is in s2',
    },
    { args: ["ab", "eidboaoo"], input: 's1 = "ab", s2 = "eidboaoo"', output: "false" },
  ],
  constraints: ["1 ≤ s1.length, s2.length ≤ 10⁴", "Lowercase letters"],
  approach: [
    {
      title: "Generate permutations",
      text: "All n! permutations of s1, each searched in s2: hopeless beyond tiny inputs.",
    },
    {
      title: "Sort every window",
      text: "Sort each length-|s1| window of s2 and compare with sorted s1: O(n · m log m).",
    },
    {
      title: "Fixed window of counts",
      text: "A permutation has the same letter counts. Slide a window of length |s1| over s2, updating counts as one letter enters and one leaves, and compare with s1's counts. O(26·n), so O(n).",
    },
  ],
  complexity: { time: "O(n) (26 letters to compare per step)", space: "O(26)" },
  solution: permSolution,
  fn: checkInclusion as Problem["fn"],
  trace: tracePerm as Problem["trace"],
  tests: [
    { args: ["ab", "eidbaooo"], expected: true },
    { args: ["ab", "eidboaoo"], expected: false },
    { args: ["adc", "dcda"], expected: true },
    { args: ["abc", "ab"], expected: false },
    { args: ["a", "a"], expected: true },
  ],
  starter: "function checkInclusion(s1, s2) {\n  \n}\n",
  mistakes: [
    "Comparing Maps with ===: two different Maps are never equal. Compare sizes and counts.",
    "Leaving zero counts in the window map, so sizes differ; delete keys that drop to 0 (or use arrays of 26).",
    "Removing the wrong character: the one leaving is s2[right − s1.length].",
  ],
  followUps: [
    "Return every start index of an anagram (LeetCode 438): the same window, collect instead of returning.",
    "O(1) comparison per step: keep a 'matches' counter of letters whose counts agree.",
  ],
  sayIt:
    "A permutation has the same letter counts as s1, so I slide a window of exactly s1's length over s2, adding the entering letter and removing the leaving one, and compare the counts with s1's. Each step is constant work for a fixed alphabet, so O(n).",
};

// ───────────────────────────── Minimum Window Substring ─────────────────────────────

const mwsSolution = `function minWindow(s, t) {
  const need = new Map();
  for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);
  let missing = t.length;
  let left = 0;
  let start = 0;
  let bestLen = Infinity;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (need.get(ch) > 0) missing--;
    need.set(ch, (need.get(ch) || 0) - 1);
    while (missing === 0) {
      if (right - left + 1 < bestLen) {
        bestLen = right - left + 1;
        start = left;
      }
      const out = s[left];
      need.set(out, need.get(out) + 1);
      if (need.get(out) > 0) missing++;
      left++;
    }
  }
  return bestLen === Infinity ? "" : s.slice(start, start + bestLen);
}`;

function minWindow(s: string, t: string): string {
  const need = new Map<string, number>();
  for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);
  let missing = t.length;
  let left = 0;
  let start = 0;
  let bestLen = Infinity;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if ((need.get(ch) ?? 0) > 0) missing--;
    need.set(ch, (need.get(ch) || 0) - 1);
    while (missing === 0) {
      if (right - left + 1 < bestLen) {
        bestLen = right - left + 1;
        start = left;
      }
      const out = s[left];
      need.set(out, need.get(out)! + 1);
      if (need.get(out)! > 0) missing++;
      left++;
    }
  }
  return bestLen === Infinity ? "" : s.slice(start, start + bestLen);
}

function traceMws(s: string, t: string): Frame[] {
  const L = (x: string) => lineOf(mwsSolution, x);
  const chars = [...s];
  const f: Frame[] = [];
  const need = new Map<string, number>();
  for (const ch of t) need.set(ch, (need.get(ch) || 0) + 1);
  const tChars = new Set(t);
  let missing = t.length;
  let left = 0;
  let start = 0;
  let bestLen = Infinity;
  const store = (h?: string): StoreView => ({
    kind: "map",
    label: "still needed (from t)",
    entries: [...need]
      .filter(([c]) => tChars.has(c))
      .map(([c, v]) => [q(c), String(v)] as [string, string]),
    highlight: h && tChars.has(h) ? q(h) : undefined,
  });
  const vars = () => ({
    missing: String(missing),
    best: bestLen === Infinity ? "none" : q(s.slice(start, start + bestLen)),
  });
  f.push({
    line: L("let missing = t.length"),
    note: `need counts the letters of ${q(t)} still required; missing is how many letters the window still lacks.`,
    arrays: [{ label: "s", items: chars }],
    store: store(),
    vars: vars(),
  });
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    const useful = (need.get(ch) ?? 0) > 0;
    if (useful) missing--;
    need.set(ch, (need.get(ch) || 0) - 1);
    if (useful || missing === 0) {
      f.push({
        line: L("if (need.get(ch) > 0) missing--"),
        note: useful
          ? `${q(ch)} is a letter we still needed: missing drops to ${missing}.`
          : `${q(ch)} isn't needed (or we already have enough).`,
        arrays: [
          {
            label: "s",
            items: chars,
            pointers: { left, right },
            done: range(left),
            marked: between(left, right),
          },
        ],
        store: store(ch),
        vars: vars(),
      });
    }
    while (missing === 0) {
      const len = right - left + 1;
      const better = len < bestLen;
      if (better) {
        bestLen = len;
        start = left;
      }
      f.push({
        line: L("if (right - left + 1 < bestLen)"),
        note: `Window ${q(s.slice(left, right + 1))} contains all of ${q(t)}${better ? ": the shortest so far" : ""}. Shrink from the left to try a shorter one.`,
        arrays: [
          {
            label: "s",
            items: chars,
            pointers: { left, right },
            done: range(left),
            marked: between(left, right),
          },
        ],
        store: store(),
        vars: vars(),
      });
      const out = s[left];
      need.set(out, need.get(out)! + 1);
      if (need.get(out)! > 0) missing++;
      left++;
      if (missing > 0) {
        f.push({
          line: L("if (need.get(out) > 0) missing++"),
          note: `Dropping ${q(out)} loses a letter t needs (missing ${missing}). The window is invalid again: keep expanding right.`,
          arrays: [
            {
              label: "s",
              items: chars,
              pointers: { left, right },
              done: range(left),
              marked: between(left, right),
            },
          ],
          store: store(out),
          vars: vars(),
        });
      }
    }
  }
  const res = bestLen === Infinity ? "" : s.slice(start, start + bestLen);
  f.push({
    line: L("return bestLen"),
    note: res ? `The minimum window is ${q(res)}.` : "No window contains all of t.",
    arrays: [
      {
        label: "s",
        items: chars,
        done: range(chars.length),
        marked: res ? between(start, start + bestLen - 1) : [],
      },
    ],
    vars: vars(),
    result: res,
  });
  return f;
}

const minWindowProblem: Problem = {
  id: "minimum-window-substring",
  title: "Minimum Window Substring",
  patternId: "sliding-window",
  difficulty: "hard",
  leetcode: { number: 76, slug: "minimum-window-substring" },
  entry: "minWindow",
  statement:
    'Return the shortest substring of s that contains every character of t, including duplicates. Return "" if there\'s none.',
  examples: [
    { args: ["ADOBECODEBANC", "ABC"], input: 's = "ADOBECODEBANC", t = "ABC"', output: '"BANC"' },
    { args: ["aa", "aa"], input: 's = "aa", t = "aa"', output: '"aa"' },
  ],
  constraints: ["1 ≤ s.length, t.length ≤ 10⁵"],
  approach: [
    { title: "Every substring", text: "Check all O(n²) substrings for containing t: O(n²·|t|)." },
    {
      title: "Expand until valid, shrink while valid",
      text: "Move right until the window contains all of t, then move left as far as possible while it stays valid, recording the shortest. Then expand again. Both pointers move forward only: O(n + m).",
    },
    {
      title: "A single missing counter",
      text: "need[ch] holds how many of ch the window still lacks (negative = extras). missing counts how many required letters are still absent, so validity is just missing === 0, an O(1) check.",
    },
  ],
  complexity: { time: "O(|s| + |t|)", space: "O(alphabet)" },
  solution: mwsSolution,
  fn: minWindow as Problem["fn"],
  trace: traceMws as Problem["trace"],
  tests: [
    { args: ["ADOBECODEBANC", "ABC"], expected: "BANC" },
    { args: ["a", "a"], expected: "a" },
    { args: ["a", "aa"], expected: "" },
    { args: ["aa", "aa"], expected: "aa" },
    { args: ["ab", "b"], expected: "b" },
  ],
  starter: "function minWindow(s, t) {\n  \n}\n",
  mistakes: [
    "Ignoring duplicates in t (\"aa\" needs two a's): count, don't use a Set.",
    "Rechecking the whole need map for validity on every step: O(26) at best, error-prone; the missing counter makes it O(1).",
    "Recording the best window after shrinking instead of before removing the left character.",
  ],
  followUps: [
    "Return the length only, or the window's indices.",
    "Very long s with few relevant letters: filter s to positions of letters in t first, then slide over that list.",
  ],
  sayIt:
    "Classic expand-and-shrink. I count what t needs; moving right, each letter that was still needed reduces a missing counter. When missing hits 0 the window is valid, so I record it and shrink from the left until it becomes invalid again, then keep expanding. Each pointer moves at most n times: O(n + m).",
};

export const slidingWindow: Pattern = {
  id: "sliding-window",
  title: "Sliding window",
  summary:
    "A contiguous range [left, right] that slides over an array or string, updated in O(1) as elements enter and leave, instead of recomputing every subarray. Fixed-size windows slide one step at a time; variable windows grow on the right and shrink on the left while a condition breaks.",
  signals: [
    '"Longest / shortest / maximum … contiguous subarray or substring"',
    '"Every window of size k" → a fixed window',
    '"At most k …" or "contains all of …" → a variable window that shrinks when the rule breaks',
    "Brute force rechecks overlapping subarrays → reuse the overlap",
  ],
  template: `// Fixed size k
let sum = 0;
for (let i = 0; i < k; i++) sum += nums[i];
for (let right = k; right < nums.length; right++) {
  sum += nums[right] - nums[right - k];   // one in, one out
}

// Variable size: grow right, shrink left while invalid
let left = 0;
for (let right = 0; right < n; right++) {
  add(items[right]);
  while (!valid()) {
    remove(items[left]);
    left++;
  }
  best = Math.max(best, right - left + 1);
}`,
  gotchas: [
    "Window length is right − left + 1.",
    "Shrink with while, not if: several elements may need to leave.",
    "Shrinking only works when adding helps and removing hurts (e.g. positive numbers). With negatives, use prefix sums.",
    "Delete Map keys whose count reaches 0 if you compare sizes.",
    'For "shortest" answers start best at Infinity and convert to 0 or "" at the end.',
  ],
  problems: [
    maxAverageProblem,
    stockProblem,
    longestSubstringProblem,
    maxOnesIIIProblem,
    charReplacementProblem,
    minLenProblem,
    permutationProblem,
    minWindowProblem,
  ],
  related: [
    {
      patternId: "basics",
      problemId: "max-consecutive-ones",
      title: "Maximum consecutive 1s (k = 0)",
    },
  ],
};
