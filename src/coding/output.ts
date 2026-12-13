import { reactOutputQuestions } from "./reactOutput";

/** "What does this print?" questions from JavaScript interviews. Every answer is verified by running the code. */

export type OutputTopic =
  | "Scope & closures"
  | "Hoisting"
  | "this"
  | "Event loop"
  | "Promises"
  | "Objects & references"
  | "Types & coercion"
  | "Classes & prototypes"
  | "Getters & generators"
  | "React rendering";

export interface OutputQuestion {
  id: string;
  title: string;
  topic: OutputTopic;
  code: string;
  /** Exactly what console.log prints, one entry per line. */
  output: string[];
  /** Four candidate outputs (lines joined with "\n"); one equals `output`. */
  options: string[];
  explain: string;
  /** Step-by-step for event-loop questions: what's on the stack and in each queue. */
  steps?: string[];
  /** The fix or the follow-up an interviewer usually asks. */
  followUp?: string;
  /** React question: the code defines App; it's mounted, then these actions happen. */
  react?: { actions: ("click" | "unmount")[]; scenario: string };
}

export const outputTopics: OutputTopic[] = [
  "Scope & closures",
  "Hoisting",
  "this",
  "Event loop",
  "Promises",
  "Objects & references",
  "Types & coercion",
  "Classes & prototypes",
  "Getters & generators",
  "React rendering",
];

const jsQuestions: OutputQuestion[] = [
  {
    id: "var-in-loop",
    title: "var in a loop with setTimeout",
    topic: "Scope & closures",
    code: `for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}`,
    output: ["3", "3", "3"],
    options: ["0\n1\n2", "3\n3\n3", "0\n0\n0", "undefined\nundefined\nundefined"],
    explain:
      "var is function-scoped, so there's a single i shared by every callback. The callbacks only run after the loop has finished, when i is 3, so all three print 3.",
    followUp:
      "Fix it with let (a new binding per iteration), or capture the value with an IIFE / setTimeout's extra argument: setTimeout(console.log, 0, i).",
  },
  {
    id: "let-in-loop",
    title: "let in a loop with setTimeout",
    topic: "Scope & closures",
    code: `for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}`,
    output: ["0", "1", "2"],
    options: ["3\n3\n3", "0\n1\n2", "2\n2\n2", "0\n0\n0"],
    explain:
      "let in a for loop creates a fresh binding for each iteration, and each callback closes over its own i: 0, 1, 2.",
  },
  {
    id: "closure-counter",
    title: "Two counters from one factory",
    topic: "Scope & closures",
    code: `function makeCounter() {
  let count = 0;
  return () => ++count;
}
const a = makeCounter();
const b = makeCounter();
a();
a();
console.log(a(), b());`,
    output: ["3 1"],
    options: ["3 3", "3 1", "1 1", "2 1"],
    explain:
      "Each call to makeCounter creates a new count variable, and the returned function keeps it alive (a closure). a has been called three times; b has its own count and has been called once.",
    followUp:
      "This is how private state works in JavaScript without classes, and why React hooks capture values.",
  },
  {
    id: "hoisting-var-function",
    title: "Using var and a function before they're declared",
    topic: "Hoisting",
    code: `console.log(a);
var a = 1;
console.log(greet());
function greet() {
  return "hoisted";
}`,
    output: ["undefined", "hoisted"],
    options: ["1\nhoisted", "undefined\nhoisted", "ReferenceError", "undefined\nTypeError"],
    explain:
      "var declarations are hoisted and initialised to undefined; the assignment = 1 stays where it is. Function declarations are hoisted with their body, so greet() works before its line.",
    followUp:
      "A function expression (var greet = function () {}) would throw a TypeError: greet is undefined at that point.",
  },
  {
    id: "temporal-dead-zone",
    title: "let before its declaration",
    topic: "Hoisting",
    code: `try {
  console.log(x);
  let x = 1;
} catch (e) {
  console.log(e.name);
}`,
    output: ["ReferenceError"],
    options: ["undefined", "1", "ReferenceError", "TypeError"],
    explain:
      "let and const are hoisted too, but not initialised. Reading them before the declaration line is the temporal dead zone (TDZ), which throws a ReferenceError.",
  },
  {
    id: "lost-this",
    title: "Calling a method without its object",
    topic: "this",
    code: `"use strict";
const user = {
  name: "Jay",
  greet() {
    return "Hi " + this.name;
  },
};
const greet = user.greet;
console.log(user.greet());
try {
  console.log(greet());
} catch (e) {
  console.log(e.name);
}
console.log(greet.call({ name: "Asha" }));`,
    output: ["Hi Jay", "TypeError", "Hi Asha"],
    options: [
      "Hi Jay\nHi Jay\nHi Asha",
      "Hi Jay\nTypeError\nHi Asha",
      "Hi Jay\nHi undefined\nHi Asha",
      "Hi Jay\nTypeError\nTypeError",
    ],
    explain:
      "this is decided by how a function is called, not where it's defined. user.greet() sets this to user. A bare greet() call has this = undefined in strict mode, so this.name throws. call sets this explicitly.",
    followUp:
      "Fix it with user.greet.bind(user), or call it as a method. This is the classic bug when passing a method as a callback (onClick={this.handleClick}).",
  },
  {
    id: "arrow-this",
    title: "Arrow function inside a method",
    topic: "this",
    code: `const counter = {
  count: 0,
  start() {
    [1, 2, 3].forEach(() => this.count++);
    return this.count;
  },
};
console.log(counter.start());`,
    output: ["3"],
    options: ["0", "3", "NaN", "TypeError"],
    explain:
      "Arrow functions don't have their own this; they use the this of the surrounding function. Inside start(), this is counter, so the arrow increments counter.count three times.",
    followUp:
      "With forEach(function () { this.count++ }) the callback gets its own this (undefined in strict mode), which throws or touches the wrong object.",
  },
  {
    id: "event-loop-basics",
    title: "setTimeout vs Promise",
    topic: "Event loop",
    code: `console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");`,
    output: ["A", "D", "C", "B"],
    options: ["A\nB\nC\nD", "A\nD\nB\nC", "A\nD\nC\nB", "A\nC\nD\nB"],
    explain:
      "Synchronous code runs first (A, D). Then the microtask queue (promise callbacks) is emptied completely (C). Only then does the event loop take the next macrotask, the timer (B), even with a 0 ms delay.",
    steps: [
      "Run the script: print A.",
      "setTimeout: its callback goes to the macrotask (timer) queue.",
      "Promise.then: its callback goes to the microtask queue.",
      "Print D. The script is done; the call stack is empty.",
      "Drain microtasks: print C.",
      "Next macrotask: the timer, print B.",
    ],
  },
  {
    id: "async-await-order",
    title: "Where await pauses",
    topic: "Event loop",
    code: `async function run() {
  console.log("1");
  await null;
  console.log("2");
}
console.log("3");
run();
console.log("4");`,
    output: ["3", "1", "4", "2"],
    options: ["3\n1\n2\n4", "1\n2\n3\n4", "3\n1\n4\n2", "3\n4\n1\n2"],
    explain:
      'An async function runs synchronously until its first await. await then schedules the rest of the function as a microtask, so control returns to the caller (4) before "2" prints.',
    steps: [
      "Print 3.",
      "Call run(): print 1 synchronously.",
      "await null: the rest of run() is queued as a microtask; run returns a pending promise.",
      "Print 4. The script is done.",
      "Drain microtasks: run() resumes and prints 2.",
    ],
  },
  {
    id: "microtasks-then-timers",
    title: "Microtasks queued by microtasks",
    topic: "Event loop",
    code: `setTimeout(() => console.log("timeout 1"), 0);
Promise.resolve()
  .then(() => {
    console.log("then 1");
    setTimeout(() => console.log("timeout 2"), 0);
  })
  .then(() => console.log("then 2"));
queueMicrotask(() => console.log("microtask"));
console.log("sync");`,
    output: ["sync", "then 1", "microtask", "then 2", "timeout 1", "timeout 2"],
    options: [
      "sync\nthen 1\nthen 2\nmicrotask\ntimeout 1\ntimeout 2",
      "sync\ntimeout 1\nthen 1\nmicrotask\nthen 2\ntimeout 2",
      "sync\nthen 1\nmicrotask\nthen 2\ntimeout 1\ntimeout 2",
      "sync\nmicrotask\nthen 1\nthen 2\ntimeout 2\ntimeout 1",
    ],
    explain:
      "The microtask queue is first-in, first-out and drained completely before any timer. then 1 and the queueMicrotask callback are queued during the script, in that order. then 2 is only queued when then 1 finishes, so it goes after microtask. timeout 2 is queued after timeout 1, so it runs last.",
    steps: [
      "Script: timer 1 → macrotasks; then 1 → microtasks; microtask → microtasks; print sync.",
      "Microtasks: then 1 runs (prints, queues timer 2), which queues then 2.",
      "Microtasks: microtask prints.",
      "Microtasks: then 2 prints. The queue is empty.",
      "Macrotasks: timeout 1, then timeout 2.",
    ],
  },
  {
    id: "promise-chain-errors",
    title: "Errors in a promise chain",
    topic: "Promises",
    code: `Promise.resolve(1)
  .then((x) => {
    throw new Error("oops " + x);
  })
  .then(() => console.log("skipped"))
  .catch((e) => {
    console.log(e.message);
    return 2;
  })
  .then((x) => console.log("after catch", x))
  .finally(() => console.log("finally"));`,
    output: ["oops 1", "after catch 2", "finally"],
    options: [
      "skipped\noops 1\nfinally",
      "oops 1\nafter catch 2\nfinally",
      "oops 1\nfinally",
      "oops 1\nafter catch undefined\nfinally",
    ],
    explain:
      "A throw inside then rejects the chain, so the next then is skipped until a catch handles it. catch returns 2, which turns the chain back into a fulfilled one, so the following then receives 2. finally runs at the end either way.",
    followUp: "If catch didn't return anything, the next then would receive undefined.",
  },
  {
    id: "spread-is-shallow",
    title: "Copying an object with spread",
    topic: "Objects & references",
    code: `const a = { x: 1, inner: { y: 1 } };
const b = { ...a };
b.x = 2;
b.inner.y = 2;
console.log(a.x, a.inner.y);`,
    output: ["1 2"],
    options: ["1 1", "2 2", "1 2", "2 1"],
    explain:
      "Spread makes a shallow copy: b gets its own x, but b.inner is the same object as a.inner. Changing b.inner.y changes it for both.",
    followUp:
      "For a deep copy use structuredClone(a). In React state updates, copy each level you change: { ...a, inner: { ...a.inner, y: 2 } }.",
  },
  {
    id: "map-parseint",
    title: "['1', '2', '3'].map(parseInt)",
    topic: "Types & coercion",
    code: `console.log(["1", "2", "3"].map(parseInt));`,
    output: ["[1, NaN, NaN]"],
    options: ["[1, 2, 3]", "[1, NaN, NaN]", "[NaN, NaN, NaN]", "[1, NaN, 3]"],
    explain:
      "map calls its callback with (element, index, array), and parseInt's second parameter is the radix. So the calls are parseInt('1', 0) → 1 (radix 0 means auto), parseInt('2', 1) → NaN (radix 1 is invalid), and parseInt('3', 2) → NaN (3 isn't a binary digit).",
    followUp: "Use .map(Number) or .map((s) => parseInt(s, 10)).",
  },
  {
    id: "coercion-basics",
    title: "Type quirks",
    topic: "Types & coercion",
    code: `console.log(typeof null);
console.log(1 + "2" - 1);
console.log(0.1 + 0.2 === 0.3);
console.log(NaN === NaN);`,
    output: ["object", "11", "false", "false"],
    options: [
      "null\n2\ntrue\ntrue",
      "object\n11\nfalse\nfalse",
      "object\n2\nfalse\ntrue",
      "null\n11\nfalse\nfalse",
    ],
    explain:
      "typeof null is 'object', a bug kept for compatibility. 1 + '2' concatenates to '12' (+ with a string joins), then '12' - 1 converts back to a number: 11. 0.1 + 0.2 is 0.30000000000000004 in floating point. NaN is the only value not equal to itself.",
    followUp:
      "Check NaN with Number.isNaN(x); compare decimals with Math.abs(a - b) < Number.EPSILON.",
  },
  {
    id: "loose-equality",
    title: "== vs ===",
    topic: "Types & coercion",
    code: `console.log(null == undefined, null === undefined);
console.log([] == false, [0] == false);
console.log("5" == 5, "5" === 5);`,
    output: ["true false", "true true", "true false"],
    options: [
      "true false\nfalse false\ntrue false",
      "false false\ntrue true\ntrue false",
      "true false\ntrue true\ntrue false",
      "true true\ntrue true\ntrue true",
    ],
    explain:
      "== converts types before comparing; === doesn't. null == undefined is a special case (true). [] == false: false becomes 0, [] becomes '' and then 0, so true. [0] becomes '0', then 0: true. '5' == 5 converts the string: true. Every === here compares different types: false.",
    followUp:
      "Use === everywhere; the one common exception is x == null to check for both null and undefined.",
  },
  {
    id: "class-hoisting",
    title: "Classes aren't hoisted like functions",
    topic: "Classes & prototypes",
    code: `try {
  const p = new Point();
} catch (e) {
  console.log(e.constructor.name);
}
class Point {}
console.log(typeof Point);`,
    output: ["ReferenceError", "function"],
    options: ["undefined\nfunction", "ReferenceError\nfunction", "TypeError\nobject", "ReferenceError\nclass"],
    explain:
      "Class declarations are hoisted but, like let and const, stay in the temporal dead zone until the line that defines them runs. Using Point before that throws a ReferenceError. Under the hood a class is a function, so typeof gives 'function'.",
    followUp: "Function declarations are fully hoisted, so the same code with function Point() {} would work.",
  },
  {
    id: "class-arrow-vs-method",
    title: "Methods vs arrow-function fields",
    topic: "Classes & prototypes",
    code: `class Counter {
  count = 0;
  inc() {
    return ++this.count;
  }
  incArrow = () => ++this.count;
}
const c = new Counter();
const { inc, incArrow } = c;
console.log(incArrow());
try {
  inc();
} catch (e) {
  console.log(e.constructor.name);
}
console.log(c.inc());`,
    output: ["1", "TypeError", "2"],
    options: ["1\nTypeError\n2", "1\n2\n3", "TypeError\nTypeError\n1", "1\nundefined\n2"],
    explain:
      "incArrow is a class field holding an arrow function, created per instance; the arrow captures this from the constructor, so it still works when pulled off the object. inc is a normal method: called bare, this is undefined (class bodies are strict mode), so this.count throws a TypeError. c.inc() has the right this and gives 2.",
    followUp: "This is why React class components bound handlers in the constructor or used arrow-function fields.",
  },
  {
    id: "class-prototype-sharing",
    title: "Methods live on the prototype",
    topic: "Classes & prototypes",
    code: `class Dog {
  bark() {
    return "woof";
  }
  wag = () => "wag";
}
const a = new Dog();
const b = new Dog();
console.log(a.bark === b.bark);
console.log(a.wag === b.wag);
console.log(Object.keys(a));`,
    output: ["true", "false", "[\"wag\"]"],
    options: ["true\nfalse\n[\"wag\"]", "false\nfalse\n[\"bark\", \"wag\"]", "true\ntrue\n[]", "true\nfalse\n[\"bark\", \"wag\"]"],
    explain:
      "Methods are defined once on Dog.prototype and shared by every instance, so a.bark === b.bark. Class fields like wag are created per instance in the constructor: each Dog gets its own function, and it shows up as an own key.",
    followUp: "Trade-off: arrow fields keep this bound but cost one function per instance and can't be overridden via super.",
  },
  {
    id: "class-super-order",
    title: "Constructor order with extends",
    topic: "Classes & prototypes",
    code: `class Animal {
  constructor() {
    console.log("Animal", this.sound());
  }
  sound() {
    return "...";
  }
}
class Cat extends Animal {
  name = "Tom";
  constructor() {
    super();
    console.log("Cat", this.name);
  }
  sound() {
    return "meow " + this.name;
  }
}
new Cat();`,
    output: ["Animal meow undefined", "Cat Tom"],
    options: ["Animal ...\nCat Tom", "Animal meow Tom\nCat Tom", "Animal meow undefined\nCat Tom", "Cat Tom\nAnimal meow Tom"],
    explain:
      "super() runs Animal's constructor first. this is already a Cat, so this.sound() calls Cat's override. But a subclass's fields are initialised only after super() returns, so name is still undefined at that point. Then Cat's constructor continues and sees name = 'Tom'.",
    followUp: "Calling overridable methods from a base constructor is a known trap in every class-based language.",
  },
  {
    id: "class-static",
    title: "static members",
    topic: "Classes & prototypes",
    code: `class User {
  static count = 0;
  constructor() {
    User.count++;
  }
  static create() {
    return new this();
  }
}
const u = User.create();
new User();
console.log(User.count);
console.log(u.count);
console.log(typeof u.create);`,
    output: ["2", "undefined", "undefined"],
    options: ["2\nundefined\nundefined", "2\n2\nfunction", "1\nundefined\nfunction", "2\n0\nundefined"],
    explain:
      "static members belong to the class itself, not to instances. Both User.create() (new this() inside a static method means new User()) and new User() bump User.count to 2. Instances don't see static properties or methods.",
    followUp: "Reach a static from an instance with this.constructor.count.",
  },
  {
    id: "class-private",
    title: "Private fields",
    topic: "Classes & prototypes",
    code: `class Wallet {
  #balance = 100;
  get balance() {
    return this.#balance;
  }
}
const w = new Wallet();
w.balance = 500;
w["#balance"] = 1;
console.log(w.balance);
console.log(Object.keys(w));`,
    output: ["100", "[\"#balance\"]"],
    options: ["100\n[\"#balance\"]", "500\n[]", "1\n[\"#balance\"]", "100\n[]"],
    explain:
      "balance has only a getter, so assigning to it is silently ignored (outside strict mode). #balance is truly private and can't be reached with a string: w['#balance'] = 1 just creates an ordinary property whose name happens to be '#balance', which is the only own key.",
    followUp: "Before # fields, privacy was a naming convention (_balance) or a closure.",
  },
  {
    id: "getter-lazy",
    title: "A getter runs every time",
    topic: "Getters & generators",
    code: `let calls = 0;
const obj = {
  get now() {
    calls++;
    return calls;
  },
};
console.log(obj.now, obj.now);
const copy = { ...obj };
console.log(copy.now, copy.now, calls);`,
    output: ["1 2", "3 3 3"],
    options: ["1 1\n1 1 1", "1 2\n3 4 4", "1 2\n3 3 3", "1 2\n1 2 2"],
    explain:
      "A getter runs on every read, so the first line prints 1 2. Spreading reads now once (calls becomes 3) and copies the value, not the getter, so copy.now is a plain property holding 3.",
    followUp: "To copy getters themselves, use Object.defineProperties(target, Object.getOwnPropertyDescriptors(source)).",
  },
  {
    id: "getter-setter",
    title: "A setter with validation",
    topic: "Getters & generators",
    code: `const temp = {
  _c: 0,
  get f() {
    return this._c * 9 / 5 + 32;
  },
  set f(value) {
    this._c = (value - 32) * 5 / 9;
  },
};
temp.f = 212;
console.log(temp._c, temp.f);
console.log(JSON.stringify(temp));`,
    output: ["100 212", "{\"_c\":100,\"f\":212}"],
    options: ["100 212\n{\"_c\":100}", "100 212\n{\"_c\":100,\"f\":212}", "212 212\n{\"_c\":212,\"f\":212}", "100 212\n{\"_c\":100,\"f\":null}"],
    explain:
      "The setter converts 212\u00b0F to 100\u00b0C and stores it in _c; the getter converts back. JSON.stringify reads every enumerable property, and an accessor defined in an object literal is enumerable, so the getter is called and f appears with its value.",
    followUp: "Define a toJSON method to control what gets serialised.",
  },
  {
    id: "generator-lazy",
    title: "Generators are lazy",
    topic: "Getters & generators",
    code: `function* gen() {
  console.log("start");
  yield 1;
  console.log("middle");
  yield 2;
  console.log("end");
}
const it = gen();
console.log("created");
console.log(it.next().value);
console.log(it.next().value);
console.log(it.next().done);`,
    output: ["created", "start", "1", "middle", "2", "end", "true"],
    options: ["start\ncreated\n1\nmiddle\n2\nend\ntrue", "created\nstart\n1\nmiddle\n2\nend\ntrue", "created\nstart\nmiddle\nend\n1\n2\ntrue", "created\n1\n2\nstart\nmiddle\nend\ntrue"],
    explain:
      "Calling a generator function runs none of its body: it just returns an iterator. Each next() runs until the next yield and pauses there. The third next() runs the rest (\"end\") and reports done: true.",
    followUp: "Generators enable lazy sequences (infinite ranges, paging) and were how async/await was first built (co, redux-saga).",
  },
  {
    id: "generator-next-arg",
    title: "Passing values into next()",
    topic: "Getters & generators",
    code: `function* talk() {
  const name = yield "name?";
  const age = yield "hi " + name;
  return name + " is " + age;
}
const t = talk();
console.log(t.next("ignored").value);
console.log(t.next("Jay").value);
console.log(t.next(30).value);`,
    output: ["name?", "hi Jay", "Jay is 30"],
    options: ["name?\nhi Jay\nJay is 30", "name?\nhi ignored\nignored is Jay", "ignored\nhi Jay\nJay is 30", "name?\nhi undefined\nundefined is 30"],
    explain:
      "The value passed to next() becomes the result of the yield the generator is paused at. The first next() starts the generator; there's no paused yield yet, so 'ignored' is dropped. next('Jay') resumes the first yield with 'Jay'; next(30) resumes the second with 30, and the return value comes back as the last value.",
  },
  {
    id: "generator-spread-return",
    title: "Spreading a generator",
    topic: "Getters & generators",
    code: `function* nums() {
  yield 1;
  yield 2;
  return 3;
}
console.log([...nums()]);
for (const n of nums()) console.log(n);
const [a, ...rest] = nums();
console.log(a, rest);`,
    output: ["[1, 2]", "1", "2", "1 [2]"],
    options: ["[1, 2, 3]\n1\n2\n3\n1 [2, 3]", "[1, 2]\n1\n2\n1 [2]", "[1, 2]\n1\n2\n3\n1 [2]", "[1, 2, 3]\n1\n2\n1 [2]"],
    explain:
      "Spread, for\u2026of and destructuring all stop as soon as the iterator reports done: true, and the return value arrives on that same final step, so it's never included. Only explicit next() calls see it ({ value: 3, done: true }).",
    followUp: "Use yield for every value you want iterated; return is for a final result read by next() or by yield* in another generator.",
  },
];

export const outputQuestions: OutputQuestion[] = [...jsQuestions, ...reactOutputQuestions];

export const getOutputQuestion = (id: string) => outputQuestions.find((q) => q.id === id);
