import { NavLink, useLocation } from "react-router-dom";
import { lessons } from "../../course";
import { useUiStore } from "../../store/uiStore";
import { hasWork } from "../../work";

/** Bottom navigation on phones, where the top nav links don't fit. */
export function MobileTabBar() {
  const lastLessonId = useUiStore((s) => s.lastLessonId) ?? lessons[0].id;
  const path = useLocation().pathname;
  const workVisible = useUiStore((s) => s.workVisible) && hasWork;
  const tabs = [
    { to: `/learn/${lastLessonId}`, label: "Learn", icon: "◧", active: path.startsWith("/learn") },
    { to: "/coding", label: "Coding", icon: "{}", active: path.startsWith("/coding") },
    { to: "/databases", label: "DB", icon: "⛁", active: path.startsWith("/databases") },
    { to: "/practice", label: "Practice", icon: "◎", active: path.startsWith("/practice") },
    { to: "/design-lab", label: "Lab", icon: "⬡", active: path.startsWith("/design-lab") },
    { to: "/cheatsheets", label: "Sheets", icon: "☰", active: path.startsWith("/cheatsheets") },
    ...(workVisible
      ? [{ to: "/work", label: "Work", icon: "▣", active: path.startsWith("/work") }]
      : []),
  ];
  return (
    <nav
      aria-label="Main"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
    >
      {tabs.map((t) => (
        <NavLink
          key={t.label}
          to={t.to}
          className={`flex flex-col items-center gap-0.5 py-2 font-mono text-[11px] ${
            t.active ? "text-accent" : "text-muted"
          }`}
        >
          <span className="text-base leading-none" aria-hidden>
            {t.icon}
          </span>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
