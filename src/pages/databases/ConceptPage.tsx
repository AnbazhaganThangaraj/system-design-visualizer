import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { QueryCode } from "../../components/databases/QueryCode";
import { concepts, getConcept } from "../../databases/concepts";
import { mongoCollections } from "../../databases/data/seed";
import { orderItems, orders, users } from "../../databases/data/shop";
import { DICTIONARY } from "../../databases/dictionary";
import { useDbStore } from "../../store/dbStore";
import { NotFound } from "../NotFound";
import { playgroundLink } from "./links";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <h2 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider">{title}</h2>
      {children}
    </section>
  );
}

const P = ({ children }: { children: ReactNode }) => (
  <p className="text-sm leading-relaxed text-muted">{children}</p>
);

/* ------------------------------------------------------------------ */
/* 1. Tables vs documents                                             */
/* ------------------------------------------------------------------ */

const TONE = {
  order: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/40",
  item: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/40",
  user: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/40",
} as const;

function MiniTable({
  name,
  cols,
  rows,
  tone,
}: {
  name: string;
  cols: string[];
  rows: unknown[][];
  tone: keyof typeof TONE;
}) {
  return (
    <div className={`overflow-x-auto rounded-lg border ${TONE[tone]}`}>
      <div className="px-2 py-1 font-mono text-[11px] font-semibold">{name}</div>
      <table className="w-full font-mono text-[11px]">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} className="px-2 py-0.5 text-left font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-current/10">
              {r.map((v, j) => (
                <td key={j} className="whitespace-nowrap px-2 py-0.5 text-ink">
                  {String(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ORDER_ONE_DOC = mongoCollections().orders.find((o) => o._id === 1)!;

function Documents() {
  const order = orders.find((o) => o.id === 1)!;
  const items = orderItems.filter((i) => i.orderId === 1);
  const user = users.find((u) => u.id === order.userId)!;
  const docText = JSON.stringify(ORDER_ONE_DOC, null, 2).replace(
    /"(\d{4}-\d{2}-\d{2})T00:00:00\.000Z"/g,
    'ISODate("$1")',
  );

  return (
    <>
      <Section title="One order, two shapes">
        <P>
          Here is order #1 from the shop. In PostgreSQL it is spread over three tables and rebuilt
          with JOINs when you read it. In MongoDB it is one document: the line items live inside the
          order, and the customer is a reference (userId) to another collection.
        </P>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="font-mono text-[11px] uppercase tracking-wider text-faint">
              PostgreSQL: 3 tables
            </div>
            <MiniTable
              name="orders"
              tone="order"
              cols={["id", "user_id", "order_date", "status", "total"]}
              rows={[[order.id, order.userId, order.orderDate, order.status, order.total]]}
            />
            <MiniTable
              name="order_items"
              tone="item"
              cols={["order_id", "product_id", "quantity", "unit_price"]}
              rows={items.map((i) => [i.orderId, i.productId, i.quantity, i.unitPrice])}
            />
            <MiniTable
              name="users"
              tone="user"
              cols={["id", "name", "email", "city"]}
              rows={[[user.id, user.name, user.email, user.city]]}
            />
          </div>
          <div>
            <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-faint">
              MongoDB: 1 document in <span className="text-ink">orders</span>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-sky-500/40 bg-sky-500/5 p-3 font-mono text-[11px] leading-5">
              {docText.split("\n").map((line, i) => {
                const inItems = /productId|quantity|unitPrice|"name"/.test(line);
                const isUser = /userId/.test(line);
                return (
                  <div
                    key={i}
                    className={
                      inItems
                        ? "text-emerald-700 dark:text-emerald-300"
                        : isUser
                          ? "text-amber-700 dark:text-amber-300"
                          : "text-sky-700 dark:text-sky-300"
                    }
                  >
                    {line}
                  </div>
                );
              })}
            </pre>
            <p className="mt-2 text-xs text-muted">
              <span className="text-emerald-600 dark:text-emerald-400">Green</span> = the
              order_items rows, now an embedded array.{" "}
              <span className="text-amber-600 dark:text-amber-400">Amber</span> = the customer,
              still a separate document in <code>users</code>; only its id is stored. The product
              name is copied into each item, so showing an order needs no join at all.
            </p>
          </div>
        </div>
      </Section>

      <Section title="Vocabulary">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left font-mono text-[11px] uppercase tracking-wider text-faint">
                <th className="py-1.5 pr-3">PostgreSQL</th>
                <th className="py-1.5 pr-3">MongoDB</th>
                <th className="py-1.5">Note</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {[
                ["database", "database", "Same idea."],
                [
                  "table",
                  "collection",
                  "No fixed columns: documents in one collection can differ.",
                ],
                [
                  "row",
                  "document",
                  "A JSON-like object, stored as BSON (binary JSON with extra types such as dates).",
                ],
                ["column", "field", "Can hold an object or an array, not just a single value."],
                [
                  "primary key",
                  "_id",
                  "Every document has one. It's an ObjectId unless you set it, as this dataset does.",
                ],
                [
                  "foreign key",
                  "reference (e.g. userId)",
                  "Just a stored value; MongoDB doesn't enforce it.",
                ],
                [
                  "JOIN",
                  "embedding, or $lookup",
                  "Usually avoided by storing together what's read together.",
                ],
                ["index", "index", "Same B-tree idea; same reasons to add one."],
                [
                  "SQL",
                  "MQL (MongoDB Query Language)",
                  "Queries are JSON-like objects, not a text language.",
                ],
              ].map(([a, b, c]) => (
                <tr key={a} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 font-mono text-xs">{a}</td>
                  <td className="py-1.5 pr-3 font-mono text-xs text-accent">{b}</td>
                  <td className="py-1.5 text-muted">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Try it">
        <P>Fetch that same order both ways. Notice how much work the join does in SQL.</P>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <TryCode
            lang="sql"
            code={`SELECT o.id, o.order_date, o.status, u.name,
       p.name AS product, oi.quantity
FROM orders o
JOIN users u        ON u.id = o.user_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p     ON p.id = oi.product_id
WHERE o.id = 1;`}
          />
          <TryCode lang="js" code={`db.orders.findOne({ _id: 1 })`} />
        </div>
      </Section>
    </>
  );
}

function TryCode({ lang, code }: { lang: "sql" | "js"; code: string }) {
  return (
    <div>
      <QueryCode code={code} lang={lang} />
      <Link
        to={playgroundLink(lang === "sql" ? "sql" : "mongo", code)}
        className="mt-1.5 inline-block font-mono text-xs text-accent hover:underline"
      >
        ▶ Run in the playground
      </Link>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Embed or reference                                              */
/* ------------------------------------------------------------------ */

const CASES = [
  {
    q: "A blog post and its comments (a popular post gets thousands).",
    a: "reference" as const,
    why: "The comments grow without limit and are often paged through separately. Put them in their own collection with postId. An unbounded array is the classic MongoDB mistake: documents creep towards the 16 MB limit and every new comment rewrites a huge document.",
  },
  {
    q: "A customer's shipping address on an order.",
    a: "embed" as const,
    why: "Copy it into the order. The order must keep the address it was shipped to, even if the customer moves later, so here the duplication is correct, not a problem.",
  },
  {
    q: "The line items of an order.",
    a: "embed" as const,
    why: "They belong to exactly one order, are always read with it, and the list is small and fixed once placed. This is the textbook embed.",
  },
  {
    q: "The customer who placed an order.",
    a: "reference" as const,
    why: "A customer has many orders and their profile changes independently. Store userId and $lookup (or a second query) when you need the name.",
  },
  {
    q: "A product's tags, such as ['wireless', 'bluetooth'].",
    a: "embed" as const,
    why: "A short array of values, read with the product and queryable directly ({ tags: 'wireless' } matches inside arrays). Add a multikey index if you filter by tag a lot.",
  },
  {
    q: "Every price change of a product, kept for years.",
    a: "reference" as const,
    why: "It's an ever-growing history that you rarely read with the product. Use a separate priceHistory collection, or the bucket pattern: one document per product per month.",
  },
];

function EmbedOrReference() {
  const [picks, setPicks] = useState<Record<number, "embed" | "reference">>({});
  const score = CASES.filter((c, i) => picks[i] === c.a).length;
  return (
    <>
      <Section title="The rule of thumb">
        <ul className="space-y-1.5 text-sm text-muted">
          <li>
            <b className="text-ink">Embed</b> when the data belongs to one parent, is read together
            with it, and stays bounded in size.
          </li>
          <li>
            <b className="text-ink">Reference</b> when it's shared by many parents, changes on its
            own, is read on its own, or grows without limit.
          </li>
          <li>
            <b className="text-ink">Design for your queries:</b> what your app reads together, store
            together. In SQL you design the data first and write queries later; in MongoDB it's the
            other way round.
          </li>
        </ul>
      </Section>
      <Section title={`Practise: ${score} / ${CASES.length} right`}>
        <ol className="space-y-3">
          {CASES.map((c, i) => {
            const pick = picks[i];
            return (
              <li key={i} className="rounded-xl border border-line p-3">
                <p className="text-sm">
                  <span className="font-mono text-faint">{i + 1}.</span> {c.q}
                </p>
                <div className="mt-2 flex gap-2">
                  {(["embed", "reference"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPicks((p) => ({ ...p, [i]: opt }))}
                      className={`rounded-lg border px-3 py-1 font-mono text-xs ${
                        pick === opt
                          ? opt === c.a
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                          : "border-line hover:bg-panel-2"
                      }`}
                    >
                      {opt === "embed" ? "Embed" : "Reference"}
                    </button>
                  ))}
                </div>
                {pick && (
                  <p className="mt-2 text-sm text-muted">
                    <b
                      className={
                        pick === c.a
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }
                    >
                      {pick === c.a ? "Right." : `Better to ${c.a}.`}
                    </b>{" "}
                    {c.why}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 3. SQL → MongoDB dictionary                                        */
/* ------------------------------------------------------------------ */

function SqlToMongo() {
  return (
    <>
      <Section title="How to read MongoDB syntax">
        <ol className="space-y-2 text-sm text-muted">
          <li>
            <b className="text-ink">1. db.collection.method(…)</b>: <code>db.orders.find(…)</code>{" "}
            is like <code>SELECT … FROM orders</code>.
          </li>
          <li>
            <b className="text-ink">2. A query is an object.</b> <code>{"{ status: 'paid' }"}</code>{" "}
            means status = 'paid'. Several keys in one object are ANDed.
          </li>
          <li>
            <b className="text-ink">3. A key starting with $ is an operator:</b>{" "}
            <code>{"{ price: { $gt: 2000 } }"}</code> means price &gt; 2000. Others: $lt, $gte, $ne,
            $in, $or, $regex, $exists.
          </li>
          <li>
            <b className="text-ink">4. A string starting with $ is a field's value</b>, inside
            aggregation stages: <code>{'{ $sum: "$total" }'}</code> sums the total field. Without
            the $ you'd sum the text "total".
          </li>
          <li>
            <b className="text-ink">5. Dots reach inside:</b> <code>{'"items.productId"'}</code>{" "}
            looks inside the items array, in quotes because of the dot.
          </li>
          <li>
            <b className="text-ink">6. A pipeline is an array of stages</b> that run in order, each
            feeding the next:{" "}
            <code>
              aggregate([ {"{ $match }"}, {"{ $group }"}, {"{ $sort }"} ])
            </code>
            .
          </li>
        </ol>
      </Section>
      <Section title="Dictionary">
        <div className="space-y-4">
          {DICTIONARY.map((d) => (
            <div
              key={d.what}
              className="grid gap-2 border-b border-line/60 pb-4 last:border-0 lg:grid-cols-[8rem_1fr_1fr]"
            >
              <div className="font-mono text-xs font-semibold text-accent">{d.what}</div>
              <TryCode lang="sql" code={d.sql} />
              <TryCode lang="js" code={d.mongo} />
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 4. When to choose which                                            */
/* ------------------------------------------------------------------ */

function WhenToChoose() {
  const rows: [string, string, string][] = [
    [
      "Data shape",
      "Many related entities, queried in many directions",
      "Self-contained objects read as a whole",
    ],
    ["Schema", "Fixed, enforced by the database", "Flexible; enforce with validators if you want"],
    ["Joins", "First-class and fast", "$lookup exists, but you design to avoid it"],
    [
      "Integrity",
      "Foreign keys, constraints, multi-row transactions",
      "Single-document atomicity; multi-document transactions cost more",
    ],
    ["Scaling writes", "Mostly vertical; sharding needs extra tools (Citus)", "Built-in sharding"],
    [
      "Reporting",
      "Ad-hoc SQL, window functions, mature BI tools",
      "Aggregation pipeline; less natural for ad-hoc analysis",
    ],
    [
      "Good fits",
      "Payments, orders and inventory, accounting, anything relational",
      "Catalogues with varied attributes, content, profiles, event logs, IoT",
    ],
  ];
  return (
    <>
      <Section title="Side by side">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left font-mono text-[11px] uppercase tracking-wider text-faint">
                <th className="py-1.5 pr-3" />
                <th className="py-1.5 pr-3">PostgreSQL</th>
                <th className="py-1.5">MongoDB</th>
              </tr>
            </thead>
            <tbody className="align-top">
              {rows.map(([k, a, b]) => (
                <tr key={k} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 font-mono text-xs text-ink">{k}</td>
                  <td className="py-1.5 pr-3 text-muted">{a}</td>
                  <td className="py-1.5 text-muted">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="How to answer it in an interview">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
          <li>
            Start from the access patterns: what's read together, how often, and at what scale.
          </li>
          <li>
            Name the integrity needs: does money move between records? Then you want multi-row
            transactions and constraints, which points to PostgreSQL.
          </li>
          <li>
            Mention the overlap: PostgreSQL's JSONB stores documents with indexes; MongoDB has
            transactions and $lookup. The choice is about the default fit, not what's possible.
          </li>
          <li>
            It's fine to use both: PostgreSQL for orders and payments, MongoDB for a product
            catalogue or activity feed.
          </li>
        </ol>
        <p className="mt-3 text-sm text-muted">
          Related lessons:{" "}
          <Link to="/learn/sql-nosql" className="text-accent hover:underline">
            SQL vs NoSQL
          </Link>{" "}
          ·{" "}
          <Link to="/learn/cap-consistency" className="text-accent hover:underline">
            CAP and consistency
          </Link>{" "}
          ·{" "}
          <Link to="/learn/sharding" className="text-accent hover:underline">
            Sharding
          </Link>{" "}
          ·{" "}
          <Link to="/learn/transactions" className="text-accent hover:underline">
            Transactions
          </Link>
        </p>
      </Section>
    </>
  );
}

const BODY: Record<string, () => ReactNode> = {
  documents: Documents,
  "embed-or-reference": EmbedOrReference,
  "sql-to-mongo": SqlToMongo,
  "when-to-choose": WhenToChoose,
};

export function ConceptPage() {
  const { conceptId = "" } = useParams();
  const concept = getConcept(conceptId);
  const markRead = useDbStore((s) => s.markRead);
  useEffect(() => {
    if (concept) markRead(concept.id);
  }, [concept, markRead]);
  if (!concept) return <NotFound />;
  const Body = BODY[concept.id];
  const i = concepts.indexOf(concept);
  const next = concepts[i + 1];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-6 sm:px-5 sm:py-8">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/databases" className="hover:text-accent">
            Databases
          </Link>{" "}
          / MongoDB basics / {i + 1} of {concepts.length}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{concept.title}</h1>
        <p className="mt-1 max-w-3xl text-muted">{concept.summary}</p>
      </header>
      <Body />
      <div className="flex justify-end">
        <Link
          to={next ? `/databases/learn/${next.id}` : "/databases/practice/cheap-products"}
          className="rounded-lg bg-accent px-4 py-2 font-mono text-sm font-semibold text-accent-ink"
        >
          {next ? `Next: ${next.title} →` : "Start practising →"}
        </Link>
      </div>
    </div>
  );
}
