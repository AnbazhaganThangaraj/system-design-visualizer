/**
 * One small online-shop dataset, loaded into both PostgreSQL and MongoDB.
 * Deterministic (seeded), so every answer is stable. Built to contain the
 * edge cases interview questions rely on: customers who never ordered, a
 * duplicate email, a month with no orders, salary ties, login streaks.
 */

export interface User {
  id: number;
  name: string;
  email: string;
  city: string;
  signupDate: string;
}
export interface Category {
  id: number;
  name: string;
}
export interface Product {
  id: number;
  name: string;
  categoryId: number;
  price: number;
  stock: number;
}
export interface Order {
  id: number;
  userId: number;
  orderDate: string;
  status: "paid" | "shipped" | "pending" | "cancelled";
  total: number;
}
export interface OrderItem {
  orderId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
}
export interface Review {
  id: number;
  productId: number;
  userId: number;
  rating: number;
  createdAt: string;
}
export interface Department {
  id: number;
  name: string;
}
export interface Employee {
  id: number;
  name: string;
  departmentId: number;
  managerId: number | null;
  salary: number;
  hireDate: string;
}
export interface Login {
  userId: number;
  loginDate: string;
}

export const users: User[] = [
  {
    id: 1,
    name: "Aarav Shah",
    email: "aarav@example.com",
    city: "Mumbai",
    signupDate: "2025-01-12",
  },
  {
    id: 2,
    name: "Diya Iyer",
    email: "diya@example.com",
    city: "Chennai",
    signupDate: "2025-02-03",
  },
  {
    id: 3,
    name: "Kabir Mehta",
    email: "kabir@example.com",
    city: "Pune",
    signupDate: "2025-02-20",
  },
  {
    id: 4,
    name: "Ananya Rao",
    email: "ananya@example.com",
    city: "Bengaluru",
    signupDate: "2025-03-08",
  },
  {
    id: 5,
    name: "Vihaan Gupta",
    email: "vihaan@example.com",
    city: "Delhi",
    signupDate: "2025-03-15",
  },
  {
    id: 6,
    name: "Meera Nair",
    email: "meera@example.com",
    city: "Chennai",
    signupDate: "2025-04-01",
  },
  {
    id: 7,
    name: "Arjun Reddy",
    email: "arjun@example.com",
    city: "Hyderabad",
    signupDate: "2025-04-22",
  },
  {
    id: 8,
    name: "Isha Kapoor",
    email: "isha@example.com",
    city: "Delhi",
    signupDate: "2025-05-10",
  },
  {
    id: 9,
    name: "Rohan Das",
    email: "rohan@example.com",
    city: "Bengaluru",
    signupDate: "2025-06-02",
  },
  {
    id: 10,
    name: "Sara Khan",
    email: "sara@example.com",
    city: "Mumbai",
    signupDate: "2025-06-18",
  },
  {
    id: 11,
    name: "Nikhil Jain",
    email: "nikhil@example.com",
    city: "Pune",
    signupDate: "2025-07-07",
  },
  {
    id: 12,
    name: "Priya Menon",
    email: "priya@example.com",
    city: "Bengaluru",
    signupDate: "2025-07-25",
  },
  {
    id: 13,
    name: "Kunal Bose",
    email: "kunal@example.com",
    city: "Hyderabad",
    signupDate: "2025-08-14",
  },
  {
    id: 14,
    name: "Tara Pillai",
    email: "tara@example.com",
    city: "Chennai",
    signupDate: "2025-09-01",
  },
  {
    id: 15,
    name: "Dev Malhotra",
    email: "dev@example.com",
    city: "Delhi",
    signupDate: "2025-09-19",
  },
  { id: 16, name: "Zoya Ali", email: "zoya@example.com", city: "Mumbai", signupDate: "2025-10-05" },
  { id: 17, name: "Yash Verma", email: "yash@example.com", city: "Pune", signupDate: "2025-10-30" },
  {
    id: 18,
    name: "Neha Joshi",
    email: "neha@example.com",
    city: "Bengaluru",
    signupDate: "2025-11-11",
  },
  {
    id: 19,
    name: "Omar Siddiqui",
    email: "omar@example.com",
    city: "Hyderabad",
    signupDate: "2025-12-02",
  },
  // Signed up twice with the same email (for the duplicate-row questions).
  { id: 20, name: "Kabir M.", email: "kabir@example.com", city: "Pune", signupDate: "2026-01-04" },
];

export const categories: Category[] = [
  { id: 1, name: "Electronics" },
  { id: 2, name: "Books" },
  { id: 3, name: "Home" },
  { id: 4, name: "Fashion" },
  { id: 5, name: "Sports" },
];

export const products: Product[] = [
  { id: 1, name: "Wireless earbuds", categoryId: 1, price: 2499, stock: 40 },
  { id: 2, name: "Phone charger", categoryId: 1, price: 799, stock: 120 },
  { id: 3, name: "Smart watch", categoryId: 1, price: 8999, stock: 15 },
  { id: 4, name: "Bluetooth speaker", categoryId: 1, price: 3499, stock: 0 },
  { id: 5, name: "Designing Data-Intensive Apps", categoryId: 2, price: 1299, stock: 25 },
  { id: 6, name: "Clean Code", categoryId: 2, price: 699, stock: 30 },
  { id: 7, name: "The Pragmatic Programmer", categoryId: 2, price: 899, stock: 18 },
  { id: 8, name: "System Design Interview", categoryId: 2, price: 1299, stock: 22 },
  { id: 9, name: "Coffee mug", categoryId: 3, price: 349, stock: 200 },
  { id: 10, name: "Desk lamp", categoryId: 3, price: 1499, stock: 35 },
  { id: 11, name: "Cushion set", categoryId: 3, price: 999, stock: 0 },
  { id: 12, name: "Water bottle", categoryId: 3, price: 449, stock: 150 },
  { id: 13, name: "Cotton T-shirt", categoryId: 4, price: 599, stock: 80 },
  { id: 14, name: "Denim jacket", categoryId: 4, price: 2999, stock: 12 },
  { id: 15, name: "Running shoes", categoryId: 4, price: 4499, stock: 20 },
  { id: 16, name: "Yoga mat", categoryId: 5, price: 899, stock: 60 },
  { id: 17, name: "Dumbbell pair", categoryId: 5, price: 1999, stock: 25 },
  { id: 18, name: "Cricket bat", categoryId: 5, price: 3299, stock: 10 },
  { id: 19, name: "Badminton racket", categoryId: 5, price: 1799, stock: 0 },
  { id: 20, name: "Skipping rope", categoryId: 5, price: 299, stock: 90 },
];

/** mulberry32: tiny seeded PRNG so the generated orders never change. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

function buildOrders(): { orders: Order[]; orderItems: OrderItem[] } {
  const r = rng(42);
  const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  // Users 7, 14, 19 and 20 never order. Some customers order far more often.
  const buyers = [
    1, 1, 1, 2, 2, 3, 4, 4, 4, 5, 5, 6, 8, 8, 9, 10, 10, 11, 12, 12, 13, 15, 16, 17, 18,
  ];
  // Jan–Jun 2026, with no orders at all in April (for "fill the missing month").
  const months = [1, 2, 3, 5, 6];
  const statuses: Order["status"][] = [
    ...Array<Order["status"]>(12).fill("paid"),
    ...Array<Order["status"]>(4).fill("shipped"),
    "pending",
    "pending",
    "cancelled",
    "cancelled",
  ];
  const orders: Order[] = [];
  const orderItems: OrderItem[] = [];
  for (let id = 1; id <= 48; id++) {
    const month = months[Math.floor(((id - 1) / 48) * months.length)];
    const day = 1 + Math.floor(r() * 28);
    const userId = pick(buyers);
    const n = 1 + Math.floor(r() * 3);
    const chosen = new Set<number>();
    while (chosen.size < n) chosen.add(1 + Math.floor(r() * products.length));
    let total = 0;
    for (const productId of [...chosen].sort((a, b) => a - b)) {
      const quantity = 1 + Math.floor(r() * 3);
      const unitPrice = products[productId - 1].price;
      total += quantity * unitPrice;
      orderItems.push({ orderId: id, productId, quantity, unitPrice });
    }
    orders.push({
      id,
      userId,
      orderDate: `2026-${pad(month)}-${pad(day)}`,
      status: pick(statuses),
      total,
    });
  }
  return { orders, orderItems };
}

export const { orders, orderItems } = buildOrders();

function buildReviews(): Review[] {
  const r = rng(7);
  const out: Review[] = [];
  for (let id = 1; id <= 32; id++) {
    const productId = 1 + Math.floor(r() * 16); // products 17–20 have no reviews
    const userId = 1 + Math.floor(r() * 18);
    const rating = 1 + Math.floor(Math.pow(r(), 0.5) * 5); // skewed towards high ratings
    out.push({
      id,
      productId,
      userId,
      rating: Math.min(5, rating),
      createdAt: `2026-${pad(2 + Math.floor(r() * 5))}-${pad(1 + Math.floor(r() * 28))}`,
    });
  }
  return out;
}

export const reviews = buildReviews();

export const departments: Department[] = [
  { id: 1, name: "Engineering" },
  { id: 2, name: "Sales" },
  { id: 3, name: "Marketing" },
  { id: 4, name: "Support" },
  // No employees yet (for LEFT JOIN questions).
  { id: 5, name: "Legal" },
];

export const employees: Employee[] = [
  {
    id: 1,
    name: "Anita Desai",
    departmentId: 1,
    managerId: null,
    salary: 250000,
    hireDate: "2019-04-01",
  },
  {
    id: 2,
    name: "Rahul Sen",
    departmentId: 1,
    managerId: 1,
    salary: 180000,
    hireDate: "2020-06-15",
  },
  {
    id: 3,
    name: "Fatima Sheikh",
    departmentId: 1,
    managerId: 2,
    salary: 140000,
    hireDate: "2021-02-01",
  },
  // Earns more than his manager (Rahul).
  {
    id: 4,
    name: "Leo Fernandes",
    departmentId: 1,
    managerId: 2,
    salary: 190000,
    hireDate: "2021-09-10",
  },
  {
    id: 5,
    name: "Kavya Pillai",
    departmentId: 1,
    managerId: 2,
    salary: 140000,
    hireDate: "2023-01-20",
  },
  {
    id: 6,
    name: "Manish Tiwari",
    departmentId: 2,
    managerId: 1,
    salary: 160000,
    hireDate: "2020-03-03",
  },
  {
    id: 7,
    name: "Sneha Kulkarni",
    departmentId: 2,
    managerId: 6,
    salary: 95000,
    hireDate: "2022-05-05",
  },
  // Earns more than his manager (Manish).
  {
    id: 8,
    name: "Imran Qureshi",
    departmentId: 2,
    managerId: 6,
    salary: 165000,
    hireDate: "2022-11-11",
  },
  {
    id: 9,
    name: "Pooja Batra",
    departmentId: 2,
    managerId: 6,
    salary: 95000,
    hireDate: "2024-02-14",
  },
  {
    id: 10,
    name: "Gaurav Saxena",
    departmentId: 3,
    managerId: 1,
    salary: 150000,
    hireDate: "2021-07-19",
  },
  {
    id: 11,
    name: "Ritika Shah",
    departmentId: 3,
    managerId: 10,
    salary: 90000,
    hireDate: "2023-08-08",
  },
  {
    id: 12,
    name: "Vikram Joshi",
    departmentId: 3,
    managerId: 10,
    salary: 90000,
    hireDate: "2024-10-01",
  },
  {
    id: 13,
    name: "Asha Thomas",
    departmentId: 4,
    managerId: 1,
    salary: 120000,
    hireDate: "2020-12-01",
  },
  {
    id: 14,
    name: "Nitin Rao",
    departmentId: 4,
    managerId: 13,
    salary: 70000,
    hireDate: "2023-03-27",
  },
  {
    id: 15,
    name: "Divya Krishnan",
    departmentId: 4,
    managerId: 13,
    salary: 72000,
    hireDate: "2025-01-06",
  },
];

/** May 2026 logins. User 2 has a 5-day streak, user 5 a 3-day streak, user 8 a 4-day one. */
export const logins: Login[] = [
  ...[1, 3, 6, 10, 11, 20].map((d) => ({ userId: 1, loginDate: `2026-05-${pad(d)}` })),
  ...[4, 5, 6, 7, 8, 15].map((d) => ({ userId: 2, loginDate: `2026-05-${pad(d)}` })),
  ...[2, 9, 16].map((d) => ({ userId: 3, loginDate: `2026-05-${pad(d)}` })),
  ...[1, 2, 12, 13].map((d) => ({ userId: 4, loginDate: `2026-05-${pad(d)}` })),
  ...[18, 19, 20, 25].map((d) => ({ userId: 5, loginDate: `2026-05-${pad(d)}` })),
  ...[5, 7, 9].map((d) => ({ userId: 6, loginDate: `2026-05-${pad(d)}` })),
  ...[10, 11, 12, 13, 22].map((d) => ({ userId: 8, loginDate: `2026-05-${pad(d)}` })),
  ...[3, 4, 28].map((d) => ({ userId: 10, loginDate: `2026-05-${pad(d)}` })),
];
