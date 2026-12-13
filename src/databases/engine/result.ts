/** A query result from either engine, as a table. */
export interface ResultTable {
  columns: string[];
  rows: unknown[][];
}

export interface StageInfo {
  stage: string;
  count: number;
  sample: Record<string, unknown>[];
}

export interface RunOutput {
  table?: ResultTable;
  /** For statements without rows (UPDATE, CREATE INDEX, updateMany…). */
  message?: string;
  /** MongoDB aggregation: what each stage produced. */
  stages?: StageInfo[];
  error?: string;
  ms?: number;
}

const ISO_MIDNIGHT = /^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.000)?Z$/;
const NUMERIC = /^-?\d+(?:\.\d+)?$/;

/** Turn engine-specific values into one comparable, displayable form. */
export function normalizeValue(v: unknown): unknown {
  if (v === undefined || v === null) return null;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "number") return Math.round(v * 100) / 100;
  if (v instanceof Date) {
    const iso = v.toISOString();
    return ISO_MIDNIGHT.exec(iso)?.[1] ?? iso;
  }
  if (typeof v === "string") {
    if (NUMERIC.test(v)) return Math.round(Number(v) * 100) / 100;
    return ISO_MIDNIGHT.exec(v)?.[1] ?? v;
  }
  if (Array.isArray(v)) return v.map(normalizeValue);
  if (typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, normalizeValue(x)]),
    );
  }
  return v;
}

/** Documents → table. Columns are the union of top-level keys, in first-seen order. */
export function docsToTable(docs: Record<string, unknown>[]): ResultTable {
  const columns: string[] = [];
  for (const d of docs) for (const k of Object.keys(d)) if (!columns.includes(k)) columns.push(k);
  return { columns, rows: docs.map((d) => columns.map((c) => d[c])) };
}

export function display(v: unknown): string {
  const n = normalizeValue(v);
  if (n === null) return "null";
  if (typeof n === "object") return JSON.stringify(n);
  return String(n);
}

const rowKey = (row: unknown[]) => JSON.stringify(row.map(normalizeValue));

/** Pass/fail for a plan-checked question, from the EXPLAIN output. */
export function checkPlan(
  table: ResultTable,
  check: { contains: string[]; forbids: string[] },
): Verdict {
  const plan = table.rows.map((r) => r.join(" ")).join("\n");
  if (!/cost=|rows=/.test(plan)) {
    return { ok: false, reason: "No query plan in the result. End with EXPLAIN SELECT …" };
  }
  const missing = check.contains.find((c) => !plan.includes(c));
  if (missing) return { ok: false, reason: `The plan doesn't show "${missing}" yet.` };
  const bad = check.forbids.find((c) => plan.includes(c));
  if (bad) return { ok: false, reason: `The plan still has "${bad}".` };
  return { ok: true };
}

export interface Verdict {
  ok: boolean;
  reason?: string;
}

/**
 * Compare a learner's result with the reference.
 * Column names don't matter (aliases differ); values and column order do.
 * If the columns are the same set by name, a different order is accepted.
 */
export function compareTables(expected: ResultTable, got: ResultTable, ordered: boolean): Verdict {
  let rows = got.rows;
  if (got.columns.length !== expected.columns.length) {
    return {
      ok: false,
      reason: `Expected ${expected.columns.length} column${expected.columns.length === 1 ? "" : "s"}, got ${got.columns.length}.`,
    };
  }
  const sameNames =
    expected.columns.every((c) => got.columns.includes(c)) &&
    expected.columns.some((c, i) => got.columns[i] !== c);
  if (sameNames) {
    const idx = expected.columns.map((c) => got.columns.indexOf(c));
    rows = rows.map((r) => idx.map((i) => r[i]));
  }
  if (rows.length !== expected.rows.length) {
    return { ok: false, reason: `Expected ${expected.rows.length} rows, got ${rows.length}.` };
  }
  const exact = sameRows(expected.rows.map(rowKey), rows.map(rowKey), ordered);
  if (exact.ok) return exact;
  // Same values per row, columns in another order (MongoDB keeps a document's own
  // field order in projections, and aliases differ between engines).
  const loose = sameRows(expected.rows.map(looseKey), rows.map(looseKey), ordered);
  return loose.ok ? loose : exact;
}

/** A row's values regardless of column order. */
const looseKey = (row: unknown[]) =>
  JSON.stringify(row.map((v) => JSON.stringify(normalizeValue(v))).sort());

function sameRows(a: string[], b: string[], ordered: boolean): Verdict {
  if (!ordered) {
    a = [...a].sort();
    b = [...b].sort();
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (ordered && [...a].sort().join() === [...b].sort().join()) {
        return { ok: false, reason: "Right rows, wrong order. Check your ORDER BY / sort." };
      }
      return { ok: false, reason: `First difference at row ${i + 1}.` };
    }
  }
  return { ok: true };
}
