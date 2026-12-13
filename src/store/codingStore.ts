import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CodingState {
  /** Code typed in "Try it yourself", per problem. */
  drafts: Record<string, string>;
  /** Problems whose tests all passed with the learner's code. */
  solved: Record<string, boolean>;
  /** Predict-the-output: the option picked for each question. */
  outputPicks: Record<string, number>;
  setDraft(id: string, code: string): void;
  markSolved(id: string): void;
  pickOutput(id: string, option: number): void;
  resetOutput(): void;
}

export const useCodingStore = create<CodingState>()(
  persist(
    (set) => ({
      drafts: {},
      solved: {},
      outputPicks: {},
      setDraft: (id, code) => set((s) => ({ drafts: { ...s.drafts, [id]: code } })),
      markSolved: (id) => set((s) => ({ solved: { ...s.solved, [id]: true } })),
      pickOutput: (id, option) => set((s) => ({ outputPicks: { ...s.outputPicks, [id]: option } })),
      resetOutput: () => set({ outputPicks: {} }),
    }),
    { name: "sdv-coding" },
  ),
);
