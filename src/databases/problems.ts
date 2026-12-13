import type { DbLevel, DbProblem } from "./types";

export const levels: DbLevel[] = [
  {
    level: 1,
    title: "Basics",
    summary:
      "Pick columns, filter rows, sort and limit. In MongoDB: find() with a filter, a projection, sort and limit.",
  },
  {
    level: 2,
    title: "Aggregates",
    summary:
      "COUNT, SUM, AVG with GROUP BY and HAVING. In MongoDB: your first aggregation pipeline, $match then $group.",
  },
  {
    level: 3,
    title: "Joins",
    summary:
      "Combine tables: inner, left, self and anti joins. In MongoDB: $lookup, or no join at all because the data is embedded.",
  },
  {
    level: 4,
    title: "Subqueries and CTEs",
    summary:
      "Queries inside queries, and WITH to name a step. In MongoDB: multi-stage pipelines and $setWindowFields.",
  },
  {
    level: 5,
    title: "Window functions",
    summary:
      "Rank, number, look back and keep running totals without collapsing rows. In MongoDB: $setWindowFields.",
  },
];

export const problems: DbProblem[] = [
  /* ---------------- Level 1: Basics ---------------- */
  {
    id: "cheap-products",
    level: 1,
    title: "Products under ₹1,000",
    difficulty: "easy",
    prompt:
      "List the name and price of every product that costs less than ₹1,000, cheapest first. When two cost the same, sort them by name.",
    tables: ["products"],
    collections: ["products"],
    ordered: true,
    sql: `SELECT name, price
FROM products
WHERE price < 1000
ORDER BY price, name;`,
    sqlWhy:
      "WHERE keeps only matching rows, then ORDER BY sorts them; ASC is the default. The second sort key (name) breaks ties, so the order is always the same. Without it, two ₹899 products could come back in either order.",
    mongo: `db.products
  .find({ price: { $lt: 1000 } }, { _id: 0, name: 1, price: 1 })
  .sort({ price: 1, name: 1 })`,
    mongoWhy:
      "find(filter, projection): the filter { price: { $lt: 1000 } } is the WHERE, and the projection picks fields like SELECT does (1 = include). _id is always returned unless you set it to 0. sort() takes 1 for ascending and -1 for descending.",
    hint: "Filter with WHERE price < 1000, then sort by two columns.",
  },
  {
    id: "out-of-stock",
    level: 1,
    title: "Out of stock",
    difficulty: "easy",
    prompt: "Which products are out of stock? Return their id and name, in any order.",
    tables: ["products"],
    collections: ["products"],
    ordered: false,
    sql: `SELECT id, name
FROM products
WHERE stock = 0;`,
    sqlWhy: "A simple equality filter. SQL uses a single = for comparison, not ==.",
    mongo: `db.products.find({ stock: 0 }, { name: 1 })`,
    mongoWhy:
      "{ stock: 0 } is shorthand for { stock: { $eq: 0 } }. _id is included by default, which here is exactly the id we want.",
    hint: "Equality filter on stock.",
  },
  {
    id: "distinct-cities",
    level: 1,
    title: "Where customers live",
    difficulty: "easy",
    prompt: "List each city that has at least one customer, once, in alphabetical order.",
    tables: ["users"],
    collections: ["users"],
    ordered: true,
    sql: `SELECT DISTINCT city
FROM users
ORDER BY city;`,
    sqlWhy:
      "DISTINCT removes duplicate rows from the result. It applies to the whole selected row, so SELECT DISTINCT city, name would bring duplicates back.",
    mongo: `db.users.aggregate([
  { $group: { _id: "$city" } },
  { $sort: { _id: 1 } }
])`,
    mongoWhy:
      'Grouping by a field gives one document per distinct value, stored in _id. db.users.distinct("city") also works, but it returns a plain array in no guaranteed order; the pipeline lets you sort. "$city" with a $ means "the value of the city field".',
    hint: "DISTINCT, or in MongoDB group by the city.",
  },
  {
    id: "top-3-orders",
    level: 1,
    title: "Three biggest orders",
    difficulty: "easy",
    prompt: "Return the id and total of the three orders with the highest total, biggest first.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: true,
    sql: `SELECT id, total
FROM orders
ORDER BY total DESC
LIMIT 3;`,
    sqlWhy:
      "Sort descending, then LIMIT keeps the first N rows. LIMIT without ORDER BY returns any N rows, a common bug.",
    mongo: `db.orders
  .find({}, { total: 1 })
  .sort({ total: -1 })
  .limit(3)`,
    mongoWhy:
      "An empty filter {} matches everything. MongoDB always sorts before it limits, whatever order you chain the calls in.",
    hint: "Sort by total descending and keep three.",
    classic: true,
  },
  {
    id: "design-books",
    level: 1,
    title: "Books about design",
    difficulty: "easy",
    prompt:
      'Find books (category_id 2, category "Books" in MongoDB) whose title contains "design" in any letter case. Return the name and price.',
    tables: ["products"],
    collections: ["products"],
    ordered: false,
    sql: `SELECT name, price
FROM products
WHERE category_id = 2
  AND name ILIKE '%design%';`,
    sqlWhy:
      "LIKE matches a pattern: % means any characters. ILIKE is PostgreSQL's case-insensitive LIKE. A leading % stops a normal index being used, which matters on big tables.",
    mongo: `db.products.find(
  { category: "Books", name: { $regex: "design", $options: "i" } },
  { _id: 0, name: 1, price: 1 }
)`,
    mongoWhy:
      "Several conditions in one filter object are ANDed. $regex with the i option is case-insensitive. Notice the category is a plain string here: it's embedded in each product, so there's no category_id to look up.",
    hint: "Pattern matching: ILIKE in SQL, $regex in MongoDB.",
  },

  /* ---------------- Level 2: Aggregates ---------------- */
  {
    id: "orders-by-status",
    level: 2,
    title: "Orders per status",
    difficulty: "easy",
    prompt: "How many orders are in each status? Most common first; break ties by status name.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: true,
    sql: `SELECT status, COUNT(*) AS orders
FROM orders
GROUP BY status
ORDER BY orders DESC, status;`,
    sqlWhy:
      "GROUP BY collapses rows with the same status into one, and COUNT(*) counts the rows in each group. Every selected column must be grouped or aggregated. You can ORDER BY the alias because ORDER BY runs after SELECT.",
    mongo: `db.orders.aggregate([
  { $group: { _id: "$status", orders: { $sum: 1 } } },
  { $sort: { orders: -1, _id: 1 } }
])`,
    mongoWhy:
      "$group needs an _id (the group key) plus accumulators. { $sum: 1 } adds 1 per document, which counts them. This $group stage is MongoDB's GROUP BY.",
    hint: "GROUP BY status with COUNT(*).",
    classic: true,
  },
  {
    id: "monthly-revenue",
    level: 2,
    title: "Revenue by month",
    difficulty: "medium",
    prompt:
      "Total revenue per month (format YYYY-MM) from orders that are paid or shipped, oldest month first.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: true,
    sql: `SELECT to_char(order_date, 'YYYY-MM') AS month,
       SUM(total) AS revenue
FROM orders
WHERE status IN ('paid', 'shipped')
GROUP BY month
ORDER BY month;`,
    sqlWhy:
      "to_char formats the date so every day in a month gets the same key. Filter in WHERE (before grouping), not HAVING. date_trunc('month', order_date) is the other common way, and it keeps a real date type. April is missing because there were no orders; filling gaps comes later.",
    mongo: `db.orders.aggregate([
  { $match: { status: { $in: ["paid", "shipped"] } } },
  { $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$orderDate" } },
      revenue: { $sum: "$total" }
  } },
  { $sort: { _id: 1 } }
])`,
    mongoWhy:
      '$match first is MongoDB\'s WHERE, and putting it first lets it use an index. The group key can be a computed expression, here the date formatted as "2026-01". { $sum: "$total" } adds up a field instead of counting.',
    hint: "Turn the date into a YYYY-MM string, then group by it.",
    classic: true,
  },
  {
    id: "frequent-customers",
    level: 2,
    title: "Customers with more than 3 orders",
    difficulty: "easy",
    prompt:
      "Which customers (user_id) placed more than 3 orders, of any status? Return user_id and the count.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: false,
    sql: `SELECT user_id, COUNT(*) AS orders
FROM orders
GROUP BY user_id
HAVING COUNT(*) > 3;`,
    sqlWhy:
      "WHERE can't see COUNT(*) because it runs before grouping. HAVING filters the groups after they're built. This WHERE vs HAVING question comes up constantly in interviews.",
    mongo: `db.orders.aggregate([
  { $group: { _id: "$userId", orders: { $sum: 1 } } },
  { $match: { orders: { $gt: 3 } } }
])`,
    mongoWhy:
      "There's no HAVING keyword: a $match placed after $group filters the groups, so a $match's meaning depends on where it sits in the pipeline.",
    hint: "Group, then filter the groups.",
    classic: true,
  },
  {
    id: "top-rated",
    level: 2,
    title: "Well-reviewed products",
    difficulty: "medium",
    prompt:
      "For products with at least 3 reviews, show product_id, the number of reviews and the average rating. Best average first, then by product_id.",
    tables: ["reviews"],
    collections: ["reviews"],
    ordered: true,
    sql: `SELECT product_id,
       COUNT(*) AS reviews,
       AVG(rating) AS avg_rating
FROM reviews
GROUP BY product_id
HAVING COUNT(*) >= 3
ORDER BY avg_rating DESC, product_id;`,
    sqlWhy:
      "Two aggregates in one GROUP BY. AVG of an int column returns numeric in PostgreSQL, so you get decimals. Wrap it in ROUND(AVG(rating), 2) to display; the checker here compares to 2 decimal places.",
    mongo: `db.reviews.aggregate([
  { $group: {
      _id: "$productId",
      reviews: { $sum: 1 },
      avgRating: { $avg: "$rating" }
  } },
  { $match: { reviews: { $gte: 3 } } },
  { $sort: { avgRating: -1, _id: 1 } }
])`,
    mongoWhy:
      "$avg is the AVG accumulator. As before, $match after $group plays the part of HAVING.",
    hint: "COUNT and AVG in the same GROUP BY, then HAVING.",
  },
  {
    id: "average-order-value",
    level: 2,
    title: "Average order value",
    difficulty: "easy",
    prompt:
      "Across all orders that weren't cancelled, how many orders are there and what's the average order total (rounded to 2 decimals)? One row.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: false,
    sql: `SELECT COUNT(*) AS orders,
       ROUND(AVG(total), 2) AS avg_order_value
FROM orders
WHERE status <> 'cancelled';`,
    sqlWhy:
      "Aggregates without GROUP BY treat the whole table as one group, so you get one row. <> means not equal (!= also works in PostgreSQL).",
    mongo: `db.orders.aggregate([
  { $match: { status: { $ne: "cancelled" } } },
  { $group: { _id: null, orders: { $sum: 1 }, avg: { $avg: "$total" } } },
  { $project: { _id: 0, orders: 1, avgOrderValue: { $round: ["$avg", 2] } } }
])`,
    mongoWhy:
      "_id: null puts every document in one group, the same as an aggregate without GROUP BY. $project then drops _id and rounds.",
    hint: "No GROUP BY: one group for the whole table.",
  },

  /* ---------------- Level 3: Joins ---------------- */
  {
    id: "big-orders-with-names",
    level: 3,
    title: "Big orders with customer names",
    difficulty: "easy",
    prompt:
      "For orders over ₹15,000, show the order id, the customer's name and the total. Biggest first, then by order id.",
    tables: ["orders", "users"],
    collections: ["orders", "users"],
    ordered: true,
    sql: `SELECT o.id, u.name, o.total
FROM orders o
JOIN users u ON u.id = o.user_id
WHERE o.total > 15000
ORDER BY o.total DESC, o.id;`,
    sqlWhy:
      "JOIN (an inner join) pairs each order with the user whose id matches. Short aliases (o, u) keep it readable and make clear which table each column comes from.",
    mongo: `db.orders.aggregate([
  { $match: { total: { $gt: 15000 } } },
  { $lookup: {
      from: "users", localField: "userId",
      foreignField: "_id", as: "user"
  } },
  { $unwind: "$user" },
  { $sort: { total: -1, _id: 1 } },
  { $project: { name: "$user.name", total: 1 } }
])`,
    mongoWhy:
      "$lookup is a left outer join: it adds an array (user) of matching documents from another collection. $unwind turns that one-element array into a plain object. Filter with $match before $lookup, so you only look up what you'll keep.",
    hint: "Join orders to users on user_id.",
  },
  {
    id: "never-ordered",
    level: 3,
    title: "Customers who never ordered",
    difficulty: "medium",
    prompt: "Find the names of customers who have never placed an order.",
    tables: ["users", "orders"],
    collections: ["users", "orders"],
    ordered: false,
    sql: `SELECT u.name
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE o.id IS NULL;`,
    sqlWhy:
      "A LEFT JOIN keeps every user; users with no orders get NULLs in the order columns. WHERE o.id IS NULL keeps only those: an anti-join. NOT EXISTS (SELECT 1 FROM orders WHERE user_id = u.id) is equivalent. Avoid NOT IN with a subquery that can return NULL, which returns nothing at all.",
    mongo: `db.users.aggregate([
  { $lookup: {
      from: "orders", localField: "_id",
      foreignField: "userId", as: "orders"
  } },
  { $match: { orders: { $size: 0 } } },
  { $project: { _id: 0, name: 1 } }
])`,
    mongoWhy:
      '$lookup always returns an array, empty when nothing matches. So "never ordered" is just orders: { $size: 0 }.',
    hint: "Keep all users, then keep those with no matching order.",
    classic: true,
  },
  {
    id: "revenue-by-category",
    level: 3,
    title: "Revenue by category",
    difficulty: "medium",
    prompt:
      "Revenue per category name (quantity × unit price of every item in orders that weren't cancelled), highest first.",
    tables: ["order_items", "orders", "products", "categories"],
    collections: ["orders", "products"],
    ordered: true,
    sql: `SELECT c.name AS category,
       SUM(oi.quantity * oi.unit_price) AS revenue
FROM order_items oi
JOIN orders o     ON o.id = oi.order_id
JOIN products p   ON p.id = oi.product_id
JOIN categories c ON c.id = p.category_id
WHERE o.status <> 'cancelled'
GROUP BY c.name
ORDER BY revenue DESC;`,
    sqlWhy:
      "Four tables in a chain: item → order (for status), item → product → category (for the name). Aggregate over the joined rows. You can SUM an expression, not just a column.",
    mongo: `db.orders.aggregate([
  { $match: { status: { $ne: "cancelled" } } },
  { $unwind: "$items" },
  { $lookup: {
      from: "products", localField: "items.productId",
      foreignField: "_id", as: "product"
  } },
  { $unwind: "$product" },
  { $group: {
      _id: "$product.category",
      revenue: { $sum: { $multiply: ["$items.quantity", "$items.unitPrice"] } }
  } },
  { $sort: { revenue: -1 } }
])`,
    mongoWhy:
      "Items are embedded in each order, so no join is needed to reach them: $unwind gives one document per item. Only the category needs a $lookup. In SQL that took two joins (order_items, orders); in MongoDB the embedding removed them.",
    hint: "One row per item, then group by the item's category.",
  },
  {
    id: "department-headcount",
    level: 3,
    title: "Headcount per department",
    difficulty: "medium",
    prompt:
      "Every department with its number of employees, including departments with none. Largest first, then by name.",
    tables: ["departments", "employees"],
    collections: ["departments", "employees"],
    ordered: true,
    sql: `SELECT d.name, COUNT(e.id) AS employees
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
GROUP BY d.name
ORDER BY employees DESC, d.name;`,
    sqlWhy:
      "LEFT JOIN keeps Legal even with no employees. COUNT(e.id) counts only non-null values, so Legal gets 0. COUNT(*) would count the row of NULLs and wrongly give 1, a classic bug.",
    mongo: `db.departments.aggregate([
  { $lookup: {
      from: "employees", localField: "name",
      foreignField: "department", as: "staff"
  } },
  { $project: { _id: 0, name: 1, employees: { $size: "$staff" } } },
  { $sort: { employees: -1, name: 1 } }
])`,
    mongoWhy:
      "Start from departments so empty ones survive, then $size counts the looked-up array. Employees store the department name, so that's the join field.",
    hint: "LEFT JOIN from departments, and count a column that can be NULL.",
  },
  {
    id: "earn-more-than-manager",
    level: 3,
    title: "Earning more than their manager",
    difficulty: "medium",
    prompt:
      "Find employees who earn more than their manager. Show the employee's name and salary, and the manager's name and salary.",
    tables: ["employees"],
    collections: ["employees"],
    ordered: false,
    sql: `SELECT e.name AS employee, e.salary,
       m.name AS manager, m.salary AS manager_salary
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.salary > m.salary;`,
    sqlWhy:
      "A self-join: the same table twice under two aliases, one in the employee role and one in the manager role. The inner join drops the CEO, who has no manager.",
    mongo: `db.employees.aggregate([
  { $lookup: {
      from: "employees", localField: "managerId",
      foreignField: "_id", as: "manager"
  } },
  { $unwind: "$manager" },
  { $match: { $expr: { $gt: ["$salary", "$manager.salary"] } } },
  { $project: {
      _id: 0, employee: "$name", salary: 1,
      manager: "$manager.name", managerSalary: "$manager.salary"
  } }
])`,
    mongoWhy:
      "$lookup can point at the same collection. Comparing two fields of one document needs $expr; a normal filter only compares a field with a constant. $unwind drops documents with an empty array, like an inner join.",
    hint: "Join the table to itself on manager_id.",
    classic: true,
  },

  /* ---------------- Level 4: Subqueries and CTEs ---------------- */
  {
    id: "second-highest-salary",
    level: 4,
    title: "Second highest salary",
    difficulty: "medium",
    prompt: "What is the second highest distinct salary? One value.",
    tables: ["employees"],
    collections: ["employees"],
    ordered: false,
    sql: `SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);`,
    sqlWhy:
      "The inner query finds the top salary; the outer one takes the highest salary below it. It handles ties at the top, and returns NULL (not an empty result) when there's no second salary. For the Nth highest, use DENSE_RANK() in a subquery, or SELECT DISTINCT salary … ORDER BY salary DESC OFFSET N-1 LIMIT 1.",
    mongo: `db.employees.aggregate([
  { $group: { _id: "$salary" } },
  { $sort: { _id: -1 } },
  { $skip: 1 },
  { $limit: 1 },
  { $project: { _id: 0, secondHighest: "$_id" } }
])`,
    mongoWhy:
      "Grouping by salary makes the values distinct, so ties at the top count once. Then sort descending, skip one and take one. Change $skip to N-1 for the Nth highest.",
    hint: "The largest salary that's smaller than the maximum.",
    classic: true,
  },
  {
    id: "above-average-price",
    level: 4,
    title: "Priced above average",
    difficulty: "easy",
    prompt:
      "Products priced above the average product price: name and price, most expensive first, then by name.",
    tables: ["products"],
    collections: ["products"],
    ordered: true,
    sql: `SELECT name, price
FROM products
WHERE price > (SELECT AVG(price) FROM products)
ORDER BY price DESC, name;`,
    sqlWhy:
      "A scalar subquery returns one value that WHERE compares against. You can't write WHERE price > AVG(price), because aggregates aren't allowed in WHERE.",
    mongo: `db.products.aggregate([
  { $setWindowFields: { output: { avgPrice: { $avg: "$price" } } } },
  { $match: { $expr: { $gt: ["$price", "$avgPrice"] } } },
  { $sort: { price: -1, name: 1 } },
  { $project: { _id: 0, name: 1, price: 1 } }
])`,
    mongoWhy:
      "$setWindowFields with no partition adds the overall average to every document without collapsing them, like AVG(price) OVER () in SQL. Then $expr compares two fields.",
    hint: "Compare with a subquery that computes the average.",
  },
  {
    id: "duplicate-emails",
    level: 4,
    title: "Duplicate emails",
    difficulty: "easy",
    prompt:
      "Find every email address used by more than one account, with how many accounts use it.",
    tables: ["users"],
    collections: ["users"],
    ordered: false,
    sql: `SELECT email, COUNT(*) AS accounts
FROM users
GROUP BY email
HAVING COUNT(*) > 1;`,
    sqlWhy:
      "Group by the column that should be unique and keep groups bigger than one. Common follow-up, deleting the duplicates while keeping the oldest: DELETE FROM users a USING users b WHERE a.email = b.email AND a.id > b.id. Then add a UNIQUE constraint so it can't happen again.",
    mongo: `db.users.aggregate([
  { $group: { _id: "$email", accounts: { $sum: 1 } } },
  { $match: { accounts: { $gt: 1 } } }
])`,
    mongoWhy:
      "Same idea: group by email, keep groups with more than one. In MongoDB, a unique index (createIndex({ email: 1 }, { unique: true })) prevents duplicates.",
    hint: "Group by email and keep groups larger than one.",
    classic: true,
  },
  {
    id: "above-average-spenders",
    level: 4,
    title: "Above-average spenders",
    difficulty: "hard",
    prompt:
      "Total spend per customer (orders not cancelled). List the names and spend of customers who spent more than the average customer, highest first.",
    tables: ["orders", "users"],
    collections: ["orders", "users"],
    ordered: true,
    sql: `WITH spend AS (
  SELECT user_id, SUM(total) AS spent
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY user_id
)
SELECT u.name, s.spent
FROM spend s
JOIN users u ON u.id = s.user_id
WHERE s.spent > (SELECT AVG(spent) FROM spend)
ORDER BY s.spent DESC;`,
    sqlWhy:
      "A CTE (WITH) names an intermediate result so you can use it twice: once to join and once to average. Note it's the average of per-customer totals, not the average order. In PostgreSQL 12+, the planner inlines simple CTEs, so they're as fast as subqueries.",
    mongo: `db.orders.aggregate([
  { $match: { status: { $ne: "cancelled" } } },
  { $group: { _id: "$userId", spent: { $sum: "$total" } } },
  { $setWindowFields: { output: { avgSpent: { $avg: "$spent" } } } },
  { $match: { $expr: { $gt: ["$spent", "$avgSpent"] } } },
  { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
  { $unwind: "$user" },
  { $sort: { spent: -1 } },
  { $project: { _id: 0, name: "$user.name", spent: 1 } }
])`,
    mongoWhy:
      "A pipeline reads like a chain of CTEs: each stage feeds the next. Group to per-customer totals, add the average of those totals, filter, then look up names.",
    hint: "First compute spend per customer, then compare each with the average of those.",
  },

  /* ---------------- Level 5: Window functions ---------------- */
  {
    id: "top-2-per-category",
    level: 5,
    title: "Top 2 products per category",
    difficulty: "hard",
    prompt:
      "The two most expensive products in each category: category name, product name and price. If prices tie, the alphabetically first name wins. Sort by category, then price descending.",
    tables: ["products", "categories"],
    collections: ["products"],
    ordered: true,
    sql: `WITH ranked AS (
  SELECT c.name AS category, p.name, p.price,
         ROW_NUMBER() OVER (
           PARTITION BY c.name
           ORDER BY p.price DESC, p.name
         ) AS rn
  FROM products p
  JOIN categories c ON c.id = p.category_id
)
SELECT category, name, price
FROM ranked
WHERE rn <= 2
ORDER BY category, price DESC, name;`,
    sqlWhy:
      "The top-N-per-group pattern. PARTITION BY restarts the numbering for each category; ORDER BY decides who's first. You can't filter on a window function in WHERE (it runs before windows), so wrap it in a CTE or subquery. Use RANK() instead if ties should both be kept.",
    mongo: `db.products.aggregate([
  { $setWindowFields: {
      partitionBy: "$category",
      sortBy: { price: -1, name: 1 },
      output: { rn: { $documentNumber: {} } }
  } },
  { $match: { rn: { $lte: 2 } } },
  { $sort: { category: 1, price: -1, name: 1 } },
  { $project: { _id: 0, category: 1, name: 1, price: 1 } }
])`,
    mongoWhy:
      "$setWindowFields is MongoDB's OVER (…): partitionBy is PARTITION BY, sortBy is ORDER BY, and $documentNumber is ROW_NUMBER(). Unlike SQL, you can filter on the result in the very next stage.",
    hint: "Number the products within each category, keep numbers 1 and 2.",
    classic: true,
  },
  {
    id: "rank-vs-dense-rank",
    level: 5,
    title: "RANK vs DENSE_RANK",
    difficulty: "medium",
    prompt:
      "Rank all employees by salary, highest first, with both RANK and DENSE_RANK. Show name, salary, rank and dense rank; sort by salary descending, then name.",
    tables: ["employees"],
    collections: ["employees"],
    ordered: true,
    sql: `SELECT name, salary,
       RANK()       OVER (ORDER BY salary DESC) AS rank,
       DENSE_RANK() OVER (ORDER BY salary DESC) AS dense_rank
FROM employees
ORDER BY salary DESC, name;`,
    sqlWhy:
      "Look at the ₹1,40,000 tie: both get the same number. RANK then skips a number (7, 7, 9), DENSE_RANK doesn't (7, 7, 8). ROW_NUMBER would give them different numbers. Interviewers love asking for the difference.",
    mongo: `db.employees.aggregate([
  { $setWindowFields: {
      sortBy: { salary: -1 },
      output: { rank: { $rank: {} }, denseRank: { $denseRank: {} } }
  } },
  { $sort: { salary: -1, name: 1 } },
  { $project: { _id: 0, name: 1, salary: 1, rank: 1, denseRank: 1 } }
])`,
    mongoWhy:
      "$rank and $denseRank behave exactly like their SQL namesakes. No partitionBy means one ranking over everyone.",
    hint: "Two window functions with the same ORDER BY.",
    classic: true,
  },
  {
    id: "running-total",
    level: 5,
    title: "Running total in January",
    difficulty: "medium",
    prompt:
      "For January 2026, paid and shipped orders: revenue per day and the running total so far. Show the date, day revenue and running total, by date.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: true,
    sql: `SELECT order_date,
       SUM(total) AS day_revenue,
       SUM(SUM(total)) OVER (ORDER BY order_date) AS running_total
FROM orders
WHERE status IN ('paid', 'shipped')
  AND order_date >= '2026-01-01' AND order_date < '2026-02-01'
GROUP BY order_date
ORDER BY order_date;`,
    sqlWhy:
      "SUM(SUM(total)) looks odd but reads well: the inner SUM is the GROUP BY aggregate (per day), the outer SUM … OVER (ORDER BY) adds up those daily sums cumulatively. Use a half-open date range (>= start, < next month) so it works for timestamps too.",
    mongo: `db.orders.aggregate([
  { $match: {
      status: { $in: ["paid", "shipped"] },
      orderDate: { $gte: ISODate("2026-01-01"), $lt: ISODate("2026-02-01") }
  } },
  { $group: { _id: "$orderDate", dayRevenue: { $sum: "$total" } } },
  { $setWindowFields: {
      sortBy: { _id: 1 },
      output: {
        runningTotal: {
          $sum: "$dayRevenue",
          window: { documents: ["unbounded", "current"] }
        }
      }
  } },
  { $sort: { _id: 1 } }
])`,
    mongoWhy:
      'Group per day first, then a window sum from the first document ("unbounded") to the current one. That window spec is the same as SQL\'s ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW.',
    hint: "Daily sums first, then a cumulative SUM over them.",
    classic: true,
  },
  {
    id: "month-over-month",
    level: 5,
    title: "Month-over-month change",
    difficulty: "hard",
    prompt:
      "Monthly revenue (orders not cancelled) with the previous month's revenue and the change. Columns: month (YYYY-MM), revenue, previous, change. The first month has no previous.",
    tables: ["orders"],
    collections: ["orders"],
    ordered: true,
    sql: `WITH monthly AS (
  SELECT to_char(order_date, 'YYYY-MM') AS month,
         SUM(total) AS revenue
  FROM orders
  WHERE status <> 'cancelled'
  GROUP BY month
)
SELECT month, revenue,
       LAG(revenue) OVER (ORDER BY month) AS previous,
       revenue - LAG(revenue) OVER (ORDER BY month) AS change
FROM monthly
ORDER BY month;`,
    sqlWhy:
      "LAG(x) reads x from the previous row in the window order (LEAD reads the next). The first row gets NULL, and NULL minus anything is NULL. Gotcha: April had no orders, so May is compared with March. To compare true calendar months, build the months with generate_series and LEFT JOIN the revenue.",
    mongo: `db.orders.aggregate([
  { $match: { status: { $ne: "cancelled" } } },
  { $group: {
      _id: { $dateToString: { format: "%Y-%m", date: "$orderDate" } },
      revenue: { $sum: "$total" }
  } },
  { $setWindowFields: {
      sortBy: { _id: 1 },
      output: { previous: { $shift: { output: "$revenue", by: -1 } } }
  } },
  { $sort: { _id: 1 } },
  { $project: {
      _id: 0, month: "$_id", revenue: 1, previous: 1,
      change: { $subtract: ["$revenue", "$previous"] }
  } }
])`,
    mongoWhy:
      "$shift with by: -1 is LAG (by: 1 is LEAD), and it returns null for the first document. $subtract with a null input gives null, matching SQL.",
    hint: "Monthly totals, then LAG over month.",
    classic: true,
  },
  {
    id: "login-streaks",
    level: 5,
    title: "Three-day login streaks",
    difficulty: "hard",
    prompt:
      "Find users who logged in on 3 or more consecutive days. Return user_id, the first day of the streak and its length, by user_id.",
    tables: ["logins"],
    collections: ["logins"],
    ordered: true,
    sql: `WITH days AS (
  SELECT DISTINCT user_id, login_date FROM logins
),
grouped AS (
  SELECT user_id, login_date,
         login_date - ROW_NUMBER() OVER (
           PARTITION BY user_id ORDER BY login_date
         )::int AS grp
  FROM days
)
SELECT user_id, MIN(login_date) AS streak_start, COUNT(*) AS days
FROM grouped
GROUP BY user_id, grp
HAVING COUNT(*) >= 3
ORDER BY user_id;`,
    sqlWhy:
      "The gaps-and-islands trick. Within a run of consecutive days, the date and the row number both go up by 1 each row, so date minus row number stays constant. That constant identifies the streak: group by it and count. DISTINCT first, so two logins on one day don't break it.",
    mongo: `db.logins.aggregate([
  { $setWindowFields: {
      partitionBy: "$userId",
      sortBy: { loginDate: 1 },
      output: { n: { $documentNumber: {} } }
  } },
  { $addFields: {
      grp: { $dateSubtract: { startDate: "$loginDate", unit: "day", amount: "$n" } }
  } },
  { $group: {
      _id: { userId: "$userId", grp: "$grp" },
      streakStart: { $min: "$loginDate" },
      days: { $sum: 1 }
  } },
  { $match: { days: { $gte: 3 } } },
  { $sort: { "_id.userId": 1 } },
  { $project: { _id: 0, userId: "$_id.userId", streakStart: 1, days: 1 } }
])`,
    mongoWhy:
      "The same trick: number each user's logins, subtract that many days from the date, and group by the result. A compound _id ({ userId, grp }) groups by two keys at once.",
    hint: "Date minus row number is constant within a streak.",
    classic: true,
  },
];

export const getDbProblem = (id: string) => problems.find((p) => p.id === id);
export const problemsByLevel = (level: number) => problems.filter((p) => p.level === level);
