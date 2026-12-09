import { useNavigate, useLocation } from "react-router-dom";
import { useUiStore } from "../../store/uiStore";
import { hasWork } from "../../work";

/** On/off switch for the private Work section. Renders nothing where the content isn't present. */
export function WorkSwitch() {
  const visible = useUiStore((s) => s.workVisible);
  const setVisible = useUiStore((s) => s.setWorkVisible);
  const navigate = useNavigate();
  const inWork = useLocation().pathname.startsWith("/work");
  if (!hasWork) return null;
  return (
    <button
      role="switch"
      aria-checked={visible}
      onClick={() => {
        setVisible(!visible);
        if (visible && inWork) navigate("/");
      }}
      title="Private work projects (only on this machine)"
      className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 font-mono text-xs text-muted hover:bg-panel-2"
    >
      <span className="hidden sm:inline">Work</span>
      <span
        className={`relative h-4 w-7 rounded-full transition-colors ${visible ? "bg-amber-500" : "bg-line"}`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${visible ? "left-3.5" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
