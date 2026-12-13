import {
  categories,
  departments,
  employees,
  logins,
  orderItems,
  orders,
  products,
  reviews,
  users,
} from "./shop";

/* ---------------- PostgreSQL: snake_case tables ---------------- */

export interface TableInfo {
  name: string;
  columns: { name: string; type: string; note?: string }[];
}

export const TABLES: TableInfo[] = [
  {
    name: "users",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "name", type: "text" },
      { name: "email", type: "text" },
      { name: "city", type: "text" },
      { name: "signup_date", type: "date" },
    ],
  },
  {
    name: "categories",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "name", type: "text" },
    ],
  },
  {
    name: "products",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "name", type: "text" },
      { name: "category_id", type: "int", note: "→ categories" },
      { name: "price", type: "numeric(10,2)" },
      { name: "stock", type: "int" },
    ],
  },
  {
    name: "orders",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "user_id", type: "int", note: "→ users" },
      { name: "order_date", type: "date" },
      { name: "status", type: "text", note: "paid | shipped | pending | cancelled" },
      { name: "total", type: "numeric(10,2)" },
    ],
  },
  {
    name: "order_items",
    columns: [
      { name: "order_id", type: "int", note: "→ orders" },
      { name: "product_id", type: "int", note: "→ products" },
      { name: "quantity", type: "int" },
      { name: "unit_price", type: "numeric(10,2)" },
    ],
  },
  {
    name: "reviews",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "product_id", type: "int", note: "→ products" },
      { name: "user_id", type: "int", note: "→ users" },
      { name: "rating", type: "int", note: "1–5" },
      { name: "created_at", type: "date" },
    ],
  },
  {
    name: "departments",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "name", type: "text" },
    ],
  },
  {
    name: "employees",
    columns: [
      { name: "id", type: "int", note: "PK" },
      { name: "name", type: "text" },
      { name: "department_id", type: "int", note: "→ departments" },
      { name: "manager_id", type: "int", note: "→ employees, null for the CEO" },
      { name: "salary", type: "int" },
      { name: "hire_date", type: "date" },
    ],
  },
  {
    name: "logins",
    columns: [
      { name: "user_id", type: "int", note: "→ users" },
      { name: "login_date", type: "date" },
    ],
  },
];

/** 100,000 generated rows for the indexing level, created the first time a query mentions it. */
export const PAGE_VIEWS_TABLE: TableInfo = {
  name: "page_views",
  columns: [
    { name: "id", type: "int", note: "PK · 100,000 rows" },
    { name: "user_id", type: "int", note: "1–20" },
    { name: "url", type: "text", note: "e.g. /checkout, /search/p/12" },
    { name: "viewed_at", type: "timestamp" },
    { name: "ms", type: "int", note: "load time" },
  ],
};

export const PAGE_VIEWS_SQL = `
CREATE TABLE page_views (id int PRIMARY KEY, user_id int NOT NULL, url text NOT NULL, viewed_at timestamp NOT NULL, ms int NOT NULL);
INSERT INTO page_views
SELECT g,
       1 + (g * 7919) % 20,
       (ARRAY['/', '/home', '/search', '/cart', '/checkout', '/account', '/help'])[1 + (g * 31) % 7]
         || CASE WHEN g % 10 = 0 THEN '' ELSE '/p/' || (g % 400) END,
       timestamp '2026-01-01' + g * interval '73 seconds',
       20 + (g * 37) % 900
FROM generate_series(1, 100000) g;`;

const q = (v: string | number | null) =>
  v === null ? "NULL" : typeof v === "number" ? String(v) : `'${v.replace(/'/g, "''")}'`;

const insert = (table: string, rows: (string | number | null)[][]) =>
  `INSERT INTO ${table} VALUES\n${rows.map((r) => `(${r.map(q).join(", ")})`).join(",\n")};`;

/** Schema and data, as one SQL script. */
export const SEED_SQL = `
CREATE TABLE users (id int PRIMARY KEY, name text NOT NULL, email text NOT NULL, city text, signup_date date);
CREATE TABLE categories (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE products (id int PRIMARY KEY, name text NOT NULL, category_id int REFERENCES categories(id), price numeric(10,2) NOT NULL, stock int NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, user_id int REFERENCES users(id), order_date date NOT NULL, status text NOT NULL, total numeric(10,2) NOT NULL);
CREATE TABLE order_items (order_id int REFERENCES orders(id), product_id int REFERENCES products(id), quantity int NOT NULL, unit_price numeric(10,2) NOT NULL, PRIMARY KEY (order_id, product_id));
CREATE TABLE reviews (id int PRIMARY KEY, product_id int REFERENCES products(id), user_id int REFERENCES users(id), rating int NOT NULL, created_at date NOT NULL);
CREATE TABLE departments (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE employees (id int PRIMARY KEY, name text NOT NULL, department_id int REFERENCES departments(id), manager_id int REFERENCES employees(id), salary int NOT NULL, hire_date date NOT NULL);
CREATE TABLE logins (user_id int REFERENCES users(id), login_date date NOT NULL);
${insert(
  "users",
  users.map((u) => [u.id, u.name, u.email, u.city, u.signupDate]),
)}
${insert(
  "categories",
  categories.map((c) => [c.id, c.name]),
)}
${insert(
  "products",
  products.map((p) => [p.id, p.name, p.categoryId, p.price, p.stock]),
)}
${insert(
  "orders",
  orders.map((o) => [o.id, o.userId, o.orderDate, o.status, o.total]),
)}
${insert(
  "order_items",
  orderItems.map((i) => [i.orderId, i.productId, i.quantity, i.unitPrice]),
)}
${insert(
  "reviews",
  reviews.map((r) => [r.id, r.productId, r.userId, r.rating, r.createdAt]),
)}
${insert(
  "departments",
  departments.map((d) => [d.id, d.name]),
)}
${insert(
  "employees",
  employees.map((e) => [e.id, e.name, e.departmentId, e.managerId, e.salary, e.hireDate]),
)}
${insert(
  "logins",
  logins.map((l) => [l.userId, l.loginDate]),
)}
ANALYZE;
`;

/* ---------------- MongoDB: camelCase documents ---------------- */

export type Doc = Record<string, unknown>;
export type Collections = Record<string, Doc[]>;

const day = (s: string) => new Date(`${s}T00:00:00.000Z`);
const categoryName = (id: number) => categories.find((c) => c.id === id)!.name;
const departmentName = (id: number) => departments.find((d) => d.id === id)!.name;

/** Fresh copies every call, so a query can never change the shared data. */
export function mongoCollections(): Collections {
  return {
    users: users.map((u) => ({
      _id: u.id,
      name: u.name,
      email: u.email,
      city: u.city,
      signupDate: day(u.signupDate),
    })),
    // Category name embedded: no categories collection needed.
    products: products.map((p) => ({
      _id: p.id,
      name: p.name,
      category: categoryName(p.categoryId),
      price: p.price,
      stock: p.stock,
    })),
    // Line items embedded in the order; the customer is a reference.
    orders: orders.map((o) => ({
      _id: o.id,
      userId: o.userId,
      orderDate: day(o.orderDate),
      status: o.status,
      total: o.total,
      items: orderItems
        .filter((i) => i.orderId === o.id)
        .map((i) => ({
          productId: i.productId,
          name: products[i.productId - 1].name,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
    })),
    reviews: reviews.map((r) => ({
      _id: r.id,
      productId: r.productId,
      userId: r.userId,
      rating: r.rating,
      createdAt: day(r.createdAt),
    })),
    departments: departments.map((d) => ({ _id: d.id, name: d.name })),
    employees: employees.map((e) => ({
      _id: e.id,
      name: e.name,
      department: departmentName(e.departmentId),
      managerId: e.managerId,
      salary: e.salary,
      hireDate: day(e.hireDate),
    })),
    logins: logins.map((l) => ({ userId: l.userId, loginDate: day(l.loginDate) })),
  };
}

export const COLLECTION_NOTES: Record<string, string> = {
  users: "One document per customer.",
  products: "Category name embedded as a string; no separate categories collection.",
  orders: "Line items embedded in items[]; customer referenced by userId.",
  reviews: "References both productId and userId.",
  departments: "Kept separate so empty departments still exist.",
  employees: "Department name embedded; managerId references another employee.",
  logins: "One document per user per day.",
};
