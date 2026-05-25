import { create } from "zustand";
import type { SearchResult } from "@/types";
import { useNotesStore } from "./notes-store";

interface SearchState {
  results: SearchResult[];
  searching: boolean;
  query: string;

  search: (query: string) => void;
  clearSearch: () => void;
}

/** Client-side full-text search over notes metadata and content.
 *  Loads content into cache on first search for content-level matching.
 *  In production this would use FTS5 via the Rust backend.
 */
export const useSearchStore = create<SearchState>((set) => ({
  results: [],
  searching: false,
  query: "",

  search: async (query: string) => {
    if (!query.trim()) {
      set({ results: [], searching: false, query: "" });
      return;
    }

    set({ searching: true, query });
    const store = useNotesStore.getState();
    const notes = store.notes;
    const lowerQuery = query.toLowerCase();

    // Load content cache if needed for body search
    const cache = store.contentCache;
    const needsContent = notes.some(
      (n) =>
        !(n.path in cache) &&
        !n.title.toLowerCase().includes(lowerQuery) &&
        !n.tags.some((t) => t.toLowerCase().includes(lowerQuery)),
    );
    if (needsContent && Object.keys(cache).length === 0) {
      await useNotesStore.getState().loadAllContent();
    }
    const freshCache = useNotesStore.getState().contentCache;

    const results: SearchResult[] = [];

    for (const note of notes) {
      let score = 0;
      let snippet = "";

      // Title match (highest score)
      const titleLower = note.title.toLowerCase();
      if (titleLower.includes(lowerQuery)) {
        score = 1.0;
        snippet = note.title;
      }

      // Tag match
      if (score < 0.8 && note.tags.some((t) => t.toLowerCase().includes(lowerQuery))) {
        score = Math.max(score, 0.8);
        snippet = `Tags: ${note.tags.filter((t) => t.toLowerCase().includes(lowerQuery)).join(", ")}`;
      }

      // Content match
      if (score < 0.6) {
        const content = freshCache[note.path];
        if (content) {
          const contentLower = content.toLowerCase();
          const idx = contentLower.indexOf(lowerQuery);
          if (idx !== -1) {
            score = 0.6;
            // Extract surrounding context for snippet
            const start = Math.max(0, idx - 50);
            const end = Math.min(content.length, idx + lowerQuery.length + 50);
            let rawSnippet = content.slice(start, end).replace(/\n/g, " ");
            if (start > 0) rawSnippet = "…" + rawSnippet;
            if (end < content.length) rawSnippet = rawSnippet + "…";
            snippet = rawSnippet;
          }
        }
      }

      if (score > 0) {
        results.push({
          notePath: note.path,
          title: note.title,
          snippet: snippet || `In "${note.path}" — ${note.word_count} words`,
          score,
        });
      }
    }

    results.sort((a, b) => b.score - a.score);
    set({ results, searching: false });
  },

  clearSearch: () => {
    set({ results: [], searching: false, query: "" });
    // Content cache stays warm for subsequent searches
  },
}));
