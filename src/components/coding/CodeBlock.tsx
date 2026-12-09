import type { ReactNode } from "react";

const TOKEN =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b|\b(function|const|let|var|return|if|else|for|while|of|in|new|true|false|null|undefined|break|continue)\b/g;

/** Minimal JavaScript highlighting: comments, strings, numbers, keywords. */
function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push(line.slice(last, i));
    const cls = m[1]
      ? "text-faint italic"
      : m[2]
        ? "text-emerald-600 dark:text-emerald-400"
        : m[3]
          ? "text-amber-600 dark:text-amber-300"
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

export function CodeBlock({
  code,
  activeLine,
  className = "",
}: {
  code: string;
  activeLine?: number;
  className?: string;
}) {
  const lines = code.split("\n");
  return (
    <pre
      className={`overflow-x-auto rounded-xl border border-line bg-panel-2/60 py-3 font-mono text-[13px] leading-6 ${className}`}
    >
      {lines.map((line, i) => {
        const active = activeLine === i + 1;
        return (
          <div
            key={i}
            className={`flex min-w-max pr-4 ${active ? "bg-accent/15" : ""}`}
            aria-current={active ? "step" : undefined}
          >
            <span
              className={`w-10 shrink-0 select-none pr-3 text-right ${active ? "text-accent" : "text-faint"}`}
            >
              {i + 1}
            </span>
            <span
              className={
                active ? "border-l-2 border-accent pl-2" : "border-l-2 border-transparent pl-2"
              }
            >
              {highlight(line)}
              {line === "" && " "}
            </span>
          </div>
        );
      })}
    </pre>
  );
}
