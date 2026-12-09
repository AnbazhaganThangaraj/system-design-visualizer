import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "dark" | "light";

interface UiState {
  theme: Theme;
  sidebarOpen: boolean;
  sandboxOpen: boolean;
  searchOpen: boolean;
  lastLessonId?: string;
  /** Show the private Work section (only offered when its content exists on this machine). */
  workVisible: boolean;
  toggleTheme(): void;
  setWorkVisible(visible: boolean): void;
  setSidebarOpen(open: boolean): void;
  setSandboxOpen(open: boolean): void;
  setSearchOpen(open: boolean): void;
  setLastLesson(id: string): void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "dark",
      sidebarOpen: false,
      sandboxOpen: true,
      searchOpen: false,
      workVisible: false,
      setWorkVisible: (workVisible) => set({ workVisible }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSandboxOpen: (sandboxOpen) => set({ sandboxOpen }),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      setLastLesson: (lastLessonId) => set({ lastLessonId }),
    }),
    {
      name: "sdv-ui",
      partialize: (s) => ({
        theme: s.theme,
        sandboxOpen: s.sandboxOpen,
        lastLessonId: s.lastLessonId,
        workVisible: s.workVisible,
      }),
    },
  ),
);
