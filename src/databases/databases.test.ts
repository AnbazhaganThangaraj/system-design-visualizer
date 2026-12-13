// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mongoCollections } from "./data/seed";
import { runMongo } from "./engine/mongo";
import { runSql } from "./engine/postgres";
import { checkPlan, compareTables, normalizeValue } from "./engine/result";
import { DICTIONARY } from "./dictionary";
import { faqs } from "./faq";
import { levels, problems } from "./problems";

describe("practice problems", () => {
  it("have unique ids and valid levels", () => {
    expect(new Set(problems.map((p) => p.id)).size).toBe(problems.length);
    for (const p of problems)
      expect(
        levels.some((l) => l.level === p.level),
        p.id,
      ).toBe(true);
  });

  it.each(problems.filter((p) => p.planCheck).map((p) => [p.id, p] as const))(
    "%s: the slow query fails the plan check and the answer passes it",
    async (_id, p) => {
      const slow = await runSql(p.slow!);
      expect(slow.error, slow.error).toBeUndefined();
      expect(checkPlan(slow.table!, p.planCheck!).ok, "slow query already passes").toBe(false);
      const fast = await runSql(p.sql);
      expect(fast.error, fast.error).toBeUndefined();
      const v = checkPlan(fast.table!, p.planCheck!);
      expect(v.ok, `${v.reason}\n${fast.table!.rows.join("\n")}`).toBe(true);
      // The index was rolled back: the slow query is slow again.
      expect(checkPlan((await runSql(p.slow!)).table!, p.planCheck!).ok).toBe(false);
    },
  );

  it.each(problems.filter((p) => p.mongo).map((p) => [p.id, p] as const))(
    "%s: SQL and MongoDB answers return the same rows",
    async (_id, p) => {
      const sql = await runSql(p.sql);
      expect(sql.error, `SQL: ${sql.error}`).toBeUndefined();
      expect(sql.table?.rows.length, "SQL returned no rows").toBeGreaterThan(0);

      const mongo = runMongo(p.mongo!, mongoCollections());
      expect(mongo.error, `Mongo: ${mongo.error}`).toBeUndefined();

      const verdict = compareTables(sql.table!, mongo.table!, p.ordered);
      if (!verdict.ok) {
        console.error(p.id, verdict.reason, {
          sql: sql.table!.rows.map((r) => r.map(normalizeValue)),
          mongo: mongo.table!.rows.map((r) => r.map(normalizeValue)),
        });
      }
      expect(verdict.ok, verdict.reason).toBe(true);
    },
  );
});

describe("engine safety", () => {
  it("rolls back writes, so data never changes between runs", async () => {
    await runSql("DELETE FROM order_items; DELETE FROM orders;");
    const after = await runSql("SELECT COUNT(*) FROM orders");
    expect(normalizeValue(after.table!.rows[0][0])).toBe(48);
  });

  it("refuses transaction control statements", async () => {
    expect((await runSql("BEGIN; SELECT 1; COMMIT;")).error).toMatch(/already wrapped/);
  });

  it("reports SQL and MongoDB errors instead of throwing", async () => {
    expect((await runSql("SELECT nope FROM users")).error).toMatch(/does not exist/);
    expect(runMongo("db.nope.find()", mongoCollections()).error).toMatch(/No collection/);
  });

  it("gives each MongoDB run its own copy of the data", () => {
    const a = mongoCollections();
    runMongo("db.orders.deleteMany({})", a);
    expect(a.orders.length).toBe(0);
    expect(mongoCollections().orders.length).toBe(48);
  });
});

describe("interview FAQ", () => {
  it("has unique ids and points at real problems", () => {
    expect(new Set(faqs.map((f) => f.id)).size).toBe(faqs.length);
    for (const f of faqs) {
      if (f.problemId)
        expect(
          problems.some((p) => p.id === f.problemId),
          f.id,
        ).toBe(true);
    }
  });

  it("median: hand-built MongoDB median matches PostgreSQL percentile_cont", async () => {
    const f = faqs.find((x) => x.id === "median")!;
    const sql = await runSql(f.sql!);
    const mongo = runMongo(f.mongo!, mongoCollections());
    expect(normalizeValue(mongo.table!.rows[0][0])).toBe(normalizeValue(sql.table!.rows[0][0]));
  });

  it.each(faqs.filter((f) => f.sql).map((f) => [f.id, f.sql!] as const))(
    "%s: SQL example runs",
    async (_id, sql) => {
      const r = await runSql(sql);
      expect(r.error, r.error).toBeUndefined();
    },
  );

  it.each(faqs.filter((f) => f.mongo).map((f) => [f.id, f.mongo!] as const))(
    "%s: MongoDB example runs",
    (_id, code) => {
      const r = runMongo(code, mongoCollections());
      expect(r.error, r.error).toBeUndefined();
    },
  );
});

describe("SQL → MongoDB dictionary", () => {
  it.each(DICTIONARY.map((d) => [d.what, d] as const))("%s: both sides run", async (_w, d) => {
    const sql = await runSql(d.sql);
    expect(sql.error, sql.error).toBeUndefined();
    const mongo = runMongo(d.mongo, mongoCollections());
    expect(mongo.error, mongo.error).toBeUndefined();
  });
});
