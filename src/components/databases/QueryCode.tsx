import type { ReactNode } from "react";

const SQL_KEYWORDS =
  "select|from|where|and|or|not|in|is|null|as|on|join|left|right|inner|full|outer|cross|group|by|having|order|asc|desc|limit|offset|fetch|first|rows|only|with|ties|distinct|union|all|except|intersect|insert|into|values|update|set|delete|using|returning|create|table|index|primary|key|unique|references|case|when|then|else|end|exists|over|partition|range|between|preceding|following|current|row|unbounded|interval|filter|within|explain|analyze|truncate|drop|like|ilike|recursive|materialized|true|false";

const SQL_TOKEN = new RegExp(
  `(--.*$)|('(?:[^']|'')*')|\\b(\\d+(?:\\.\\d+)?)\\b|\\b(${SQL_KEYWORDS})\\b|\\b([a-z_]+)(?=\\s*\\()`,
  "gim",
);
const JS_TOKEN =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(\d+(?:\.\d+)?)\b|(\$[a-zA-Z]+)|\b(db|true|false|null|const|await|async|new)\b/g;

function highlight(line: string, lang: "sql" | "js"): ReactNode[] {
  const re = lang === "sql" ? SQL_TOKEN : JS_TOKEN;
  re.lastIndex = 0;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push(line.slice(last, i));
    const cls = m[1]
      ? "text-faint italic"
      : m[2]
        ? "text-emerald-600 dark:text-emerald-400"
        : m[3]
          ? "text-amber-600 dark:text-amber-300"
          : m[4]
            ? lang === "sql"
              ? "text-violet-600 dark:text-violet-300 font-semibold"
              : "text-sky-600 dark:text-sky-300"
            : "text-violet-600 dark:text-violet-300";
    out.push(
      <span key={i} className={cls}>
        {m[0]}
      </span>,
    );
    last = i + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

/** Read-only, highlighted SQL or MongoDB (JavaScript) code. */
export function QueryCode({
  code,
  lang,
  className = "",
}: {
  code: string;
  lang: "sql" | "js";
  className?: string;
}) {
  return (
    <pre
      className={`overflow-x-auto rounded-xl border border-line bg-panel-2/60 px-4 py-3 font-mono text-[13px] leading-6 ${className}`}
    >
      {code.split("\n").map((line, i) => (
        <div key={i} className="min-w-max">
          {highlight(line, lang)}
          {line === "" && " "}
        </div>
      ))}
    </pre>
  );
}
