/**
 * Client-side note operations that work in both Tauri and web mode.
 * In web mode, notes are stored in localStorage.
 * In Tauri mode, notes are stored on the filesystem.
 */
import { isTauri, tauriInvoke } from "@/lib/tauri";
import type { NoteMeta } from "@/types";

const LS_KEY = "forge-notes-data";

interface WebStorage {
  notes: Record<string, { content: string; meta: NoteMeta }>;
}

function getWebStorage(): WebStorage {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : { notes: {} };
  } catch {
    return { notes: {} };
  }
}

function saveWebStorage(storage: WebStorage) {
  localStorage.setItem(LS_KEY, JSON.stringify(storage));
}

/** Load note content — filesystem in Tauri, localStorage in web */
export async function loadNoteContent(path: string): Promise<string> {
  if (isTauri()) {
    return tauriInvoke<string>("read_note", { path });
  }
  const storage = getWebStorage();
  return storage.notes[path]?.content ?? "";
}

/** Save note content */
export async function saveNoteContent(path: string, content: string): Promise<void> {
  if (isTauri()) {
    return tauriInvoke("write_note", { path, content });
  }
  const storage = getWebStorage();
  const now = new Date().toISOString();
  storage.notes[path] = {
    content,
    meta: {
      path,
      title: path.replace(/\.md$/, "").replace(/[-_]/g, " "),
      modified_at: now,
      created_at: storage.notes[path]?.meta?.created_at ?? now,
      tags: [],
      word_count: content.split(/\s+/).filter(Boolean).length,
    },
  };
  saveWebStorage(storage);
}

/** List all notes */
export async function listNotes(): Promise<NoteMeta[]> {
  if (isTauri()) {
    return tauriInvoke<NoteMeta[]>("list_notes");
  }
  const storage = getWebStorage();
  return Object.values(storage.notes)
    .map((n) => n.meta)
    .sort((a, b) => b.modified_at.localeCompare(a.modified_at));
}

/** Create a new note */
export async function createNote(path: string, content = ""): Promise<void> {
  if (isTauri()) {
    return tauriInvoke("write_note", { path, content });
  }
  const storage = getWebStorage();
  const now = new Date().toISOString();
  storage.notes[path] = {
    content,
    meta: {
      path,
      title: path.replace(/\.md$/, "").replace(/[-_]/g, " "),
      modified_at: now,
      created_at: now,
      tags: [],
      word_count: 0,
    },
  };
  saveWebStorage(storage);
}

/** Derive the display title used in wiki-links from a file path */
export function pathToTitle(path: string): string {
  return path.replace(/\.md$/, "").replace(/[/\\]/g, "/").split("/").pop() ?? "";
}

/** Update all wiki-links referencing oldTitle → newTitle across all notes */
export async function updateWikiLinks(
  oldTitle: string,
  newTitle: string,
): Promise<void> {
  if (isTauri()) {
    const allNotes = await tauriInvoke<NoteMeta[]>("list_notes");
    for (const note of allNotes) {
      if (note.path === oldTitle || note.path === newTitle) continue;
      const content = await tauriInvoke<string>("read_note", { path: note.path });
      const updated = replaceWikiLinkTitle(content, oldTitle, newTitle);
      if (updated !== content) {
        await tauriInvoke("write_note", { path: note.path, content: updated });
      }
    }
    return;
  }

  // Web mode: update localStorage
  const storage = getWebStorage();
  for (const [path, data] of Object.entries(storage.notes)) {
    if (path === oldTitle || path === newTitle) continue;
    const updated = replaceWikiLinkTitle(data.content, oldTitle, newTitle);
    if (updated !== data.content) {
      storage.notes[path] = { ...data, content: updated };
    }
  }
  saveWebStorage(storage);
}

/** Replace [[Old Title]] → [[New Title]] and [[Old Title|display]] → [[New Title|display]] */
function replaceWikiLinkTitle(content: string, oldTitle: string, newTitle: string): string {
  // Escape special regex characters in titles
  const escaped = oldTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`\\[\\[${escaped}(\\|[^\\]]*)?\\]\\]`, "g");
  return content.replace(regex, (_, display) => {
    if (display) {
      return `[[${newTitle}${display}]]`;
    }
    return `[[${newTitle}]]`;
  });
}

/** Rename a note — moves the file and updates all wiki-links referencing it */
export async function renameNote(oldPath: string, newPath: string): Promise<void> {
  if (oldPath === newPath) return;

  const oldTitle = pathToTitle(oldPath);
  const newTitle = pathToTitle(newPath);

  if (isTauri()) {
    // Read the content
    const content = await tauriInvoke<string>("read_note", { path: oldPath });
    // Write to new path
    await tauriInvoke("write_note", { path: newPath, content });
    // Delete old path
    await tauriInvoke("delete_note", { path: oldPath });
    // Update wiki-links in all other notes
    await updateWikiLinks(oldTitle, newTitle);
    return;
  }

  // Web mode
  const storage = getWebStorage();
  if (!storage.notes[oldPath]) throw new Error(`Note not found: ${oldPath}`);

  const data = storage.notes[oldPath];
  delete storage.notes[oldPath];

  storage.notes[newPath] = {
    ...data,
    meta: { ...data.meta, path: newPath, modified_at: new Date().toISOString() },
  };
  saveWebStorage(storage);

  // Update wiki-links in all other notes
  await updateWikiLinks(oldTitle, newTitle);
}

/** Delete a note */
export async function deleteNote(path: string): Promise<void> {
  if (isTauri()) {
    return tauriInvoke("delete_note", { path });
  }
  const storage = getWebStorage();
  delete storage.notes[path];
  saveWebStorage(storage);
}
