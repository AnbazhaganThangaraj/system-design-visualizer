import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ProgressState {
  completed: Record<string, boolean>;
  markCompleted(id: string): void;
}

/** Lessons the learner has finished, saved in localStorage. */
export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      completed: {},
      markCompleted: (id) => set((s) => ({ completed: { ...s.completed, [id]: true } })),
    }),
    { name: "sdv-progress" },
  ),
);
