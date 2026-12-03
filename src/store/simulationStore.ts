import { create } from "zustand";
import { Simulation } from "../engine/Simulation";
import type { ControlTarget, PropValue, Snapshot } from "../engine/types";
import type { Lesson } from "../course/types";

const HISTORY = 60;

interface SimulationState {
  lesson: Lesson | null;
  sim: Simulation | null;
  snapshot: Snapshot | null;
  /** Snapshot taken just before the current step was applied, for "What changed". */
  baseline: Snapshot | null;
  /** Headline metric history for sparklines. */
  history: number[];
  running: boolean;
  speed: number;
  stepIndex: number;
  /** Bumped whenever a prop changes so controls re-read values from the engine. */
  propsVersion: number;

  load(lesson: Lesson): void;
  publish(): void;
  setProp(target: ControlTarget, value: PropValue): void;
  setRunning(running: boolean): void;
  setSpeed(speed: number): void;
  goToStep(index: number): void;
  /** Restart the simulation and replay the current step from a clean state. */
  replay(): void;
}

function applySteps(sim: Simulation, lesson: Lesson, from: number, to: number) {
  for (let i = from; i <= to; i++) {
    for (const [target, value] of Object.entries(lesson.steps[i]?.set ?? {})) {
      sim.setProp(target as ControlTarget, value);
    }
  }
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  lesson: null,
  sim: null,
  snapshot: null,
  baseline: null,
  history: [],
  running: true,
  speed: 1,
  stepIndex: 0,
  propsVersion: 0,

  load(lesson) {
    const sim = new Simulation(lesson);
    sim.speed = get().speed;
    applySteps(sim, lesson, 0, 0);
    set({
      lesson,
      sim,
      snapshot: sim.snapshot(),
      baseline: null,
      history: [],
      stepIndex: 0,
      running: true,
      propsVersion: get().propsVersion + 1,
    });
  },

  publish() {
    const { sim, history } = get();
    if (!sim) return;
    const snapshot = sim.snapshot();
    set({ snapshot, history: [...history.slice(-(HISTORY - 1)), snapshot.metrics.successRate] });
  },

  setProp(target, value) {
    get().sim?.setProp(target, value);
    set((s) => ({ propsVersion: s.propsVersion + 1 }));
  },

  setRunning(running) {
    set({ running });
  },

  setSpeed(speed) {
    const { sim } = get();
    if (sim) sim.speed = speed;
    set({ speed });
  },

  goToStep(index) {
    const { sim, lesson, stepIndex } = get();
    if (!sim || !lesson) return;
    const i = Math.max(0, Math.min(index, lesson.steps.length - 1));
    if (i === stepIndex && get().baseline) return;
    const baseline = sim.snapshot();
    // Moving forward one step keeps the learner's sandbox tweaks; a jump rebuilds the state.
    if (i === stepIndex + 1) applySteps(sim, lesson, i, i);
    else applySteps(sim, lesson, 0, i);
    set((s) => ({ stepIndex: i, baseline, propsVersion: s.propsVersion + 1 }));
  },

  replay() {
    const { sim, lesson, stepIndex } = get();
    if (!sim || !lesson) return;
    sim.reset();
    applySteps(sim, lesson, 0, stepIndex);
    set((s) => ({
      baseline: null,
      history: [],
      snapshot: sim.snapshot(),
      running: true,
      propsVersion: s.propsVersion + 1,
    }));
  },
}));
