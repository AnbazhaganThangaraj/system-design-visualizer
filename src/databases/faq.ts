import type { Faq, FaqSection } from "./types";

export const faqSections: Record<FaqSection, { title: string; summary: string }> = {
  A: { title: "Write the query", summary: "The classics you'll be asked to write on the spot." },
  B: { title: "SQL concepts", summary: "Explain-it questions about how SQL behaves." },
  C: { title: "Performance and indexes", summary: "Indexes, plans and query patterns that scale." },
  D: { title: "Transactions and consistency", summary: "ACID, isolation, locking and deadlocks." },
  E: { title: "MongoDB", summary: "Documents, pipelines, indexes, replicas and shards." },
  F: { title: "PostgreSQL specifics", summary: "Coming next." },
};

export const faqs: Faq[] = [
  /* ================= A. Write the query ================= */
  {
    id: "nth-highest-salary",
    section: "A",
    q: "Find the second (or Nth) highest salary.",
    answer:
      "Take the maximum of the salaries below the maximum. For any N, rank distinct salaries with DENSE_RANK and pick rank N, so ties don't shift the answer.",
    sql: `-- Nth highest (N = 3), ties counted once
SELECT DISTINCT salary
FROM (
  SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS r
  FROM employees
) ranked
WHERE r = 3;`,
    mongo: `db.employees.aggregate([
  { $group: { _id: "$salary" } },
  { $sort: { _id: -1 } },
  { $skip: 2 },          // N - 1
  { $limit: 1 }
])`,
    followUp: {
      q: "What if there's no Nth salary?",
      a: "The ranked version returns no rows. If they want NULL instead, wrap it: SELECT (subquery) AS nth, which gives one row containing NULL.",
    },
    db: "both",
    kind: "write",
    level: "beginner",
    problemId: "second-highest-salary",
  },
  {
    id: "find-delete-duplicates",
    section: "A",
    q: "Find duplicate rows, then delete the duplicates keeping one.",
    answer:
      "Find them with GROUP BY the duplicated column(s) HAVING COUNT(*) > 1. To delete, keep the row with the lowest id in each group and delete the rest, with a self-join or ROW_NUMBER. Then add a UNIQUE constraint so it can't happen again.",
    sql: `-- Delete every duplicate except the oldest account (lowest id)
DELETE FROM users a
USING users b
WHERE a.email = b.email
  AND a.id > b.id;

SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;`,
    mongo: `db.users.aggregate([
  { $group: { _id: "$email", ids: { $push: "$_id" }, n: { $sum: 1 } } },
  { $match: { n: { $gt: 1 } } }
])`,
    detail:
      "The final SELECT returns nothing because the duplicates are gone. (The playground rolls the delete back afterwards.) In MongoDB, collect the ids per email, keep the first and deleteMany the rest, then createIndex({ email: 1 }, { unique: true }).",
    followUp: {
      q: "How do you do it when there's no id column?",
      a: "PostgreSQL has a hidden physical row id, ctid: DELETE FROM t a USING t b WHERE a.ctid > b.ctid AND a.email = b.email. Or copy SELECT DISTINCT into a new table and swap.",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
    problemId: "duplicate-emails",
  },
  {
    id: "top-n-per-group",
    section: "A",
    q: "Top N per group (e.g. top 2 products per category).",
    answer:
      "Number the rows inside each group with ROW_NUMBER() OVER (PARTITION BY group ORDER BY metric DESC), then keep row numbers ≤ N in an outer query. Use RANK instead if ties should all be kept.",
    sql: `SELECT category_id, name, price
FROM (
  SELECT category_id, name, price,
         ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY price DESC, name) AS rn
  FROM products
) t
WHERE rn <= 2;`,
    followUp: {
      q: "Why can't you put the window function in WHERE?",
      a: "Window functions are computed after WHERE (and after GROUP BY and HAVING), just before ORDER BY. So you filter on them one level up, in a subquery or CTE.",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
    problemId: "top-2-per-category",
  },
  {
    id: "anti-join",
    section: "A",
    q: "Customers who never placed an order (rows in A with no match in B).",
    answer:
      "Use an anti-join: LEFT JOIN orders and keep rows where the order side IS NULL, or use NOT EXISTS. Both are safe and fast. Avoid NOT IN (subquery) when the subquery can return NULL: then nothing matches.",
    sql: `SELECT u.name
FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM orders o WHERE o.user_id = u.id
);`,
    mongo: `db.users.aggregate([
  { $lookup: { from: "orders", localField: "_id", foreignField: "userId", as: "orders" } },
  { $match: { orders: { $size: 0 } } },
  { $project: { _id: 0, name: 1 } }
])`,
    followUp: {
      q: "Why does NOT IN break with NULLs?",
      a: "x NOT IN (1, NULL) means x <> 1 AND x <> NULL. x <> NULL is unknown, so the whole condition is never true and you get zero rows.",
    },
    db: "both",
    kind: "write",
    level: "beginner",
    problemId: "never-ordered",
  },
  {
    id: "except",
    section: "A",
    q: "Values in table A but not in table B.",
    answer:
      "For a single column, EXCEPT is the most direct: SELECT id FROM a EXCEPT SELECT id FROM b. It removes duplicates; EXCEPT ALL keeps them. For whole rows with other columns, use NOT EXISTS.",
    sql: `SELECT id AS user_id FROM users
EXCEPT
SELECT user_id FROM orders
ORDER BY user_id;`,
    followUp: {
      q: "And values in both?",
      a: "INTERSECT. Both EXCEPT and INTERSECT need the same number of columns with compatible types on each side.",
    },
    db: "postgres",
    kind: "write",
    level: "beginner",
  },
  {
    id: "running-total-moving-avg",
    section: "A",
    q: "Running total and 7-day moving average.",
    answer:
      "Running total: SUM(x) OVER (ORDER BY date). Moving average: AVG(x) OVER (ORDER BY date with a frame). Prefer RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW over ROWS BETWEEN 6 PRECEDING: if days are missing, 7 rows aren't 7 days.",
    sql: `WITH daily AS (
  SELECT order_date, SUM(total) AS revenue
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY order_date
)
SELECT order_date, revenue,
       SUM(revenue) OVER (ORDER BY order_date) AS running_total,
       ROUND(AVG(revenue) OVER (
         ORDER BY order_date
         RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW
       ), 2) AS avg_7d
FROM daily
ORDER BY order_date;`,
    mongo: `db.orders.aggregate([
  { $match: { status: { $ne: "cancelled" } } },
  { $group: { _id: "$orderDate", revenue: { $sum: "$total" } } },
  { $setWindowFields: {
      sortBy: { _id: 1 },
      output: {
        runningTotal: { $sum: "$revenue", window: { documents: ["unbounded", "current"] } },
        avg7d: { $avg: "$revenue", window: { range: [-6, 0], unit: "day" } }
      }
  } },
  { $sort: { _id: 1 } }
])`,
    followUp: {
      q: "What's the default frame when you only write ORDER BY?",
      a: "RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW. That's a running total, and rows with the same ORDER BY value are summed together. Without ORDER BY, the frame is the whole partition.",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
    problemId: "running-total",
  },
  {
    id: "streaks",
    section: "A",
    q: "Users active on N consecutive days (streaks).",
    answer:
      "Use gaps and islands: within a streak, date minus ROW_NUMBER() is the same for every row, so it identifies the streak. Group by user and that value, and keep groups with COUNT(*) ≥ N. Remove duplicate days first.",
    db: "both",
    kind: "write",
    level: "advanced",
    problemId: "login-streaks",
    followUp: {
      q: "Another way?",
      a: "LAG(login_date) per user: a new streak starts when the gap to the previous date isn't 1 day. A running SUM of those starts numbers the streaks.",
    },
  },
  {
    id: "month-over-month",
    section: "A",
    q: "Month-over-month growth.",
    answer:
      "Aggregate per month in a CTE, then use LAG(revenue) OVER (ORDER BY month) to bring the previous month onto the same row. Growth % = (revenue − previous) / previous × 100; guard against dividing by zero with NULLIF(previous, 0).",
    sql: `WITH m AS (
  SELECT date_trunc('month', order_date)::date AS month, SUM(total) AS revenue
  FROM orders WHERE status <> 'cancelled' GROUP BY 1
)
SELECT month, revenue,
       ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY month))
             / NULLIF(LAG(revenue) OVER (ORDER BY month), 0), 1) AS growth_pct
FROM m ORDER BY month;`,
    followUp: {
      q: "What about months with no sales?",
      a: "They're missing, not zero. Generate every month with generate_series and LEFT JOIN the totals, using COALESCE(revenue, 0).",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
    problemId: "month-over-month",
  },
  {
    id: "self-join-manager",
    section: "A",
    q: "Employees who earn more than their manager.",
    answer:
      "Join the employees table to itself: alias e is the employee, alias m the manager, ON m.id = e.manager_id. Then compare e.salary > m.salary.",
    db: "both",
    kind: "write",
    level: "beginner",
    problemId: "earn-more-than-manager",
    followUp: {
      q: "How would you list the whole reporting chain above someone?",
      a: "A recursive CTE: WITH RECURSIVE chain AS (start row UNION ALL join to the manager of the previous row). In MongoDB, $graphLookup.",
    },
  },
  {
    id: "pivot",
    section: "A",
    q: "Pivot rows into columns (e.g. orders per status per month).",
    answer:
      "Use conditional aggregation: one aggregate per output column, each counting only its rows. PostgreSQL has a neat FILTER clause; SUM(CASE WHEN … THEN 1 ELSE 0 END) works in every database.",
    sql: `SELECT to_char(order_date, 'YYYY-MM') AS month,
       COUNT(*) FILTER (WHERE status = 'paid')      AS paid,
       COUNT(*) FILTER (WHERE status = 'shipped')   AS shipped,
       COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled
FROM orders
GROUP BY month
ORDER BY month;`,
    mongo: `db.orders.aggregate([
  { $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$orderDate" } },
      paid:      { $sum: { $cond: [{ $eq: ["$status", "paid"] }, 1, 0] } },
      shipped:   { $sum: { $cond: [{ $eq: ["$status", "shipped"] }, 1, 0] } },
      cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } }
  } },
  { $sort: { _id: 1 } }
])`,
    followUp: {
      q: "What if the columns aren't known in advance?",
      a: "SQL needs fixed columns, so build the query dynamically, or return long format (month, status, count) and pivot in the application. PostgreSQL's crosstab() from the tablefunc extension also exists.",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
  },
  {
    id: "highest-avg-department",
    section: "A",
    q: "The department with the highest average salary.",
    answer:
      "GROUP BY department, ORDER BY AVG(salary) DESC, LIMIT 1. Mention ties: FETCH FIRST 1 ROWS WITH TIES (PostgreSQL 13+) returns all departments sharing the top average.",
    sql: `SELECT d.name, ROUND(AVG(e.salary)) AS avg_salary
FROM employees e
JOIN departments d ON d.id = e.department_id
GROUP BY d.name
ORDER BY avg_salary DESC
FETCH FIRST 1 ROWS WITH TIES;`,
    mongo: `db.employees.aggregate([
  { $group: { _id: "$department", avgSalary: { $avg: "$salary" } } },
  { $sort: { avgSalary: -1 } },
  { $limit: 1 }
])`,
    db: "both",
    kind: "write",
    level: "beginner",
  },
  {
    id: "median",
    section: "A",
    q: "Calculate the median.",
    answer:
      "In PostgreSQL, use percentile_cont(0.5) WITHIN GROUP (ORDER BY x). It averages the two middle values when the count is even; percentile_disc returns an actual value. MongoDB 7.0+ has a $median accumulator; on older versions, sort, collect the values and pick the middle.",
    sql: `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY total) AS median,
       AVG(total) AS mean
FROM orders;`,
    mongo: `db.orders.aggregate([
  { $sort: { total: 1 } },
  { $group: { _id: null, t: { $push: "$total" } } },
  { $project: {
      _id: 0,
      median: { $let: {
        vars: { n: { $size: "$t" } },
        in: { $cond: [
          { $eq: [{ $mod: ["$$n", 2] }, 0] },
          { $avg: [
            { $arrayElemAt: ["$t", { $subtract: [{ $divide: ["$$n", 2] }, 1] }] },
            { $arrayElemAt: ["$t", { $divide: ["$$n", 2] }] }
          ] },
          { $arrayElemAt: ["$t", { $floor: { $divide: ["$$n", 2] } }] }
        ] }
      } }
  } }
])`,
    followUp: {
      q: "Why would you report the median instead of the mean?",
      a: "It isn't pulled by outliers: one huge order moves the mean a lot and the median hardly at all. Run it: a few large orders pull the mean above the median. The same logic is why latency is reported as p50, p95 and p99.",
    },
    db: "both",
    kind: "write",
    level: "intermediate",
    lessonId: "latency-throughput",
  },
  {
    id: "first-per-group",
    section: "A",
    q: "Each customer's first order.",
    answer:
      "PostgreSQL's DISTINCT ON (user_id) with ORDER BY user_id, order_date keeps the first row per customer, the shortest answer. The portable answer is ROW_NUMBER() = 1 per partition. In MongoDB: sort, then $group with $first.",
    sql: `SELECT DISTINCT ON (user_id) user_id, id AS order_id, order_date
FROM orders
ORDER BY user_id, order_date, id;`,
    mongo: `db.orders.aggregate([
  { $sort: { orderDate: 1, _id: 1 } },
  { $group: { _id: "$userId", orderId: { $first: "$_id" }, orderDate: { $first: "$orderDate" } } },
  { $sort: { _id: 1 } }
])`,
    db: "both",
    kind: "write",
    level: "intermediate",
  },
  {
    id: "conditional-counts",
    section: "A",
    q: "Several counts with different conditions in one query.",
    answer:
      "Use one pass with conditional aggregates instead of several queries: COUNT(*) FILTER (WHERE …) in PostgreSQL, or SUM(CASE WHEN … THEN 1 ELSE 0 END) anywhere.",
    sql: `SELECT COUNT(*) AS all_orders,
       COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
       SUM(CASE WHEN total > 10000 THEN 1 ELSE 0 END) AS over_10k,
       ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'cancelled') / COUNT(*), 1) AS cancel_rate_pct
FROM orders;`,
    mongo: `db.orders.aggregate([
  { $group: {
      _id: null,
      allOrders: { $sum: 1 },
      cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
      over10k:   { $sum: { $cond: [{ $gt: ["$total", 10000] }, 1, 0] } }
  } }
])`,
    followUp: {
      q: "Why 100.0 and not 100?",
      a: "With integers, 3 / 48 is 0 in SQL (integer division). Multiplying by 100.0 makes it numeric first.",
    },
    db: "both",
    kind: "write",
    level: "beginner",
  },
  {
    id: "update-with-join",
    section: "A",
    q: "Update or delete rows using another table.",
    answer:
      "PostgreSQL has UPDATE … FROM and DELETE … USING to join in the statement itself. Standard SQL uses a correlated subquery or EXISTS. Run the same join as a SELECT first to check what will change.",
    sql: `-- Reserve stock for pending orders
UPDATE products p
SET stock = p.stock - s.qty
FROM (
  SELECT oi.product_id, SUM(oi.quantity) AS qty
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  WHERE o.status = 'pending'
  GROUP BY oi.product_id
) s
WHERE s.product_id = p.id
RETURNING p.name, p.stock;`,
    detail:
      "RETURNING shows the changed rows, handy to check your work. MongoDB updates can't join, so you compute the changes with an aggregation, then run updateMany or bulkWrite. Or end the pipeline with $merge into the target collection.",
    db: "postgres",
    kind: "write",
    level: "intermediate",
  },

  /* ================= B. SQL concepts ================= */
  {
    id: "where-vs-having",
    section: "B",
    q: "WHERE vs HAVING?",
    answer:
      "WHERE filters rows before grouping; HAVING filters groups after GROUP BY, so only HAVING can use aggregates like COUNT(*). Put every condition that doesn't need an aggregate in WHERE, so fewer rows get grouped.",
    sql: `SELECT user_id, COUNT(*) AS paid_orders
FROM orders
WHERE status = 'paid'        -- rows
GROUP BY user_id
HAVING COUNT(*) > 2;         -- groups`,
    mongo: `db.orders.aggregate([
  { $match: { status: "paid" } },                       // like WHERE
  { $group: { _id: "$userId", paidOrders: { $sum: 1 } } },
  { $match: { paidOrders: { $gt: 2 } } }                 // like HAVING
])`,
    followUp: {
      q: "Can you use a SELECT alias in WHERE?",
      a: "No. WHERE runs before SELECT, so the alias doesn't exist yet. You can use it in ORDER BY, and PostgreSQL also allows it in GROUP BY.",
    },
    db: "both",
    kind: "explain",
    level: "beginner",
    problemId: "frequent-customers",
  },
  {
    id: "join-types",
    section: "B",
    q: "Explain the join types. When does a LEFT JOIN turn into an inner join by accident?",
    answer:
      "INNER returns only matches. LEFT keeps every left row, with NULLs when there's no match; RIGHT is the mirror. FULL keeps both sides. CROSS returns every combination. The trap: a WHERE condition on the right table's columns removes the NULL rows, which silently makes it an inner join. Put that condition in the ON clause instead.",
    sql: `-- Departments and their well-paid staff: Legal and Support stay (NULL employee)
SELECT d.name AS department, e.name AS employee
FROM departments d
LEFT JOIN employees e
  ON e.department_id = d.id
 AND e.salary > 150000      -- in ON, not WHERE
ORDER BY d.name;`,
    followUp: {
      q: "What does a CROSS JOIN of 1,000 × 1,000 rows return?",
      a: "1,000,000 rows. An accidental cross join, from a missing join condition, is a common cause of exploding row counts and slow queries.",
    },
    db: "postgres",
    kind: "explain",
    level: "beginner",
    problemId: "department-headcount",
  },
  {
    id: "union-vs-union-all",
    section: "B",
    q: "UNION vs UNION ALL?",
    answer:
      "Both stack results vertically. UNION removes duplicate rows, which costs a sort or hash; UNION ALL keeps everything and is faster. Use UNION ALL unless you actually need de-duplication.",
    sql: `-- Everyone who either ordered or reviewed (each user once)
SELECT user_id FROM orders
UNION
SELECT user_id FROM reviews
ORDER BY user_id;`,
    db: "postgres",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "delete-truncate-drop",
    section: "B",
    q: "DELETE vs TRUNCATE vs DROP?",
    answer:
      "DELETE removes the rows that match a WHERE, one at a time: it fires triggers and can be rolled back. TRUNCATE empties the whole table instantly, without scanning it. DROP removes the table itself, structure included. In PostgreSQL even TRUNCATE and DROP can be rolled back inside a transaction.",
    sql: `DELETE FROM logins WHERE login_date < '2026-05-05';
TRUNCATE logins;
SELECT COUNT(*) AS rows_left FROM logins;`,
    followUp: {
      q: "Why can't you TRUNCATE orders here?",
      a: "order_items has a foreign key to it. You'd need TRUNCATE orders CASCADE, which also empties order_items, or truncate both together.",
    },
    db: "postgres",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "rank-functions",
    section: "B",
    q: "ROW_NUMBER vs RANK vs DENSE_RANK?",
    answer:
      "All three number rows in a window order. ROW_NUMBER always gives unique numbers (1, 2, 3, 4), so ties are broken arbitrarily. RANK gives ties the same number and then skips (1, 2, 2, 4). DENSE_RANK gives ties the same number without gaps (1, 2, 2, 3). Use DENSE_RANK for 'Nth highest value', and ROW_NUMBER for 'exactly N rows per group'.",
    db: "both",
    kind: "explain",
    level: "beginner",
    problemId: "rank-vs-dense-rank",
  },
  {
    id: "null-behaviour",
    section: "B",
    q: "How do NULLs behave in comparisons and aggregates?",
    answer:
      "NULL means unknown, so any comparison with it is unknown, even NULL = NULL. Use IS NULL / IS NOT NULL. COUNT(*) counts rows, while COUNT(col) skips NULLs, and SUM and AVG ignore NULLs too. NOT IN with a NULL in the list matches nothing. COALESCE(x, 0) replaces NULL with a default.",
    sql: `SELECT COUNT(*)                                   AS all_rows,
       COUNT(manager_id)                          AS with_manager,
       COUNT(*) FILTER (WHERE manager_id = NULL)  AS eq_null_wrong,
       COUNT(*) FILTER (WHERE manager_id IS NULL) AS is_null_right
FROM employees;`,
    followUp: {
      q: "How do you compare two columns that might both be NULL?",
      a: "a IS NOT DISTINCT FROM b. It treats two NULLs as equal, unlike =.",
    },
    db: "postgres",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "execution-order",
    section: "B",
    q: "In what order is a SELECT executed?",
    answer:
      "Logically: FROM and JOINs → WHERE → GROUP BY → HAVING → SELECT (window functions too) → DISTINCT → ORDER BY → LIMIT/OFFSET. This explains most gotchas: no aliases in WHERE, no aggregates in WHERE, no window functions in WHERE, and ORDER BY can use aliases. The planner may run steps differently, but the result must match this order.",
    sql: `SELECT status, COUNT(*) AS n      -- 5. pick columns
FROM orders                          -- 1. source
WHERE total > 1000                   -- 2. filter rows
GROUP BY status                      -- 3. group
HAVING COUNT(*) > 2                  -- 4. filter groups
ORDER BY n DESC                      -- 6. alias works here
LIMIT 3;                             -- 7. cut`,
    db: "postgres",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "subquery-cte-join",
    section: "B",
    q: "Subquery vs CTE vs JOIN: which is faster?",
    answer:
      "Usually the same: PostgreSQL rewrites EXISTS and IN subqueries into joins, and since version 12 it inlines simple CTEs. Choose the one that reads best. CTEs are good for naming steps and reusing them. The real answer is to check with EXPLAIN, because the plan decides speed, not the syntax.",
    sql: `EXPLAIN
SELECT u.name
FROM users u
WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);`,
    detail:
      "Run it: the plan shows a semi join, not a subquery executed once per user. A correlated subquery in SELECT (e.g. SELECT (SELECT COUNT(*) FROM orders WHERE user_id = u.id)) can be slow when it really does run once per row.",
    followUp: {
      q: "When is a CTE not inlined?",
      a: "When it's referenced more than once, has side effects, or you write WITH x AS MATERIALIZED (…). Before PostgreSQL 12, CTEs were always materialised, an 'optimisation fence'.",
    },
    db: "postgres",
    kind: "explain",
    level: "intermediate",
  },
  {
    id: "keys",
    section: "B",
    q: "Primary key vs unique key vs foreign key?",
    answer:
      "A primary key identifies each row: unique, NOT NULL, one per table. A unique constraint also prevents duplicates, but the column can be NULL, and you can have several. A foreign key makes a column point at an existing row in another table, so you can't reference a user who doesn't exist. Primary keys and unique constraints create indexes automatically; foreign keys don't, so index them yourself.",
    sql: `CREATE TABLE coupons (
  code    text PRIMARY KEY,
  email   text UNIQUE,
  user_id int REFERENCES users(id)
);
INSERT INTO coupons VALUES ('WELCOME10', 'aarav@example.com', 1);
SELECT * FROM coupons;`,
    followUp: {
      q: "What does ON DELETE CASCADE do?",
      a: "Deleting the parent deletes the child rows that reference it. The default (NO ACTION) refuses the delete while children exist. ON DELETE SET NULL clears the reference instead.",
    },
    db: "postgres",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "normalisation",
    section: "B",
    q: "What is normalisation, and when do you denormalise?",
    answer:
      "Normalisation stores each fact once, to avoid update anomalies. 1NF: one value per cell, no lists in a column. 2NF: every column depends on the whole key. 3NF: no column depends on another non-key column. Denormalise on purpose for read speed: a cached total, a copied name, a reporting table. Accept the cost of keeping copies in sync.",
    detail:
      "In this dataset, orders.total is deliberate denormalisation: it could be computed from order_items, but it's stored to make reporting fast. The MongoDB side goes further and embeds the items and product names in each order.",
    db: "postgres",
    kind: "explain",
    level: "intermediate",
    lessonId: "sql-nosql",
  },

  /* ================= C. Performance and indexes ================= */
  {
    id: "what-is-an-index",
    section: "C",
    q: "What is an index, and how does a B-tree index work?",
    answer:
      "An index is a separate, sorted structure that points to table rows, like the index at the back of a book. A B-tree keeps keys sorted in a shallow, balanced tree, so finding one key among millions takes a handful of page reads (O(log n)) instead of reading every row. Because it's sorted, it also serves ranges (BETWEEN, >, <) and ORDER BY.",
    sql: `-- id has an index (every primary key gets one); url doesn't.
EXPLAIN
SELECT * FROM page_views WHERE id = 50000;`,
    detail:
      "Run it: an Index Scan using page_views_pkey. Change the filter to url = '/checkout' and run it again: a Seq Scan over all 100,000 rows.",
    followUp: {
      q: "Then why not index every column?",
      a: "Every index has to be updated on each INSERT, UPDATE and DELETE, so writes get slower. Indexes also take disk and memory, and the planner ignores ones that don't help. Index the columns your frequent queries filter, join and sort on, and drop unused ones (pg_stat_user_indexes shows idx_scan = 0).",
    },
    db: "both",
    kind: "explain",
    level: "beginner",
    problemId: "index-a-lookup",
    lessonId: "indexes",
  },
  {
    id: "composite-index-order",
    section: "C",
    q: "Does column order matter in a composite index?",
    answer:
      "Yes. An index on (a, b) is sorted by a, then by b within each a: like a phone book sorted by surname, then first name. It helps queries on a, or on a and b, and a filter on a with ORDER BY b. It can't help a query on b alone, just as a phone book can't find every 'Priya' quickly. This is the leftmost-prefix rule. Put equality columns first, then the sort or range column.",
    sql: `CREATE INDEX ON page_views (user_id, viewed_at);

-- Uses the index: user_id is the leftmost column
EXPLAIN
SELECT * FROM page_views WHERE user_id = 7 ORDER BY viewed_at DESC LIMIT 5;`,
    detail:
      "Try changing the WHERE to viewed_at > '2026-03-01' (without user_id): the index can't be used to find those rows.",
    db: "both",
    kind: "explain",
    level: "intermediate",
    problemId: "composite-index-order",
    lessonId: "indexes",
  },
  {
    id: "why-index-not-used",
    section: "C",
    q: "Why isn't my index being used?",
    answer:
      "The usual causes: a function or cast on the column (lower(email), created_at::date); a leading wildcard (LIKE '%term'); a filter that matches a big share of the table, where a scan is genuinely cheaper; the wrong column order in a composite index; or out-of-date statistics. Check with EXPLAIN, then fix the query or index the expression.",
    sql: `CREATE INDEX ON page_views (url);

-- Leading wildcard: the B-tree can't help, so this is a Seq Scan
EXPLAIN
SELECT * FROM page_views WHERE url LIKE '%checkout';`,
    followUp: {
      q: "So how do you search for text in the middle of a value?",
      a: "Use a trigram index (the pg_trgm extension with GIN), which supports LIKE '%term%'. Or use full-text search (tsvector with a GIN index) for words. In MongoDB, use a text index or Atlas Search.",
    },
    db: "both",
    kind: "explain",
    level: "intermediate",
    problemId: "index-not-used",
  },
  {
    id: "read-explain",
    section: "C",
    q: "How do you read EXPLAIN / EXPLAIN ANALYZE?",
    answer:
      "EXPLAIN shows the plan the database chose; EXPLAIN ANALYZE also runs the query and adds actual times and row counts. Read it from the most indented line outwards. For each node, check the type (Seq Scan, Index Scan, Hash Join, Sort) and the estimated vs actual rows. Look for these red flags: a Seq Scan with a selective filter on a big table, estimates off by 10× or more (stale statistics; run ANALYZE), a Sort spilling to disk, or a Nested Loop over many outer rows.",
    sql: `EXPLAIN ANALYZE
SELECT user_id, COUNT(*) AS slow_views
FROM page_views
WHERE ms > 800
GROUP BY user_id;`,
    detail:
      "cost=0.00..2067.00 is startup..total in arbitrary units: compare plans with it, don't read it as time. rows= is the estimate, actual rows= what really happened. loops= tells you how many times the node ran; multiply to get its real total.",
    db: "postgres",
    kind: "explain",
    level: "intermediate",
  },
  {
    id: "n-plus-one",
    section: "C",
    q: "What is the N+1 query problem?",
    answer:
      "Code loads a list with 1 query, then runs 1 more query per item to load related data, for example each order's customer. 100 orders means 101 round trips. Fix it by fetching everything in one or two queries: a JOIN, or a second query with WHERE id IN (…). ORMs call this eager loading (include, joinedload, populate); GraphQL servers batch with DataLoader.",
    sql: `-- One query instead of 1 + N
SELECT o.id, o.total, u.name
FROM orders o
JOIN users u ON u.id = o.user_id
ORDER BY o.id
LIMIT 10;`,
    mongo: `// Two queries instead of 1 + N: fetch the orders, then all their users at once
db.users.find({ _id: { $in: [6, 16, 10] } }, { name: 1 })`,
    followUp: {
      q: "How do you spot it?",
      a: "Many near-identical queries in the logs or APM traces for a single request; a page that slows down linearly with the number of items; ORM query logging (or tools like Bullet in Rails) during development.",
    },
    db: "both",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "offset-vs-keyset",
    section: "C",
    q: "OFFSET pagination vs keyset (cursor) pagination?",
    answer:
      "OFFSET n reads and discards n rows, so deep pages get slower and slower, and rows shift when new ones are inserted. Keyset pagination remembers the last row's sort key and asks for rows after it (WHERE id > last_id ORDER BY id LIMIT 20). Every page is an index seek: constant speed and stable results. The cost: no jumping to an arbitrary page number. Use it for feeds, infinite scroll and APIs.",
    sql: `-- Keyset with a non-unique sort column: use (date, id) as the cursor
SELECT id, order_date, total
FROM orders
WHERE (order_date, id) > ('2026-02-10', 20)
ORDER BY order_date, id
LIMIT 10;`,
    mongo: `db.orders.find({
  $or: [
    { orderDate: { $gt: ISODate("2026-02-10") } },
    { orderDate: ISODate("2026-02-10"), _id: { $gt: 20 } }
  ]
}).sort({ orderDate: 1, _id: 1 }).limit(10)`,
    db: "both",
    kind: "explain",
    level: "intermediate",
    problemId: "keyset-pagination",
    lessonId: "api-design",
  },
  {
    id: "covering-partial-index",
    section: "C",
    q: "What are covering indexes and partial indexes?",
    answer:
      "A covering index contains every column a query needs, so the database answers from the index alone (an Index Only Scan) without reading the table. A partial index only indexes rows matching a condition, for example only pending orders or only slow requests. It's smaller and faster, and it's used when the query's WHERE implies that condition.",
    sql: `-- Partial index: only the slow page views (about 8% of rows)
CREATE INDEX idx_slow_views ON page_views (user_id) WHERE ms > 850;

EXPLAIN
SELECT * FROM page_views WHERE ms > 850 AND user_id = 4;`,
    followUp: {
      q: "MongoDB equivalents?",
      a: "Covered queries (all filtered and returned fields are in the index, _id excluded) and partial indexes (createIndex(…, { partialFilterExpression: { ms: { $gt: 850 } } })).",
    },
    db: "both",
    kind: "explain",
    level: "advanced",
    problemId: "covering-index",
  },

  /* ================= D. Transactions and consistency ================= */
  {
    id: "acid",
    section: "D",
    q: "Explain ACID.",
    answer:
      "Atomicity: all of a transaction's changes happen, or none do. Consistency: it moves the database from one valid state to another (constraints hold). Isolation: concurrent transactions don't see each other's half-done work. How strictly depends on the isolation level. Durability: once committed, the change survives a crash (it's in the write-ahead log). The classic example is a bank transfer: debit and credit must both happen, or neither.",
    snippet: {
      lang: "sql",
      code: `BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;   -- or ROLLBACK; and neither update happened`,
    },
    followUp: {
      q: "Is MongoDB ACID?",
      a: "Single-document writes always are. Multi-document transactions have been ACID since 4.0 (replica sets) and 4.2 (sharded clusters), at extra cost.",
    },
    db: "both",
    kind: "explain",
    level: "beginner",
    lessonId: "transactions",
  },
  {
    id: "isolation-levels",
    section: "D",
    q: "What are the isolation levels, and which anomalies does each prevent?",
    answer:
      "Read Uncommitted allows dirty reads (seeing others' uncommitted changes); PostgreSQL treats it as Read Committed. Read Committed, PostgreSQL's default, sees only committed data, but the same query can return different results within one transaction (non-repeatable reads). Repeatable Read gives the whole transaction one snapshot; in PostgreSQL that also prevents phantoms. Serializable makes concurrent transactions behave as if run one at a time: PostgreSQL aborts one with a serialization failure, and the app must retry.",
    sql: `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SHOW transaction_isolation;`,
    detail:
      "Higher levels give fewer surprises but more aborted transactions to retry. Most apps use Read Committed plus explicit locks or conditional updates where it matters. Write skew, where two transactions each read and then write different rows and together break a rule (two doctors both going off call), is only prevented by Serializable.",
    db: "postgres",
    kind: "explain",
    level: "advanced",
    lessonId: "transactions",
  },
  {
    id: "optimistic-pessimistic-locking",
    section: "D",
    q: "Optimistic vs pessimistic locking? What does SELECT … FOR UPDATE do?",
    answer:
      "Pessimistic locking locks the row up front: SELECT … FOR UPDATE makes other writers wait until you commit. It's safe under heavy contention, but holds locks. Optimistic locking takes no lock. The update only succeeds if the row hasn't changed since you read it (WHERE version = 7, or WHERE stock = 15); if 0 rows were updated, someone beat you, so you retry. Use optimistic locking when conflicts are rare, like editing a profile, and pessimistic when they're likely, like the last few tickets.",
    sql: `-- Optimistic: succeeds only if stock is still what we read (15)
UPDATE products
SET stock = stock - 1
WHERE id = 3 AND stock = 15
RETURNING id, stock;`,
    mongo: `// Atomic conditional decrement: never sells below zero
db.products.updateOne({ _id: 3, stock: { $gt: 0 } }, { $inc: { stock: -1 } })`,
    detail:
      "For counters there's often a third option that needs neither: one atomic conditional update such as UPDATE … SET stock = stock - 1 WHERE id = 3 AND stock > 0. The database applies it safely even under concurrency.",
    followUp: {
      q: "What's a lost update?",
      a: "Two users read stock = 15, both write 14: one sale vanished. Read-modify-write in application code causes it. Fix it with SET stock = stock - 1 (relative update), a version check, or FOR UPDATE.",
    },
    db: "both",
    kind: "explain",
    level: "intermediate",
  },
  {
    id: "deadlocks",
    section: "D",
    q: "What is a deadlock, and how do you avoid one?",
    answer:
      "Two transactions each hold a lock the other needs: A locked row 1 and waits for row 2, while B locked row 2 and waits for row 1. Neither can continue. PostgreSQL detects this after deadlock_timeout (1 s by default) and aborts one with a deadlock error. Avoid it by always locking rows in the same order (for example by id), keeping transactions short, and retrying when it happens.",
    snippet: {
      lang: "sql",
      code: `-- Session A                         -- Session B
BEGIN;                               BEGIN;
UPDATE accounts SET … WHERE id = 1;  UPDATE accounts SET … WHERE id = 2;
UPDATE accounts SET … WHERE id = 2;  UPDATE accounts SET … WHERE id = 1;
-- waits for B                       -- waits for A → deadlock, one is aborted`,
    },
    followUp: {
      q: "Deadlock vs a long lock wait?",
      a: "A lock wait ends when the holder commits; a deadlock never resolves by itself. For waits, set lock_timeout or statement_timeout so requests fail fast instead of piling up.",
    },
    db: "postgres",
    kind: "explain",
    level: "intermediate",
    lessonId: "transactions",
  },

  /* ================= E. MongoDB ================= */
  {
    id: "sql-vs-mongo",
    section: "E",
    q: "SQL vs MongoDB: when would you choose MongoDB?",
    answer:
      "Choose MongoDB when data is naturally document-shaped and read together: a product with variable attributes, an order with its items, a user profile. It also suits a schema that changes often, or easy horizontal scaling by sharding. Choose PostgreSQL when the data is highly relational, needs joins in many directions, multi-row integrity or complex reporting. Both can now do some of the other's job (JSONB in Postgres, transactions and $lookup in MongoDB).",
    db: "both",
    kind: "explain",
    level: "beginner",
    lessonId: "sql-nosql",
  },
  {
    id: "embed-vs-reference",
    section: "E",
    q: "Embed or reference: how do you decide?",
    answer:
      "Embed when the child belongs to one parent, is read together with it, and is bounded in size: an order's items, an address. Reference when the child is shared by many parents, changes independently, or grows without limit: the customer of an order, a product's reviews. Design for your queries: what you read together, store together.",
    mongo: `db.orders.findOne({ _id: 1 })`,
    detail:
      "Run it: the items live inside the order (embedded), but the customer is only a userId (referenced). That's why 'revenue by category' needed one $lookup in MongoDB but three joins in SQL.",
    followUp: {
      q: "What's the danger of embedding?",
      a: "Unbounded arrays (comments on a viral post) push the document towards the 16 MB limit and make every update rewrite a big document. Duplicated data (a product name copied into orders) also has to be updated in many places if it changes.",
    },
    db: "mongo",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "find-vs-aggregate",
    section: "E",
    q: "find() vs aggregate()?",
    answer:
      "find() filters, projects, sorts and limits documents as they are: fast and simple. aggregate() runs a pipeline of stages that can reshape documents: group, join ($lookup), unwind arrays, compute fields, use window functions. Use find() when you only need matching documents, and aggregate() when you need to transform or summarise.",
    mongo: `db.orders.find(
  { status: "paid", total: { $gte: 20000 } },
  { userId: 1, total: 1 }
).sort({ total: -1 })`,
    followUp: {
      q: "How do you make an aggregation fast?",
      a: "Start with $match (and $sort) so they can use an index and shrink the data early. $project away fields you don't need before heavy stages, and avoid $lookup on large collections in hot paths.",
    },
    db: "mongo",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "lookup",
    section: "E",
    q: "How does $lookup work, and when should you avoid it?",
    answer:
      "$lookup is a left outer join: for each input document it finds matching documents in another collection and adds them as an array. Follow it with $unwind to get one document per match. Index the foreignField, or every lookup scans the other collection. If you $lookup the same data on every request, that's a sign it should be embedded instead.",
    mongo: `db.reviews.aggregate([
  { $match: { rating: 5 } },
  { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "product" } },
  { $unwind: "$product" },
  { $project: { _id: 0, product: "$product.name", rating: 1 } }
])`,
    db: "mongo",
    kind: "explain",
    level: "intermediate",
    problemId: "big-orders-with-names",
  },
  {
    id: "unwind",
    section: "E",
    q: "What does $unwind do, and why do counts change after it?",
    answer:
      "$unwind turns one document with an array of N elements into N documents, each with one element. Counting orders after unwinding items counts line items instead, a common bug. By default, documents with an empty or missing array disappear; preserveNullAndEmptyArrays: true keeps them, like a LEFT JOIN.",
    mongo: `db.orders.aggregate([
  { $unwind: "$items" },
  { $count: "lineItems" }
])`,
    detail:
      "48 orders become about 100 line items. Run it and compare with db.orders.countDocuments().",
    db: "mongo",
    kind: "explain",
    level: "beginner",
  },
  {
    id: "mongo-indexes-esr",
    section: "E",
    q: "How do indexes work in MongoDB? What's the ESR rule?",
    answer:
      "MongoDB indexes are B-trees, like PostgreSQL's. Without one, a query scans every document (COLLSCAN). For compound indexes, order the fields by the ESR guideline: Equality fields first, then Sort fields, then Range fields. A query on status = 'paid', sorted by orderDate, with total > 5000 wants { status: 1, orderDate: -1, total: 1 }.",
    mongo: `db.orders.createIndex({ status: 1, orderDate: -1, total: 1 })`,
    detail:
      "Check with .explain('executionStats'): you want IXSCAN, not COLLSCAN, and totalDocsExamined close to nReturned. (This playground runs in memory, so it accepts the command but doesn't build the index.)",
    followUp: {
      q: "Why put sort before range?",
      a: "If the range field comes before the sort field, the matching entries aren't in sort order any more, so MongoDB has to sort in memory. Equality then sort lets it read the index already in order, and the range is filtered along the way.",
    },
    db: "mongo",
    kind: "explain",
    level: "intermediate",
    lessonId: "indexes",
  },
  {
    id: "mongo-transactions",
    section: "E",
    q: "Does MongoDB support transactions?",
    answer:
      "Yes. A single-document write is always atomic, which covers most needs if you embed well. Multi-document ACID transactions arrived in MongoDB 4.0 for replica sets and 4.2 for sharded clusters. They cost more than single-document writes, so design to need them rarely.",
    snippet: {
      lang: "js",
      code: `const session = client.startSession();
await session.withTransaction(async () => {
  await accounts.updateOne({ _id: 1 }, { $inc: { balance: -500 } }, { session });
  await accounts.updateOne({ _id: 2 }, { $inc: { balance: 500 } }, { session });
});`,
    },
    db: "mongo",
    kind: "explain",
    level: "intermediate",
    lessonId: "transactions",
  },
  {
    id: "replica-sets",
    section: "E",
    q: "What is a replica set? What are read preference and write concern?",
    answer:
      "A replica set is one primary that takes the writes plus secondaries that copy its oplog. If the primary fails, the members elect a new one automatically. Write concern says how many members must confirm a write: w: 'majority' survives a failover. Read preference says where reads go: the primary by default for up-to-date data; secondaries spread the load but can be slightly behind.",
    snippet: {
      lang: "js",
      code: `db.orders.insertOne(
  { userId: 1, total: 999 },
  { writeConcern: { w: "majority" } }
)`,
    },
    db: "mongo",
    kind: "explain",
    level: "intermediate",
    lessonId: "replication",
  },
  {
    id: "sharding-shard-key",
    section: "E",
    q: "How does sharding work, and how do you pick a shard key?",
    answer:
      "Sharding splits a collection across several replica sets (shards) by a shard key; mongos routers send each query to the right shard. A good key has high cardinality, spreads writes evenly, and appears in most queries, so they hit one shard instead of all. Avoid monotonically increasing keys like timestamps: every insert lands on the last shard. A hashed key spreads writes but makes range queries scatter.",
    snippet: { lang: "js", code: `sh.shardCollection("shop.orders", { userId: "hashed" })` },
    followUp: {
      q: "Can you change the shard key later?",
      a: "Since MongoDB 5.0 you can reshard a collection, but it copies all the data, so choose carefully up front.",
    },
    db: "mongo",
    kind: "explain",
    level: "advanced",
    lessonId: "sharding",
  },
  {
    id: "document-size-limit",
    section: "E",
    q: "What's the document size limit, and how do you handle large or growing data?",
    answer:
      "A BSON document can be at most 16 MB. The usual way to hit it is an unbounded array: every comment, event or reading pushed into one document. Fix it by referencing (comments in their own collection), or with the bucket pattern: one document per user per day or hour, holding a bounded array. Store large files in GridFS or object storage, not in the document.",
    db: "mongo",
    kind: "explain",
    level: "intermediate",
    lessonId: "object-storage",
  },
  {
    id: "schema-validation",
    section: "E",
    q: "MongoDB is 'schemaless'. How do you keep data consistent?",
    answer:
      "Your application always has a schema; MongoDB just doesn't force one by default. Add a $jsonSchema validator to the collection to require fields and types. Use validationAction 'error' to reject bad writes, or 'warn' while migrating. Many teams also validate in code with Mongoose schemas or Zod.",
    snippet: {
      lang: "js",
      code: `db.createCollection("users", {
  validator: { $jsonSchema: {
    bsonType: "object",
    required: ["name", "email"],
    properties: {
      email: { bsonType: "string", pattern: "@" },
      city:  { bsonType: "string" }
    }
  } },
  validationAction: "error"
})`,
    },
    db: "mongo",
    kind: "explain",
    level: "intermediate",
  },
];
