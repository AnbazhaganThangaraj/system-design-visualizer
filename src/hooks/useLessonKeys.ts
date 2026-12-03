import { useEffect } from "react";
import { useSimulationStore } from "../store/simulationStore";

/** ← → step, R replay, Space pause. Ignored while typing in a form field. */
export function useLessonKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "SELECT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable)
      )
        return;
      const s = useSimulationStore.getState();
      if (e.key === "ArrowRight") s.goToStep(s.stepIndex + 1);
      else if (e.key === "ArrowLeft") s.goToStep(s.stepIndex - 1);
      else if (e.key === "r" || e.key === "R") s.replay();
      else if (e.key === " ") s.setRunning(!s.running);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
