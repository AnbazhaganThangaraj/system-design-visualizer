import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Engine } from "../databases/engine";

interface DbState {
  /** Typed queries, keyed by "problemId:engine" or "playground:engine". */
  drafts: Record<string, string>;
  /** Problems solved per engine. */
  solved: Record<string, Partial<Record<Engine, boolean>>>;
  /** Concept lessons opened. */
  readConcepts: Record<string, boolean>;
  setDraft(key: string, code: string): void;
  markSolved(id: string, engine: Engine): void;
  markRead(id: string): void;
}

export const useDbStore = create<DbState>()(
  persist(
    (set) => ({
      drafts: {},
      solved: {},
      readConcepts: {},
      setDraft: (key, code) => set((s) => ({ drafts: { ...s.drafts, [key]: code } })),
      markSolved: (id, engine) =>
        set((s) => ({ solved: { ...s.solved, [id]: { ...s.solved[id], [engine]: true } } })),
      markRead: (id) => set((s) => ({ readConcepts: { ...s.readConcepts, [id]: true } })),
    }),
    { name: "sdv-databases" },
  ),
);
