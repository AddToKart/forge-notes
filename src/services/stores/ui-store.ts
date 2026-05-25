import { create } from "zustand";
import type { PageRoute, ViewMode } from "@/types";

interface UIState {
  /** Current route */
  route: PageRoute;
  /** Editor view mode */
  viewMode: ViewMode;
  /** Sidebar open/closed */
  sidebarOpen: boolean;
  /** Sidebar width in pixels */
  sidebarWidth: number;
  /** Theme */
  theme: "dark" | "light";
  /** Search query (global header search) */
  globalSearchQuery: string;
  /** Currently focused note ID for the graph */
  graphFocusId: string | null;

  /** Actions */
  setRoute: (route: PageRoute) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setTheme: (theme: "dark" | "light") => void;
  toggleTheme: () => void;
  setGlobalSearchQuery: (query: string) => void;
  setGraphFocusId: (id: string | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  route: "vault",
  viewMode: "split",
  sidebarOpen: true,
  sidebarWidth: 280,
  theme: "dark",
  globalSearchQuery: "",
  graphFocusId: null,

  setRoute: (route) => set({ route }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
  setTheme: (theme) => {
    if (theme === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    }
    set({ theme });
  },
  toggleTheme: () => {
    const current = document.documentElement.classList.contains("dark") ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    if (next === "light") {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    }
    set({ theme: next });
  },
  setGlobalSearchQuery: (globalSearchQuery) => set({ globalSearchQuery }),
  setGraphFocusId: (graphFocusId) => set({ graphFocusId }),
}));
