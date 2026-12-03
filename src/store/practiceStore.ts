import { create } from "zustand";
import type { Snapshot } from "../engine/types";
import { evaluate, HOLD_MS, WARMUP_MS } from "../practice";
import type { Challenge } from "../practice/types";
import { useSimulationStore } from "./simulationStore";

interface PracticeState {
  /** Snapshot from when every goal started holding. */
  holdStart: Snapshot | null;
  /** Simulation time of the last settings change (or reset). */
  changedAt: number;
  passed: boolean;
  reset(): void;
}

export const usePracticeStore = create<PracticeState>((set) => ({
  holdStart: null,
  changedAt: 0,
  passed: false,
  reset: () => set({ holdStart: null, changedAt: 0, passed: false }),
}));

/** Watch the running simulation and track whether the challenge's goals hold. Returns an unsubscribe. */
export function trackChallenge(ch: Challenge, onPass: () => void): () => void {
  usePracticeStore.getState().reset();
  return useSimulationStore.subscribe((s, prev) => {
    const practice = usePracticeStore.getState();
    if (!s.sim || !s.snapshot) return;
    if (s.propsVersion !== prev.propsVersion) {
      usePracticeStore.setState({ changedAt: s.sim.time, holdStart: null });
      return;
    }
    if (s.snapshot === prev.snapshot || practice.passed) return;
    const snap = s.snapshot;
    const warming = snap.time - practice.changedAt < WARMUP_MS;
    const { allPass } = evaluate(ch, {
      snap,
      holdStart: practice.holdStart,
      prop: (t) => s.sim!.getProp(t),
    });
    if (warming || !allPass) {
      if (practice.holdStart) usePracticeStore.setState({ holdStart: null });
    } else if (!practice.holdStart) {
      usePracticeStore.setState({ holdStart: snap });
    } else if (snap.time - practice.holdStart.time >= HOLD_MS) {
      usePracticeStore.setState({ passed: true });
      onPass();
    }
  });
}
