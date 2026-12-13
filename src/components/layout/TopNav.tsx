import { Link, NavLink, useLocation } from "react-router-dom";
import { lessons } from "../../course";
import { useUiStore } from "../../store/uiStore";
import { hasWork } from "../../work";
import { WorkSwitch } from "./WorkSwitch";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-lg px-3 py-1.5 font-mono text-sm transition ${
    isActive
      ? "bg-accent/15 text-ink ring-1 ring-accent/40"
      : "text-muted hover:bg-panel-2 hover:text-ink"
  }`;

export function TopNav() {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const lastLessonId = useUiStore((s) => s.lastLessonId) ?? lessons[0].id;
  const inLearn = useLocation().pathname.startsWith("/learn");
  const workVisible = useUiStore((s) => s.workVisible) && hasWork;

  return (
    <header className="sticky top-0 z-30 h-14 print:hidden border-b border-line bg-bg/85 backdrop-blur">
      <div className="flex h-full items-center gap-3 px-4">
        {inLearn && (
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-line px-2 py-1 font-mono text-sm lg:hidden"
            aria-label="Open course menu"
          >
            ☰
          </button>
        )}
        <Link to="/" className="flex items-center gap-2 font-mono text-[15px] font-bold">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <span className="hidden sm:inline md:hidden lg:inline">
            system<span className="text-accent">.</span>visualized
          </span>
        </Link>
        <nav className="ml-2 hidden items-center gap-1 md:flex lg:ml-4">
          <NavLink
            to={`/learn/${lastLessonId}`}
            className={({ isActive }) => linkClass({ isActive: isActive || inLearn })}
          >
            Learn
          </NavLink>
          <NavLink to="/coding" className={linkClass}>
            Coding
          </NavLink>
          <NavLink to="/databases" className={linkClass}>
            Databases
          </NavLink>
          <NavLink to="/practice" className={linkClass}>
            Practice
          </NavLink>
          <NavLink to="/design-lab" className={linkClass}>
            Design Lab
          </NavLink>
          <NavLink to="/cheatsheets" className={linkClass}>
            Cheatsheets
          </NavLink>
          {workVisible && (
            <NavLink to="/work" className={linkClass}>
              Work
            </NavLink>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <WorkSwitch />
          <button
            onClick={() => setSearchOpen(true)}
            className="flex items-center gap-3 rounded-lg border border-line px-3 py-1.5 font-mono text-xs text-faint hover:bg-panel-2 lg:min-w-[240px]"
            aria-label="Search lessons (Command K)"
          >
            <span>⌕</span>
            <span className="hidden flex-1 text-left lg:inline">Search lessons…</span>
            <kbd className="hidden rounded border border-line px-1 text-[10px] lg:inline">⌘K</kbd>
          </button>
          <button
            onClick={toggleTheme}
            className="rounded-lg border border-line px-2.5 py-1.5 text-sm hover:bg-panel-2"
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title="Toggle theme"
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </div>
      </div>
    </header>
  );
}
