import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ProgressState {
  completed: Record<string, boolean>;
  /** Practice challenges passed. */
  solved: Record<string, boolean>;
  /** Best quiz score per module, as a fraction 0–1. */
  quizBest: Record<string, number>;
  markCompleted(id: string): void;
  markSolved(id: string): void;
  recordQuiz(moduleId: string, score: number): void;
}

/** Lessons finished, challenges passed and quiz scores, saved in localStorage. */
export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      completed: {},
      solved: {},
      quizBest: {},
      markCompleted: (id) => set((s) => ({ completed: { ...s.completed, [id]: true } })),
      markSolved: (id) => set((s) => ({ solved: { ...s.solved, [id]: true } })),
      recordQuiz: (moduleId, score) =>
        set((s) => ({
          quizBest: { ...s.quizBest, [moduleId]: Math.max(score, s.quizBest[moduleId] ?? 0) },
        })),
    }),
    { name: "sdv-progress" },
  ),
);
