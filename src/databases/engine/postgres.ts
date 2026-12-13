import type { PGlite } from "@electric-sql/pglite";
import { SEED_SQL } from "../data/seed";
import type { ResultTable, RunOutput } from "./result";

let dbPromise: Promise<PGlite> | null = null;

/** Real PostgreSQL (WASM), loaded only when first needed and seeded once. */
export function getPostgres(): Promise<PGlite> {
  dbPromise ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const db = await PGlite.create();
    await db.exec(SEED_SQL);
    return db;
  })();
  return dbPromise;
}

const TX_CONTROL = /^\s*(begin|commit|rollback|start\s+transaction|end)\b/im;

/**
 * Run SQL and return the last result. Everything runs inside a transaction that is
 * always rolled back, so UPDATE / DELETE / CREATE INDEX never change the shared data.
 */
export async function runSql(sql: string): Promise<RunOutput> {
  if (!sql.trim()) return { error: "Write a query first." };
  if (TX_CONTROL.test(sql)) {
    return {
      error:
        "Leave out BEGIN / COMMIT / ROLLBACK: every run is already wrapped in a transaction that's rolled back afterwards.",
    };
  }
  const db = await getPostgres();
  const t0 = performance.now();
  await db.exec("BEGIN");
  try {
    const results = await db.exec(sql, { rowMode: "array" });
    const ms = Math.round(performance.now() - t0);
    const last = [...results].reverse().find((r) => r.fields.length > 0);
    if (!last) {
      const affected = results.at(-1)?.affectedRows;
      return {
        message:
          affected !== undefined && affected > 0
            ? `Done. ${affected} row${affected === 1 ? "" : "s"} affected (then rolled back).`
            : "Done. No rows returned (changes rolled back).",
        ms,
      };
    }
    const table: ResultTable = {
      columns: last.fields.map((f) => f.name),
      rows: last.rows as unknown[][],
    };
    return { table, ms };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  } finally {
    await db.exec("ROLLBACK").catch(() => undefined);
  }
}
