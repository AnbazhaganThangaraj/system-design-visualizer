import type { RunOutput } from "./result";

export type Engine = "sql" | "mongo";

const TIMEOUT_MS = 4000;

function runMongoInWorker(code: string): Promise<RunOutput> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./mongo.worker.ts", import.meta.url), { type: "module" });
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ error: `Stopped after ${TIMEOUT_MS / 1000} s. Is there an infinite loop?` });
    }, TIMEOUT_MS);
    worker.onmessage = (e: MessageEvent<RunOutput>) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ error: e.message || "The query crashed." });
    };
    worker.postMessage({ code });
  });
}

/** Run a query on either engine. Postgres is loaded on first use (about 3 MB). */
export async function runQuery(engine: Engine, code: string): Promise<RunOutput> {
  if (engine === "mongo") return runMongoInWorker(code);
  const { runSql } = await import("./postgres");
  return runSql(code);
}

const cache = new Map<string, Promise<RunOutput>>();

/** Reference answers never change, so each is run once per session. */
export function runReference(engine: Engine, code: string): Promise<RunOutput> {
  const key = `${engine}\n${code}`;
  let p = cache.get(key);
  if (!p) {
    p = runQuery(engine, code);
    cache.set(key, p);
  }
  return p;
}
