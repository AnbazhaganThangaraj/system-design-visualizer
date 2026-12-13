import { useState } from "react";
import { display, type ResultTable, type StageInfo } from "../../databases/engine/result";

const MAX_ROWS = 100;

/** A query result as a table. */
export function ResultGrid({ table, caption }: { table: ResultTable; caption?: string }) {
  if (table.rows.length === 0) {
    return (
      <p className="rounded-xl border border-line px-3 py-2 font-mono text-xs text-muted">0 rows</p>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {caption && (
        <div className="border-b border-line bg-panel-2/60 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
          {caption}
        </div>
      )}
      <div className="max-h-80 overflow-auto">
        <table className="w-full border-collapse font-mono text-xs">
          <thead className="sticky top-0 bg-panel-2">
            <tr>
              {table.columns.map((c, i) => (
                <th
                  key={i}
                  className="whitespace-nowrap border-b border-line px-3 py-1.5 text-left font-semibold"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, MAX_ROWS).map((r, i) => (
              <tr key={i} className="odd:bg-panel even:bg-panel-2/30">
                {r.map((v, j) => {
                  const s = display(v);
                  return (
                    <td
                      key={j}
                      className={`whitespace-pre px-3 py-1 ${
                        table.columns.length > 1 ? "max-w-[22rem] truncate" : ""
                      } ${s === "null" ? "italic text-faint" : ""}`}
                      title={s}
                    >
                      {s}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t border-line px-3 py-1 font-mono text-[10px] text-faint">
        {table.rows.length} row{table.rows.length === 1 ? "" : "s"}
        {table.rows.length > MAX_ROWS && ` · showing first ${MAX_ROWS}`}
      </div>
    </div>
  );
}

/** Step through a MongoDB pipeline: what each stage passed on. */
export function StageViewer({ stages }: { stages: StageInfo[] }) {
  const [i, setI] = useState(stages.length - 1);
  const s = stages[Math.min(i, stages.length - 1)];
  const max = Math.max(...stages.map((x) => x.count), 1);
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-faint">
        Pipeline, stage by stage: documents out of each stage
      </div>
      <div className="flex flex-wrap items-end gap-1.5">
        {stages.map((x, n) => (
          <button
            key={n}
            type="button"
            onClick={() => setI(n)}
            aria-pressed={n === i}
            className={`flex min-w-[4.5rem] flex-col items-stretch rounded-lg border px-2 py-1.5 text-left font-mono text-[11px] transition ${
              n === i
                ? "border-accent bg-accent/15 text-accent"
                : "border-line text-muted hover:bg-panel-2"
            }`}
          >
            <span className="truncate">
              {n + 1}. {x.stage}
            </span>
            <span className="mt-1 h-1 rounded bg-line">
              <span
                className="block h-1 rounded bg-accent"
                style={{ width: `${Math.max(4, (x.count / max) * 100)}%` }}
              />
            </span>
            <span className="mt-0.5 text-faint">{x.count} docs</span>
          </button>
        ))}
      </div>
      <div className="mt-3 font-mono text-[11px] text-muted">
        After <span className="text-accent">{s.stage}</span>: {s.count} document
        {s.count === 1 ? "" : "s"}
        {s.count > s.sample.length && `, first ${s.sample.length} shown`}
      </div>
      <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-panel-2/60 p-2 font-mono text-[11px] leading-5 text-muted">
        {s.sample
          .map((d) =>
            JSON.stringify(d, null, 1)
              .replace(/\n\s*/g, " ")
              .replace(/"(\d{4}-\d{2}-\d{2})T00:00:00\.000Z"/g, 'ISODate("$1")'),
          )
          .join("\n") || "(none)"}
      </pre>
    </div>
  );
}
