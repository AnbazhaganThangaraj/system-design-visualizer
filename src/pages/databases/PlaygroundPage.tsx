import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QueryRunner } from "../../components/databases/QueryRunner";
import { SchemaPanel } from "../../components/databases/SchemaPanel";
import type { Engine } from "../../databases/engine";
import { useDbStore } from "../../store/dbStore";
import { EngineTabs } from "./DbProblemPage";

/** Free-form queries against the shop data, on either engine. */
export function PlaygroundPage() {
  const [params, setParams] = useSearchParams();
  const fromLink =
    params.get("engine") === "mongo" ? "mongo" : params.get("engine") === "sql" ? "sql" : null;
  const [engine, setEngine] = useState<Engine>(fromLink ?? "sql");
  const setDraft = useDbStore((s) => s.setDraft);

  // A "Run in the playground" link replaces the draft once, then the URL is cleaned up.
  const code = params.get("code");
  useEffect(() => {
    if (code === null || !fromLink) return;
    setDraft(`playground:${fromLink}`, code);
    setParams({}, { replace: true });
  }, [code, fromLink, setDraft, setParams]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-6 sm:px-5 sm:py-8">
      <header>
        <p className="font-mono text-xs text-muted">
          <Link to="/databases" className="hover:text-accent">
            Databases
          </Link>{" "}
          / Playground
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Playground</h1>
        <p className="mt-1 max-w-3xl text-muted">
          Run any query against the shop data. PostgreSQL is the real thing, compiled to run in your
          browser. MongoDB queries run on an in-memory engine that speaks the same query language.
          Nothing you change is kept: writes are rolled back after every run.
        </p>
      </header>
      <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
        <div className="mb-3">
          <EngineTabs engine={engine} onChange={setEngine} />
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <QueryRunner key={engine} engine={engine} storageKey={`playground:${engine}`} />
          </div>
          <aside className="min-w-0">
            <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-faint">
              {engine === "sql" ? "All tables" : "All collections"}
            </div>
            <SchemaPanel engine={engine} />
          </aside>
        </div>
      </section>
    </div>
  );
}
