import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { search } from "../../course/search";
import { useUiStore } from "../../store/uiStore";

const KIND_LABEL = { lesson: "Lesson", step: "Step", page: "Page" };

function Results({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => search(query), [query]);

  useEffect(() => inputRef.current?.focus(), []);

  const go = (i: number) => {
    const r = results[i];
    if (!r) return;
    navigate(r.href);
    onClose();
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <span className="text-faint">⌕</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              go(active);
            } else if (e.key === "Escape") {
              onClose();
            }
          }}
          placeholder="Search lessons and concepts…"
          aria-label="Search lessons and concepts"
          className="h-12 flex-1 bg-transparent font-mono text-sm outline-none placeholder:text-faint"
        />
        <kbd className="rounded border border-line px-1.5 font-mono text-[10px] text-faint">
          esc
        </kbd>
      </div>
      <ul className="max-h-[60vh] overflow-y-auto p-2" role="listbox">
        {results.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-muted">No matches</li>
        )}
        {results.map((r, i) => (
          <li key={r.href + r.title} role="option" aria-selected={i === active}>
            <button
              onMouseEnter={() => setActive(i)}
              onClick={() => go(i)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${i === active ? "bg-accent/15" : ""}`}
            >
              <span className="w-12 shrink-0 font-mono text-[10px] uppercase tracking-wider text-faint">
                {KIND_LABEL[r.kind]}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm ${r.ready ? "text-ink" : "text-muted"}`}>
                  {r.title}
                </span>
                <span className="block truncate font-mono text-[11px] text-faint">
                  {r.subtitle}
                </span>
              </span>
              {i === active && <span className="font-mono text-xs text-faint">↵</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CommandPalette() {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUiStore.getState().searchOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            className="w-full max-w-xl"
            initial={{ y: -8 }}
            animate={{ y: 0 }}
            exit={{ y: -8 }}
          >
            <Results onClose={() => setOpen(false)} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
