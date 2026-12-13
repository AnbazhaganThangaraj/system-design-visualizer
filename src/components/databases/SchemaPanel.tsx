import { useMemo, useState } from "react";
import {
  COLLECTION_NOTES,
  mongoCollections,
  PAGE_VIEWS_TABLE,
  TABLES,
} from "../../databases/data/seed";
import type { Engine } from "../../databases/engine";
import { runReference } from "../../databases/engine";
import type { ResultTable } from "../../databases/engine/result";
import { ResultGrid } from "./ResultView";

const pretty = (doc: unknown) =>
  JSON.stringify(doc, null, 2).replace(/"(\d{4}-\d{2}-\d{2})T00:00:00\.000Z"/g, 'ISODate("$1")');

/** Tables (PostgreSQL) or collections (MongoDB) a question uses, with a peek at the data. */
export function SchemaPanel({ engine, names }: { engine: Engine; names?: string[] }) {
  const list =
    engine === "sql"
      ? [...TABLES, PAGE_VIEWS_TABLE].filter((t) => !names || names.includes(t.name))
      : null;
  const collections = useMemo(() => mongoCollections(), []);
  const colNames = Object.keys(collections).filter((n) => !names || names.includes(n));
  const [peek, setPeek] = useState<Record<string, ResultTable | undefined>>({});

  if (list) {
    return (
      <div className="space-y-3">
        {list.map((t) => (
          <div key={t.name} className="rounded-xl border border-line">
            <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
              <span className="font-mono text-sm font-semibold">{t.name}</span>
              <button
                type="button"
                className="font-mono text-[11px] text-accent hover:underline"
                onClick={async () => {
                  if (peek[t.name]) return setPeek((p) => ({ ...p, [t.name]: undefined }));
                  const r = await runReference("sql", `SELECT * FROM ${t.name} LIMIT 5`);
                  setPeek((p) => ({ ...p, [t.name]: r.table }));
                }}
              >
                {peek[t.name] ? "hide rows" : "peek at 5 rows"}
              </button>
            </div>
            <ul className="px-3 py-1.5 font-mono text-xs">
              {t.columns.map((c) => (
                <li key={c.name} className="flex flex-wrap gap-x-2 py-0.5">
                  <span className="text-ink">{c.name}</span>
                  <span className="text-faint">{c.type}</span>
                  {c.note && <span className="text-accent/80">{c.note}</span>}
                </li>
              ))}
            </ul>
            {peek[t.name] && (
              <div className="px-2 pb-2">
                <ResultGrid table={peek[t.name]!} />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {colNames.map((n) => (
        <details
          key={n}
          className="rounded-xl border border-line"
          open={!!names && names.length <= 2}
        >
          <summary className="cursor-pointer px-3 py-1.5">
            <span className="font-mono text-sm font-semibold">{n}</span>{" "}
            <span className="font-mono text-[11px] text-faint">{collections[n].length} docs</span>
            <span className="block text-xs text-muted">{COLLECTION_NOTES[n]}</span>
          </summary>
          <pre className="max-h-72 overflow-auto border-t border-line px-3 py-2 font-mono text-[11px] leading-5 text-muted">
            {"// one example document\n" + pretty(collections[n][0])}
          </pre>
        </details>
      ))}
    </div>
  );
}
