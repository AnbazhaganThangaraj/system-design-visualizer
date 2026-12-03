import { useState } from "react";
import { Link } from "react-router-dom";
import { modules, totalLessons } from "../../course";
import { isLesson } from "../../course/types";
import { useProgressStore } from "../../store/progressStore";
import { useUiStore } from "../../store/uiStore";

function Folder({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 16" className={`h-4 w-5 shrink-0 ${className}`} aria-hidden>
      <path
        d="M1 3a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z"
        fill="currentColor"
        opacity="0.85"
      />
    </svg>
  );
}

function ProgressPanel() {
  const completed = useProgressStore((s) => s.completed);
  const [open, setOpen] = useState(true);
  const done = Object.keys(completed).length;

  return (
    <div className="m-3 rounded-xl border border-line bg-panel p-4">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between font-mono text-xs"
      >
        <span className="font-semibold uppercase tracking-wider">Progress</span>
        <span className="text-muted">
          {done} / {totalLessons} {open ? "▴" : "▾"}
        </span>
      </button>
      <div className="mt-3 h-2 overflow-hidden rounded-full border border-line">
        <div
          className="h-full bg-emerald-500 transition-all"
          style={{ width: `${(done / totalLessons) * 100}%` }}
        />
      </div>
      {open && (
        <ul className="mt-3 space-y-1.5">
          {modules.map((m) => {
            const n = m.lessons.filter((l) => completed[l.id]).length;
            return (
              <li key={m.id} className="flex items-center gap-2 font-mono text-xs">
                <span
                  className={`grid h-3.5 w-3.5 place-items-center rounded-sm border text-[9px] ${
                    n === m.lessons.length
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : n > 0
                        ? "border-emerald-500 bg-emerald-500/30"
                        : "border-line"
                  }`}
                >
                  {n === m.lessons.length ? "✓" : ""}
                </span>
                <span className="flex-1 truncate text-muted">{m.title}</span>
                <span className="text-faint">
                  {n}/{m.lessons.length}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CourseSidebar({ currentId }: { currentId?: string }) {
  const completed = useProgressStore((s) => s.completed);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const currentModule = modules.find((m) => m.lessons.some((l) => l.id === currentId))?.id;
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    currentModule ? { [currentModule]: true } : {},
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pt-5 pb-2 font-mono text-sm">
        <span className="font-semibold">Course</span>
        <span className="text-xs text-faint">{totalLessons} lessons</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        {modules.map((m) => {
          const isOpen = open[m.id] ?? false;
          const done = m.lessons.filter((l) => completed[l.id]).length;
          return (
            <div key={m.id}>
              <button
                onClick={() => setOpen((o) => ({ ...o, [m.id]: !isOpen }))}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 font-mono text-[13px] hover:bg-panel-2"
              >
                <span
                  className={`w-3 text-[10px] text-faint transition ${isOpen ? "rotate-90" : ""}`}
                >
                  ▶
                </span>
                <Folder className={m.color} />
                <span className="flex-1 truncate text-left">
                  {m.number}. {m.title}
                </span>
                <span className="text-[11px] text-faint">
                  {done}/{m.lessons.length}
                </span>
              </button>
              {isOpen && (
                <ul className="mb-1 ml-[18px] border-l border-line pl-3">
                  {m.lessons.map((l) => {
                    const current = l.id === currentId;
                    const ready = isLesson(l);
                    return (
                      <li key={l.id}>
                        <Link
                          to={`/learn/${l.id}`}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-2 rounded-md px-2 py-1.5 font-mono text-[12.5px] ${
                            current
                              ? "bg-accent/15 text-ink ring-1 ring-accent/40"
                              : ready
                                ? "text-ink/90 hover:bg-panel-2"
                                : "text-faint hover:bg-panel-2"
                          }`}
                        >
                          <span className="w-3 text-[10px]">
                            {completed[l.id] ? "✓" : ready ? "○" : "·"}
                          </span>
                          <span className="flex-1 truncate">{l.title}</span>
                          {!ready && <span className="text-[10px] uppercase">soon</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <ProgressPanel />
    </div>
  );
}
