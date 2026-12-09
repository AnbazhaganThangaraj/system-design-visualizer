import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CodingState {
  /** Code typed in "Try it yourself", per problem. */
  drafts: Record<string, string>;
  /** Problems whose tests all passed with the learner's code. */
  solved: Record<string, boolean>;
  setDraft(id: string, code: string): void;
  markSolved(id: string): void;
}

export const useCodingStore = create<CodingState>()(
  persist(
    (set) => ({
      drafts: {},
      solved: {},
      setDraft: (id, code) => set((s) => ({ drafts: { ...s.drafts, [id]: code } })),
      markSolved: (id) => set((s) => ({ solved: { ...s.solved, [id]: true } })),
    }),
    { name: "sdv-coding" },
  ),
);
