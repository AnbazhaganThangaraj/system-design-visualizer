import { show } from "../runner";
import type { Frame, Pattern, Problem } from "../types";
import { lineOf, q, range } from "./helpers";

// ───────────────────────────── Valid Parentheses ─────────────────────────────

const vpSolution = `function isValid(s) {
  const pairs = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const ch of s) {
    if (ch === "(" || ch === "[" || ch === "{") {
      stack.push(ch);
    } else {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}`;

const PAIRS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

function isValid(s: string): boolean {
  const stack: string[] = [];
  for (const ch of s) {
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (stack.pop() !== PAIRS[ch]) return false;
  }
  return stack.length === 0;
}

function traceVp(s: string): Frame[] {
  const L = (x: string) => lineOf(vpSolution, x);
  const chars = [...s];
  const stack: string[] = [];
  const f: Frame[] = [
    {
      line: L("const stack = []"),
      note: "Every closer must match the most recent unmatched opener: last in, first out. That's a stack.",
      arrays: [{ label: "s", items: chars }, { label: "stack", items: [] }],
    },
  ];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const view = (marked?: number[]) => [
      { label: "s", items: chars, pointers: { i }, done: range(i) },
      { label: "stack", items: [...stack], marked },
    ];
    if ("([{".includes(ch)) {
      stack.push(ch);
      f.push({ line: L("stack.push(ch)"), note: `${q(ch)} opens: push it and wait for its closer.`, arrays: view([stack.length - 1]) });
    } else {
      const top = stack.pop();
      if (top !== PAIRS[ch]) {
        f.push({
          line: L("if (stack.pop() !== pairs[ch]) return false"),
          note: top === undefined ? `${q(ch)} closes, but nothing is open. Invalid.` : `${q(ch)} needs ${q(PAIRS[ch])} on top, but the top is ${q(top)}. Invalid.`,
          arrays: view(),
          result: "false",
        });
        return f;
      }
      f.push({ line: L("if (stack.pop() !== pairs[ch]) return false"), note: `${q(ch)} matches the ${q(top!)} on top: pop it.`, arrays: view() });
    }
  }
  const ok = stack.length === 0;
  f.push({
    line: L("return stack.length === 0"),
    note: ok ? "End of string with an empty stack: everything was closed in the right order." : `End of string, but ${stack.length} opener${stack.length > 1 ? "s are" : " is"} still waiting. Invalid.`,
    arrays: [{ label: "stack", items: [...stack] }],
    result: String(ok),
  });
  return f;
}

const validParensProblem: Problem = {
  id: "valid-parentheses",
  title: "Valid Parentheses",
  patternId: "stack",
  difficulty: "easy",
  leetcode: { number: 20, slug: "valid-parentheses" },
  entry: "isValid",
  statement:
    "Given a string of the characters ()[]{}, return true if every bracket is closed by the same type, in the correct order.",
  examples: [
    { args: ["([]{})"], input: 's = "([]{})"', output: "true" },
    { args: ["([)]"], input: 's = "([)]"', output: "false", explain: "] arrives while ( is the most recent opener" },
    { args: ["(("], input: 's = "(("', output: "false" },
  ],
  constraints: ["1 ≤ s.length ≤ 10⁴", "Only ()[]{}"],
  approach: [
    { title: "Counting isn't enough", text: "Counters per type accept \"([)]\": the counts balance but the nesting is wrong. Order matters." },
    { title: "Stack of openers", text: "Push openers. A closer must match the top of the stack; pop it. At the end the stack must be empty." },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: vpSolution,
  fn: isValid as Problem["fn"],
  trace: traceVp as Problem["trace"],
  tests: [
    { args: ["([]{})"], expected: true },
    { args: ["([)]"], expected: false },
    { args: ["(("], expected: false },
    { args: ["]"], expected: false },
    { args: ["{[()()]}"], expected: true },
    { args: ["()"], expected: true },
  ],
  starter: "function isValid(s) {\n  \n}\n",
  mistakes: [
    "Forgetting the final check: \"((\" never fails inside the loop.",
    "Popping from an empty stack without handling it (in JavaScript pop() gives undefined, which happens to fail the comparison).",
    "Counting brackets instead of using a stack.",
  ],
  followUps: [
    "Minimum additions to make it valid (LeetCode 921): count unmatched openers and closers.",
    "Longest valid parentheses substring (LeetCode 32): a stack of indices.",
    "Where it's real: matching tags in an HTML parser, checking JSON or expression syntax.",
  ],
  sayIt:
    "Brackets must close in reverse order of opening, so I use a stack. Openers are pushed; each closer must match the opener on top, which I pop. Any mismatch, or anything left on the stack at the end, means invalid. O(n) time and space.",
};

// ───────────────────────────── Next Greater Element ─────────────────────────────

const ngeSolution = `function nextGreater(nums) {
  const result = new Array(nums.length).fill(-1);
  const stack = []; // indexes still waiting for a greater value
  for (let i = 0; i < nums.length; i++) {
    while (stack.length && nums[i] > nums[stack[stack.length - 1]]) {
      result[stack.pop()] = nums[i];
    }
    stack.push(i);
  }
  return result;
}`;

function nextGreater(nums: number[]): number[] {
  const result = new Array<number>(nums.length).fill(-1);
  const stack: number[] = [];
  for (let i = 0; i < nums.length; i++) {
    while (stack.length && nums[i] > nums[stack[stack.length - 1]]) result[stack.pop()!] = nums[i];
    stack.push(i);
  }
  return result;
}

function traceNge(nums: number[]): Frame[] {
  const L = (x: string) => lineOf(ngeSolution, x);
  const result: (number | string)[] = nums.map(() => "·");
  const stack: number[] = [];
  const f: Frame[] = [
    {
      line: L("const stack = []"),
      note: "The stack holds indexes that haven't found a greater value yet. Their values are decreasing from bottom to top: a monotonic stack.",
      arrays: [{ label: "nums", items: nums }, { label: "result", items: [...result] }],
    },
  ];
  for (let i = 0; i < nums.length; i++) {
    const popped: number[] = [];
    while (stack.length && nums[i] > nums[stack[stack.length - 1]]) {
      const j = stack.pop()!;
      result[j] = nums[i];
      popped.push(j);
    }
    if (popped.length)
      f.push({
        line: L("result[stack.pop()] = nums[i]"),
        note: `${nums[i]} is greater than ${popped.map((j) => nums[j]).join(", ")} waiting on the stack: it's their next greater element. Pop them.`,
        arrays: [
          { label: "nums", items: nums, pointers: { i }, marked: popped },
          { label: "result", items: [...result], marked: popped },
        ],
        vars: { stack: show(stack.map((j) => nums[j])) },
      });
    stack.push(i);
    f.push({
      line: L("stack.push(i)"),
      note: `Push index ${i} (${nums[i]}) to wait for something bigger.`,
      arrays: [
        { label: "nums", items: nums, pointers: { i } },
        { label: "result", items: [...result] },
      ],
      vars: { "stack (values)": show(stack.map((j) => nums[j])) },
    });
  }
  const ans = nextGreater(nums);
  f.push({
    line: L("return result"),
    note: `Whatever is left on the stack (${show(stack.map((j) => nums[j]))}) never found a greater value: it keeps -1. Each index is pushed and popped at most once, so this is O(n).`,
    arrays: [{ label: "result", items: ans }],
    result: show(ans),
  });
  return f;
}

const ngeProblem: Problem = {
  id: "next-greater-element",
  title: "Next Greater Element",
  patternId: "stack",
  difficulty: "medium",
  entry: "nextGreater",
  statement:
    "For each element, find the first element to its right that is greater. Return those values, with -1 where there's none.",
  examples: [
    { args: [[2, 1, 2, 4, 3]], input: "nums = [2, 1, 2, 4, 3]", output: "[4, 2, 4, -1, -1]" },
    { args: [[5, 4, 3]], input: "nums = [5, 4, 3]", output: "[-1, -1, -1]" },
  ],
  constraints: ["1 ≤ nums.length ≤ 10⁵"],
  approach: [
    { title: "Brute force", text: "For each element scan to the right until something is bigger: O(n²) on a decreasing array." },
    { title: "Monotonic stack", text: "Walk left to right keeping a stack of indexes still waiting. A new value resolves every smaller value on top of the stack, then waits itself. Values on the stack are always decreasing." },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: ngeSolution,
  fn: nextGreater as Problem["fn"],
  trace: traceNge as Problem["trace"],
  tests: [
    { args: [[2, 1, 2, 4, 3]], expected: [4, 2, 4, -1, -1] },
    { args: [[5, 4, 3]], expected: [-1, -1, -1] },
    { args: [[1, 2, 3]], expected: [2, 3, -1] },
    { args: [[3, 3, 4]], expected: [4, 4, -1] },
    { args: [[7]], expected: [-1] },
  ],
  starter: "function nextGreater(nums) {\n  \n}\n",
  mistakes: [
    "Storing values instead of indexes on the stack: then you can't tell which result slot to fill.",
    ">= instead of >: equal values aren't greater (test 4).",
    "Thinking the nested while makes it O(n²): each index is pushed once and popped at most once.",
  ],
  followUps: [
    "Circular array (LeetCode 503): loop twice over the indexes with i % n.",
    "Next Greater Element I (LeetCode 496): run this on nums2 and look the answers up in a map.",
    "Previous smaller element: walk the same way but keep an increasing stack; it's the building block of Largest Rectangle in Histogram (84).",
  ],
  sayIt:
    "I keep a stack of indexes whose next greater element I haven't found, with their values decreasing. For each new value, I pop every smaller value off the top and record the new value as their answer, then push the current index. Whatever remains gets -1. Every index is pushed and popped once, so it's O(n).",
};

// ───────────────────────────── Daily Temperatures ─────────────────────────────

const dtSolution = `function dailyTemperatures(temps) {
  const answer = new Array(temps.length).fill(0);
  const stack = []; // indexes of days waiting for a warmer day
  for (let i = 0; i < temps.length; i++) {
    while (stack.length && temps[i] > temps[stack[stack.length - 1]]) {
      const day = stack.pop();
      answer[day] = i - day;
    }
    stack.push(i);
  }
  return answer;
}`;

function dailyTemperatures(temps: number[]): number[] {
  const answer = new Array<number>(temps.length).fill(0);
  const stack: number[] = [];
  for (let i = 0; i < temps.length; i++) {
    while (stack.length && temps[i] > temps[stack[stack.length - 1]]) {
      const day = stack.pop()!;
      answer[day] = i - day;
    }
    stack.push(i);
  }
  return answer;
}

function traceDt(temps: number[]): Frame[] {
  const L = (x: string) => lineOf(dtSolution, x);
  const answer = temps.map(() => 0);
  const stack: number[] = [];
  const f: Frame[] = [
    {
      line: L("const stack = []"),
      note: "Same idea as next greater element, but the answer is a distance in days, so the stack must hold indexes.",
      arrays: [{ label: "temps", items: temps }, { label: "answer", items: [...answer] }],
    },
  ];
  for (let i = 0; i < temps.length; i++) {
    const popped: number[] = [];
    while (stack.length && temps[i] > temps[stack[stack.length - 1]]) {
      const day = stack.pop()!;
      answer[day] = i - day;
      popped.push(day);
    }
    if (popped.length)
      f.push({
        line: L("answer[day] = i - day"),
        note: `Day ${i} (${temps[i]}°) is warmer than ${popped.map((d) => `day ${d} (${temps[d]}°)`).join(", ")}: each waited ${popped.map((d) => i - d).join(", ")} day(s).`,
        arrays: [
          { label: "temps", items: temps, pointers: { i }, marked: popped },
          { label: "answer", items: [...answer], marked: popped },
        ],
      });
    stack.push(i);
    f.push({
      line: L("stack.push(i)"),
      note: `Day ${i} waits for a warmer day.`,
      arrays: [{ label: "temps", items: temps, pointers: { i } }, { label: "answer", items: [...answer] }],
      vars: { "stack (days)": show(stack) },
    });
  }
  f.push({
    line: L("return answer"),
    note: `Days still on the stack (${show(stack)}) never got warmer: 0.`,
    arrays: [{ label: "answer", items: [...answer] }],
    result: show(answer),
  });
  return f;
}

const dailyTempsProblem: Problem = {
  id: "daily-temperatures",
  title: "Daily Temperatures",
  patternId: "stack",
  difficulty: "medium",
  leetcode: { number: 739, slug: "daily-temperatures" },
  entry: "dailyTemperatures",
  statement:
    "Given daily temperatures, return for each day how many days you have to wait for a warmer one, or 0 if it never comes.",
  examples: [
    { args: [[73, 74, 75, 71, 69, 72, 76, 73]], input: "temps = [73, 74, 75, 71, 69, 72, 76, 73]", output: "[1, 1, 4, 2, 1, 1, 0, 0]" },
    { args: [[30, 60, 90]], input: "temps = [30, 60, 90]", output: "[1, 1, 0]" },
  ],
  constraints: ["1 ≤ temps.length ≤ 10⁵", "30 ≤ temps[i] ≤ 100"],
  approach: [
    { title: "Brute force", text: "Scan forward from every day: O(n²)." },
    { title: "Monotonic stack of indexes", text: "Days waiting for a warmer day sit on a stack with decreasing temperatures. Each new day pops every colder day and records the gap i - day." },
  ],
  complexity: { time: "O(n)", space: "O(n)" },
  solution: dtSolution,
  fn: dailyTemperatures as Problem["fn"],
  trace: traceDt as Problem["trace"],
  tests: [
    { args: [[73, 74, 75, 71, 69, 72, 76, 73]], expected: [1, 1, 4, 2, 1, 1, 0, 0] },
    { args: [[30, 60, 90]], expected: [1, 1, 0] },
    { args: [[90, 80, 70]], expected: [0, 0, 0] },
    { args: [[50, 50, 51]], expected: [2, 1, 0] },
  ],
  starter: "function dailyTemperatures(temps) {\n  \n}\n",
  mistakes: [
    "Pushing temperatures instead of indexes: you can't compute the distance.",
    "Using >= : an equally warm day isn't warmer (test 4).",
  ],
  followUps: [
    "Stock Span (LeetCode 901): the same stack looking backwards.",
    "Solve it from the right with the 'jump' trick and O(1) extra space.",
  ],
  sayIt:
    "It's next greater element where the answer is a distance. I keep a stack of day indexes with decreasing temperatures; each new day pops every colder day off the top and records i minus that day. Days left on the stack keep 0. O(n), since each day is pushed and popped once.",
};

// ───────────────────────────── Min Stack ─────────────────────────────

const msSolution = `class MinStack {
  constructor() {
    this.stack = [];
    this.mins = []; // mins[i] = minimum of stack[0..i]
  }
  push(x) {
    this.stack.push(x);
    const min = this.mins.length ? Math.min(x, this.getMin()) : x;
    this.mins.push(min);
  }
  pop() {
    this.stack.pop();
    this.mins.pop();
  }
  top() {
    return this.stack[this.stack.length - 1];
  }
  getMin() {
    return this.mins[this.mins.length - 1];
  }
}`;

const msHarness = `function __harness(MinStack, ops) {
  const s = new MinStack();
  return ops.map(([op, x]) => {
    if (op === "push") return s.push(x), null;
    if (op === "pop") return s.pop(), null;
    return s[op]();
  });
}`;

type MsOp = ["push", number] | ["pop"] | ["top"] | ["getMin"];

function msRun(ops: MsOp[]) {
  const stack: number[] = [];
  const mins: number[] = [];
  const out: (number | null)[] = [];
  const snaps: { op: MsOp; got: number | null; stack: number[]; mins: number[] }[] = [];
  for (const op of ops) {
    let got: number | null = null;
    if (op[0] === "push") {
      stack.push(op[1]);
      mins.push(mins.length ? Math.min(op[1], mins[mins.length - 1]) : op[1]);
    } else if (op[0] === "pop") {
      stack.pop();
      mins.pop();
    } else if (op[0] === "top") got = stack[stack.length - 1];
    else got = mins[mins.length - 1];
    out.push(got);
    snaps.push({ op, got, stack: [...stack], mins: [...mins] });
  }
  return { out, snaps };
}

function traceMs(ops: MsOp[]): Frame[] {
  const L = (x: string) => lineOf(msSolution, x);
  const { out, snaps } = msRun(ops);
  const f: Frame[] = [
    {
      line: L("this.mins = []"),
      note: "Two stacks side by side: the values, and the minimum so far at each height. When you pop, the old minimum is right there underneath.",
      arrays: [{ label: "stack", items: [] }, { label: "mins", items: [] }],
    },
  ];
  for (const s of snaps) {
    const top = s.stack.length - 1;
    const arrays = [
      { label: "stack", items: s.stack, marked: top >= 0 ? [top] : [] },
      { label: "mins", items: s.mins, marked: top >= 0 ? [top] : [] },
    ];
    if (s.op[0] === "push")
      f.push({ line: L("this.mins.push(min)"), note: `push(${s.op[1]}): the minimum at this height is min(${s.op[1]}, previous min) = ${s.mins[top]}.`, arrays });
    else if (s.op[0] === "pop")
      f.push({ line: L("this.mins.pop()"), note: "pop(): remove from both stacks. The minimum goes back to what it was before that push, with no searching.", arrays });
    else
      f.push({
        line: s.op[0] === "top" ? L("return this.stack[this.stack.length - 1]") : L("return this.mins[this.mins.length - 1]"),
        note: `${s.op[0]}() → ${s.got}.`,
        arrays,
      });
  }
  f.push({ line: L("getMin() {"), note: "Every operation is O(1).", result: show(out) });
  return f;
}

const MS_EX: MsOp[] = [["push", -2], ["push", 0], ["push", -3], ["getMin"], ["pop"], ["top"], ["getMin"]];

const minStackProblem: Problem = {
  id: "min-stack",
  title: "Min Stack",
  patternId: "stack",
  difficulty: "medium",
  leetcode: { number: 155, slug: "min-stack" },
  entry: "MinStack",
  statement:
    "Design a class MinStack with push(x), pop(), top() and getMin(), all in O(1) time. Tests return the results of top and getMin, with null for push and pop.",
  examples: [
    { args: [MS_EX], input: "push(-2) push(0) push(-3) getMin() pop() top() getMin()", output: show(msRun(MS_EX).out) },
    { args: [[["push", 5], ["push", 5], ["pop"], ["getMin"]]], input: "push(5) push(5) pop() getMin()", output: "[null, null, null, 5]" },
  ],
  constraints: ["All operations O(1)", "pop, top and getMin are only called on a non-empty stack"],
  approach: [
    { title: "One variable for the min", text: "Breaks on pop: when the minimum is removed you'd have to scan for the next one, which is O(n)." },
    { title: "A parallel stack of minimums", text: "Alongside each value, store the minimum of everything at or below it. Popping both stacks restores the previous minimum for free." },
  ],
  complexity: { time: "O(1) per operation", space: "O(n)" },
  solution: msSolution,
  harness: msHarness,
  trace: traceMs as Problem["trace"],
  tests: [
    { args: [MS_EX], expected: msRun(MS_EX).out },
    { args: [[["push", 5], ["push", 5], ["pop"], ["getMin"]]], expected: [null, null, null, 5] },
    { args: [[["push", 3], ["push", 1], ["push", 2], ["pop"], ["pop"], ["getMin"], ["top"]]], expected: [null, null, null, null, null, 3, 3] },
  ],
  starter: "class MinStack {\n  constructor() {\n    \n  }\n  push(x) {\n    \n  }\n  pop() {\n    \n  }\n  top() {\n    \n  }\n  getMin() {\n    \n  }\n}\n",
  mistakes: [
    "Keeping only one min variable: after popping the minimum, getMin is wrong (test 3).",
    "Only pushing to mins when x < current min, then popping mins whenever the values match: works, but duplicates of the min need <=, not < (test 2).",
  ],
  followUps: [
    "Save space: store [value, minSoFar] pairs, or push to mins only when x <= current min.",
    "Max stack with popMax (LeetCode 716): harder, needs a sorted structure.",
    "A queue with O(1) max: the monotonic deque behind Sliding Window Maximum (239).",
  ],
  sayIt:
    "I keep a second stack where each entry is the minimum of everything at or below that height. push stores min(x, current min); pop removes from both, so the previous minimum is restored without searching. Every operation is O(1).",
};

export const stack: Pattern = {
  id: "stack",
  title: "Stack & monotonic stack",
  summary:
    "Last in, first out. A plain stack matches nested things (brackets, tags, undo). A monotonic stack, kept increasing or decreasing, answers 'next greater / next smaller' for every element in one O(n) pass.",
  signals: [
    "Matching pairs that nest: brackets, tags, function calls",
    "\"Next greater\", \"next smaller\", \"how many days until…\" for every element",
    "Undo, back button, expression evaluation",
    "Need the previous state back after removing something (min stack)",
  ],
  template: `// Monotonic stack: next greater element for every index
const result = new Array(n).fill(-1);
const stack = [];                    // indexes, values decreasing
for (let i = 0; i < n; i++) {
  while (stack.length && nums[i] > nums[stack.at(-1)]) {
    result[stack.pop()] = nums[i];   // nums[i] resolves the waiting index
  }
  stack.push(i);
}`,
  gotchas: [
    "Store indexes on the stack when you need distances or positions.",
    "> vs >=: decide whether equal values count as greater.",
    "Check the stack isn't empty before reading its top.",
    "The nested while is still O(n): each index is pushed and popped once.",
  ],
  problems: [validParensProblem, ngeProblem, dailyTempsProblem, minStackProblem],
};
