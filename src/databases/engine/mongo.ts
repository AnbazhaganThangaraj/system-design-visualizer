import { Aggregator, Query, updateMany, updateOne } from "mingo";
import type { Collections, Doc } from "../data/seed";
import { docsToTable, type RunOutput, type StageInfo } from "./result";

type Sort = Record<string, 1 | -1>;

class Cursor {
  private sortSpec?: Sort;
  private skipN = 0;
  private limitN = 0;
  constructor(
    private readonly docs: Doc[],
    private readonly filter: Doc,
    private projection?: Doc,
  ) {}
  sort(spec: Sort) {
    this.sortSpec = spec;
    return this;
  }
  skip(n: number) {
    this.skipN = n;
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }
  project(p: Doc) {
    this.projection = p;
    return this;
  }
  toArray(): Doc[] {
    // Like MongoDB: sort, then skip, then limit, whatever order they were chained in.
    let c = new Query(this.filter).find<Doc>(this.docs, this.projection);
    if (this.sortSpec) c = c.sort(this.sortSpec);
    if (this.skipN) c = c.skip(this.skipN);
    if (this.limitN) c = c.limit(this.limitN);
    return c.all();
  }
  count() {
    return this.toArray().length;
  }
  itcount() {
    return this.count();
  }
}

function stageName(stage: Doc) {
  return Object.keys(stage)[0] ?? "?";
}

function makeCollection(name: string, cols: Collections, stagesOut: { value?: StageInfo[] }) {
  const docs = () => cols[name];
  const options = { collectionResolver: (n: string) => cols[n] ?? [] };
  return {
    find: (filter: Doc = {}, projection?: Doc) => new Cursor(docs(), filter, projection),
    findOne: (filter: Doc = {}, projection?: Doc) =>
      new Cursor(docs(), filter, projection).limit(1).toArray()[0] ?? null,
    countDocuments: (filter: Doc = {}) => new Cursor(docs(), filter).count(),
    distinct: (field: string, filter: Doc = {}) => {
      const out: unknown[] = [];
      const seen = new Set<string>();
      for (const d of new Cursor(docs(), filter).toArray()) {
        const v = field.split(".").reduce<unknown>((o, k) => (o as Doc | undefined)?.[k], d);
        for (const x of Array.isArray(v) ? v : [v]) {
          const key = JSON.stringify(x);
          if (x !== undefined && !seen.has(key)) {
            seen.add(key);
            out.push(x);
          }
        }
      }
      return out;
    },
    aggregate: (pipeline: Doc[] = []) => {
      if (!Array.isArray(pipeline))
        throw new Error("aggregate() takes an array of stages: [ {...}, {...} ]");
      // Record what every stage produced, for the stage-by-stage view.
      const stages: StageInfo[] = [];
      for (let i = 1; i <= pipeline.length; i++) {
        const out = new Aggregator(pipeline.slice(0, i), options).run(
          structuredClone(docs()),
        ) as Doc[];
        stages.push({
          stage: stageName(pipeline[i - 1]),
          count: out.length,
          sample: out.slice(0, 3),
        });
      }
      stagesOut.value = stages;
      return new Aggregator(pipeline, options).run(docs()) as Doc[];
    },
    // Indexes only change speed, not results, so the in-memory engine just reports them.
    createIndex: (keys: Doc, opts: Doc = {}) => {
      const auto = Object.entries(keys)
        .map(([k, v]) => `${k}_${String(v)}`)
        .join("_");
      const name = (opts.name as string | undefined) ?? auto;
      return `${name} (accepted: this in-memory playground doesn't build indexes; in a real MongoDB this would)`;
    },
    getIndexes: () => [{ v: 2, key: { _id: 1 }, name: "_id_" }],
    insertOne: (doc: Doc) => {
      docs().push(doc);
      return { acknowledged: true, insertedId: doc._id ?? null };
    },
    insertMany: (list: Doc[]) => {
      docs().push(...list);
      return { acknowledged: true, insertedCount: list.length };
    },
    updateOne: (filter: Doc, update: Doc) => updateOne(docs(), filter, update),
    updateMany: (filter: Doc, update: Doc) => updateMany(docs(), filter, update),
    deleteOne: (filter: Doc) => {
      const i = docs().findIndex((d) => new Query(filter).test(d));
      if (i >= 0) docs().splice(i, 1);
      return { acknowledged: true, deletedCount: i >= 0 ? 1 : 0 };
    },
    deleteMany: (filter: Doc) => {
      const q = new Query(filter);
      const before = docs().length;
      cols[name] = docs().filter((d) => !q.test(d));
      return { acknowledged: true, deletedCount: before - cols[name].length };
    },
  };
}

/** Run mongosh-style code (`db.orders.find(...)`) against in-memory collections. */
export function runMongo(code: string, cols: Collections): RunOutput {
  if (!code.trim()) return { error: "Write a query first." };
  const stagesOut: { value?: StageInfo[] } = {};
  const db = new Proxy(
    {},
    {
      get(_, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "getCollection") return (n: string) => makeCollection(n, cols, stagesOut);
        if (prop === "getCollectionNames") return () => Object.keys(cols);
        if (!(prop in cols)) {
          throw new Error(`No collection "${prop}". Collections: ${Object.keys(cols).join(", ")}.`);
        }
        return makeCollection(prop, cols, stagesOut);
      },
    },
  );
  const ISODate = (s?: string) => (s ? new Date(s) : new Date());

  const t0 = performance.now();
  let value: unknown;
  try {
    const body = code.trim().replace(/;\s*$/, "");
    let fn: (...a: unknown[]) => unknown;
    try {
      fn = new Function("db", "ISODate", `"use strict"; return (\n${body}\n);`) as typeof fn;
    } catch {
      // Several statements: the learner returns the value themselves.
      fn = new Function("db", "ISODate", `"use strict";\n${code}`) as typeof fn;
    }
    value = fn(db, ISODate);
    if (value instanceof Cursor) value = value.toArray();
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  const ms = Math.round(performance.now() - t0);
  const stages = stagesOut.value;

  if (value === undefined) {
    return { message: "Nothing returned. End with an expression such as db.orders.find(...).", ms };
  }
  if (value === null) return { message: "null (no matching document)", ms };
  if (Array.isArray(value)) {
    const docsOnly = value.every((v) => v !== null && typeof v === "object" && !Array.isArray(v));
    const table = docsOnly
      ? docsToTable(value as Doc[])
      : { columns: ["value"], rows: value.map((v) => [v]) };
    return { table, stages, ms };
  }
  if (typeof value === "object") return { table: docsToTable([value as Doc]), stages, ms };
  return { table: { columns: ["value"], rows: [[value]] }, ms };
}
