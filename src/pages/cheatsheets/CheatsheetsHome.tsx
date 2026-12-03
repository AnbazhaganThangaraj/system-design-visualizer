import { Link } from "react-router-dom";
import { cheatsheets } from "../../cheatsheets";
import { modules } from "../../course";

export function CheatsheetsHome() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <p className="font-mono text-xs uppercase tracking-wider text-accent">Cheatsheets</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        Everything on one page per module
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        The numbers, rules of thumb and trade-offs from each module, plus phrases that show you
        understand them. Good for revising before an interview or a design review. Each one prints
        cleanly.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const sheet = cheatsheets.find((c) => c.moduleId === m.id);
          if (!sheet) return null;
          return (
            <Link
              key={m.id}
              to={`/cheatsheets/${m.id}`}
              className="group rounded-2xl border border-line bg-panel p-5 transition hover:border-accent/60"
            >
              <span className={`font-mono text-xs ${m.color}`}>Module {m.number}</span>
              <h2 className="mt-1 text-lg font-semibold group-hover:text-accent">{m.title}</h2>
              <p className="mt-2 text-sm text-muted">{sheet.intro}</p>
              <p className="mt-3 font-mono text-[11px] text-faint">
                {sheet.sections.map((s) => s.title).join(" · ")}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
