import { create } from "zustand";
import type { NoteMeta, Note, SortOption, SortDirection } from "@/types";
import {
  listNotes,
  loadNoteContent,
  saveNoteContent,
  createNote as createNoteService,
  renameNote as renameNoteService,
  deleteNote as deleteNoteService,
} from "@/services/notes-service";
import { extractWikiLinks } from "@/services/parser";

/** Ensure a note path always ends with .md */
function ensureMdExt(path: string): string {
  return path.endsWith(".md") ? path : `${path}.md`;
}

interface NotesState {
  /** All notes metadata (cached) */
  notes: NoteMeta[];
  /** Currently selected/opened note */
  activeNote: Note | null;
  /** Loading state */
  loading: boolean;
  /** Error state */
  error: string | null;
  /** Sort configuration */
  sortBy: SortOption;
  sortDir: SortDirection;
  /** Filter state */
  filterTag: string | null;
  filterQuery: string;
  /** Content cache (path → content) for search/wiki-link resolution */
  contentCache: Record<string, string>;

  /** Actions */
  loadNotes: () => Promise<void>;
  loadAllContent: () => Promise<void>;
  getNoteContent: (path: string) => Promise<string>;
  /** Returns all [[wiki-links]] from every note: Map<sourcePath, targetTitle[]> */
  getAllWikiLinks: () => Promise<Map<string, string[]>>;
  openNote: (path: string) => Promise<void>;
  saveNote: (path: string, content: string) => Promise<void>;
  renameNote: (oldPath: string, newPath: string) => Promise<void>;
  deleteNote: (path: string) => Promise<void>;
  createNote: (path: string, content?: string) => Promise<void>;
  setSortBy: (sort: SortOption) => void;
  setSortDir: (dir: SortDirection) => void;
  setFilterTag: (tag: string | null) => void;
  setFilterQuery: (query: string) => void;
  clearActiveNote: () => void;
}

export const useNotesStore = create<NotesState>((set, get) => ({
  notes: [],
  activeNote: null,
  loading: false,
  error: null,
  sortBy: "modified",
  sortDir: "desc",
  filterTag: null,
  filterQuery: "",
  contentCache: {},

  loadNotes: async () => {
    set({ loading: true, error: null });
    try {
      const notes = await listNotes();
      set({ notes, loading: false });
    } catch (err) {
      set({ error: (err as Error).message, loading: false });
    }
  },

  loadAllContent: async () => {
    const notes = get().notes;
    const cache: Record<string, string> = {};
    await Promise.all(
      notes.map(async (note) => {
        try {
          cache[note.path] = await loadNoteContent(note.path);
        } catch {
          cache[note.path] = "";
        }
      }),
    );
    set({ contentCache: cache });
  },

  getNoteContent: async (path: string) => {
    // Check cache first
    const cached = get().contentCache[path];
    if (cached !== undefined) return cached;
    // Load and cache
    const content = await loadNoteContent(path);
    set((state) => ({
      contentCache: { ...state.contentCache, [path]: content },
    }));
    return content;
  },

  getAllWikiLinks: async () => {
    const cache = get().contentCache;
    const needsLoad = get().notes.filter((n) => !(n.path in cache));
    if (needsLoad.length > 0) {
      await get().loadAllContent();
    }
    const freshCache = get().contentCache;
    const linkMap = new Map<string, string[]>();
    for (const note of get().notes) {
      const content = freshCache[note.path];
      if (!content) continue;
      const links = extractWikiLinks(content);
      if (links.length > 0) {
        linkMap.set(note.path, links);
      }
    }
    return linkMap;
  },

  openNote: async (rawPath: string) => {
    const path = ensureMdExt(rawPath);
    set({ loading: true, error: null });
    try {
      const content = await loadNoteContent(path);
      const notes = get().notes;
      const meta = notes.find((n) => n.path === path);
      set({
        activeNote: {
          path,
          content,
          title: meta?.title ?? path.replace(/\.md$/, "").replace(/[-_]/g, " "),
          modified_at: meta?.modified_at ?? new Date().toISOString(),
          created_at: meta?.created_at ?? new Date().toISOString(),
          tags: meta?.tags ?? [],
          word_count: content.split(/\s+/).filter(Boolean).length,
        },
        loading: false,
      });
    } catch (err) {
      set({ error: (err as Error).message, loading: false });
    }
  },

  saveNote: async (rawPath: string, content: string) => {
    const path = ensureMdExt(rawPath);
    try {
      await saveNoteContent(path, content);
      // Update cache
      set((state) => ({
        contentCache: { ...state.contentCache, [path]: content },
      }));
      // Refresh the notes list
      await get().loadNotes();
      // Update active note
      const current = get().activeNote;
      if (current && current.path === path) {
        set({
          activeNote: {
            ...current,
            content,
            word_count: content.split(/\s+/).filter(Boolean).length,
          },
        });
      }
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  deleteNote: async (rawPath: string) => {
    const path = ensureMdExt(rawPath);
    try {
      await deleteNoteService(path);
      set((state) => {
        const { [path]: _, ...rest } = state.contentCache;
        return {
          notes: state.notes.filter((n) => n.path !== path),
          activeNote: state.activeNote?.path === path ? null : state.activeNote,
          contentCache: rest,
        };
      });
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  createNote: async (rawPath: string, content = "") => {
    const path = ensureMdExt(rawPath);
    try {
      await createNoteService(path, content);
      await get().loadNotes();
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  renameNote: async (oldRawPath: string, newRawPath: string) => {
    const oldPath = ensureMdExt(oldRawPath);
    const newPath = ensureMdExt(newRawPath);
    if (oldPath === newPath) return;
    try {
      await renameNoteService(oldPath, newPath);
      // Move content in cache
      set((state) => {
        const { [oldPath]: content, ...rest } = state.contentCache;
        if (content !== undefined) {
          return { contentCache: { ...rest, [newPath]: content } };
        }
        return { contentCache: rest };
      });
      // Reload notes to reflect the rename
      await get().loadNotes();
      // Update active note reference
      const active = get().activeNote;
      if (active && active.path === oldPath) {
        await get().openNote(newPath);
      }
    } catch (err) {
      set({ error: (err as Error).message });
    }
  },

  setSortBy: (sortBy) => set({ sortBy }),
  setSortDir: (sortDir) => set({ sortDir }),
  setFilterTag: (filterTag) => set({ filterTag }),
  setFilterQuery: (filterQuery) => set({ filterQuery }),
  clearActiveNote: () => set({ activeNote: null }),
}));
