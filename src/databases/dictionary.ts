/** SQL clause → MongoDB equivalent, used by the dictionary lesson (each pair is tested to run). */
export const DICTIONARY: { what: string; sql: string; mongo: string }[] = [
  {
    what: "All rows",
    sql: "SELECT * FROM users;",
    mongo: "db.users.find()",
  },
  {
    what: "Filter",
    sql: "SELECT * FROM products WHERE price > 2000 AND stock > 0;",
    mongo: "db.products.find({ price: { $gt: 2000 }, stock: { $gt: 0 } })",
  },
  {
    what: "OR / IN",
    sql: "SELECT name FROM users WHERE city IN ('Pune', 'Delhi');",
    mongo: 'db.users.find({ city: { $in: ["Pune", "Delhi"] } }, { _id: 0, name: 1 })',
  },
  {
    what: "Pick columns",
    sql: "SELECT name, price FROM products;",
    mongo: "db.products.find({}, { _id: 0, name: 1, price: 1 })",
  },
  {
    what: "Sort, limit, offset",
    sql: "SELECT name, price FROM products ORDER BY price DESC LIMIT 5 OFFSET 5;",
    mongo:
      "db.products.find({}, { _id: 0, name: 1, price: 1 }).sort({ price: -1 }).skip(5).limit(5)",
  },
  {
    what: "Count",
    sql: "SELECT COUNT(*) FROM orders WHERE status = 'paid';",
    mongo: 'db.orders.countDocuments({ status: "paid" })',
  },
  {
    what: "LIKE",
    sql: "SELECT name FROM products WHERE name ILIKE '%book%' OR name ILIKE 'c%';",
    mongo: 'db.products.find({ name: { $regex: "book|^c", $options: "i" } }, { _id: 0, name: 1 })',
  },
  {
    what: "IS NULL",
    sql: "SELECT name FROM employees WHERE manager_id IS NULL;",
    mongo: "db.employees.find({ managerId: null }, { _id: 0, name: 1 })",
  },
  {
    what: "GROUP BY",
    sql: "SELECT city, COUNT(*) AS n FROM users GROUP BY city;",
    mongo: 'db.users.aggregate([{ $group: { _id: "$city", n: { $sum: 1 } } }])',
  },
  {
    what: "HAVING",
    sql: "SELECT city, COUNT(*) AS n FROM users GROUP BY city HAVING COUNT(*) > 3;",
    mongo:
      'db.users.aggregate([\n  { $group: { _id: "$city", n: { $sum: 1 } } },\n  { $match: { n: { $gt: 3 } } }\n])',
  },
  {
    what: "JOIN",
    sql: "SELECT r.rating, p.name FROM reviews r JOIN products p ON p.id = r.product_id;",
    mongo:
      'db.reviews.aggregate([\n  { $lookup: { from: "products", localField: "productId", foreignField: "_id", as: "p" } },\n  { $unwind: "$p" },\n  { $project: { _id: 0, rating: 1, name: "$p.name" } }\n])',
  },
  {
    what: "Computed column",
    sql: "SELECT name, price * 1.18 AS with_gst FROM products;",
    mongo:
      'db.products.aggregate([{ $project: { _id: 0, name: 1, withGst: { $multiply: ["$price", 1.18] } } }])',
  },
  {
    what: "UPDATE",
    sql: "UPDATE products SET stock = stock + 10 WHERE stock = 0;",
    mongo: "db.products.updateMany({ stock: 0 }, { $inc: { stock: 10 } })",
  },
  {
    what: "DELETE",
    sql: "DELETE FROM reviews WHERE rating = 1;",
    mongo: "db.reviews.deleteMany({ rating: 1 })",
  },
];
