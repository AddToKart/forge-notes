import { useCallback, useMemo, useState } from "react";
import {
  FileText,
  GitBranch,
  Search,
  Settings,
  Tag,
  FilePlus,
  Trash2,
  FolderOpen,
  FolderTree,
  List,
  PencilLine,
} from "lucide-react";
import { useUIStore } from "@/services/stores/ui-store";
import { useNotesStore } from "@/services/stores/notes-store";
import { cn } from "@/lib/utils";
import { FileTree } from "@/components/layout/FileTree";
import type { NoteMeta, SortOption, PageRoute } from "@/types";

const NAV_ITEMS: Array<{ route: PageRoute; label: string; icon: typeof FileText }> = [
  { route: "vault", label: "Vault", icon: FileText },
  { route: "graph", label: "Graph", icon: GitBranch },
  { route: "search", label: "Search", icon: Search },
  { route: "settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const {
    sidebarOpen,
    sidebarWidth,
    route,
    setRoute,
    setGraphFocusId,
  } = useUIStore();
  const {
    notes,
    activeNote,
    sortBy,
    sortDir,
    filterTag,
    setSortBy,
    setSortDir,
    setFilterTag,
    openNote,
    deleteNote,
    renameNote,
    createNote,
    loadNotes,
    loading,
  } = useNotesStore();

  const sortedNotes = useMemo(() => {
    let filtered = [...notes];

    if (filterTag) {
      filtered = filtered.filter((n) => n.tags.includes(filterTag!));
    }

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "modified":
          cmp = a.modified_at.localeCompare(b.modified_at);
          break;
        case "title":
          cmp = a.title.localeCompare(b.title);
          break;
        case "created":
          cmp = a.created_at.localeCompare(b.created_at);
          break;
        case "wordCount":
          cmp = a.word_count - b.word_count;
          break;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    return filtered;
  }, [notes, sortBy, sortDir, filterTag]);

  // Collect all unique tags
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const note of notes) {
      for (const tag of note.tags) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort();
  }, [notes]);

  const handleNoteClick = useCallback(
    (note: NoteMeta) => {
      openNote(note.path);
      setRoute("vault");
      setGraphFocusId(note.path);
    },
    [openNote, setRoute, setGraphFocusId],
  );

  const handleNewNote = useCallback(async () => {
    const title = `note-${Date.now()}.md`;
    await createNote(title, `# New Note\n\n`);
    await loadNotes();
  }, [createNote, loadNotes]);

  const handleDeleteNote = useCallback(
    (e: React.MouseEvent, path: string) => {
      e.stopPropagation();
      if (confirm("Delete this note?")) {
        deleteNote(path);
      }
    },
    [deleteNote],
  );

  const toggleSortDir = useCallback(() => {
    setSortDir(sortDir === "asc" ? "desc" : "asc");
  }, [sortDir, setSortDir]);

  const [treeView, setTreeView] = useState(false);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const handleStartRename = useCallback(
    (e: React.MouseEvent, note: NoteMeta) => {
      e.stopPropagation();
      setRenamingPath(note.path);
      setRenameValue(note.title);
    },
    [],
  );

  const handleFinishRename = useCallback(
    async (oldPath: string) => {
      const newName = renameValue.trim();
      if (!newName || newName === oldPath.replace(/\.md$/, "")) {
        setRenamingPath(null);
        return;
      }
      // Derive new path: preserve directory structure
      const parts = oldPath.replace(/\\/g, "/").split("/");
      parts[parts.length - 1] = `${newName}.md`;
      const newPath = parts.join("/");
      await renameNote(oldPath, newPath);
      setRenamingPath(null);
    },
    [renameValue, renameNote],
  );

  const handleRenameKeyDown = useCallback(
    (e: React.KeyboardEvent, oldPath: string) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleFinishRename(oldPath);
      } else if (e.key === "Escape") {
        setRenamingPath(null);
      }
    },
    [handleFinishRename],
  );

  if (!sidebarOpen) return null;

  return (
    <aside
      className="h-full border-r border-app-border bg-app-panel flex flex-col shrink-0 overflow-hidden"
      style={{ width: sidebarWidth }}
    >
      {/* Navigation */}
      <nav className="flex border-b border-app-border">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.route}
            onClick={() => setRoute(item.route)}
            className={cn(
              "flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
              route === item.route
                ? "text-accent border-b-2 border-accent"
                : "text-muted-foreground hover:text-foreground border-b-2 border-transparent",
            )}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
      </nav>

      {/* Sort controls + view toggle */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-app-border">
        {!treeView && (
          <>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-transparent text-xs text-muted-foreground border-none outline-none cursor-pointer"
            >
              <option value="modified">Modified</option>
              <option value="title">Title</option>
              <option value="created">Created</option>
              <option value="wordCount">Words</option>
            </select>
            <button
              onClick={toggleSortDir}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {sortDir === "desc" ? "↓" : "↑"}
            </button>
          </>
        )}
        <div className={cn("flex items-center gap-0.5", treeView && "ml-auto")}>
          <button
            onClick={() => setTreeView(false)}
            className={cn(
              "p-1 rounded transition-colors",
              !treeView
                ? "bg-accent/15 text-accent"
                : "text-muted-foreground hover:text-foreground",
            )}
            title="List view"
          >
            <List size={14} />
          </button>
          <button
            onClick={() => setTreeView(true)}
            className={cn(
              "p-1 rounded transition-colors",
              treeView
                ? "bg-accent/15 text-accent"
                : "text-muted-foreground hover:text-foreground",
            )}
            title="Tree view"
          >
            <FolderTree size={14} />
          </button>
        </div>
      </div>

      {/* Tag filters */}
      {allTags.length > 0 && (
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-app-border overflow-x-auto scrollbar-thin">
          <Tag size={12} className="text-muted-foreground shrink-0" />
          <button
            onClick={() => setFilterTag(null)}
            className={cn(
              "text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap transition-colors",
              !filterTag
                ? "bg-accent/20 text-accent"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            all
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setFilterTag(tag === filterTag ? null : tag)}
              className={cn(
                "text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap transition-colors",
                filterTag === tag
                  ? "bg-accent/20 text-accent"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Notes list / Tree */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-zinc-700 border-t-accent rounded-full animate-spin" />
          </div>
        )}

        {!loading && treeView ? (
          <FileTree
            notes={notes}
            activePath={activeNote?.path ?? null}
            onSelect={handleNoteClick}
            onDelete={handleDeleteNote}
            onCreateNote={handleNewNote}
            renamingPath={renamingPath}
            renameValue={renameValue}
            onRenameChange={setRenameValue}
            onStartRename={(path) => {
              const note = notes.find((n) => n.path === path);
              if (note) {
                setRenamingPath(path);
                setRenameValue(note.title);
              }
            }}
            onFinishRename={handleFinishRename}
            onRenameKeyDown={handleRenameKeyDown}
          />
        ) : !loading && sortedNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <FolderOpen size={32} className="text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground mb-1">No notes yet</p>
            <p className="text-xs text-muted-foreground/60 mb-4">
              Create your first note to get started
            </p>
            <button
              onClick={handleNewNote}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-accent-foreground text-xs font-medium hover:bg-accent/90 transition-colors"
            >
              <FilePlus size={14} />
              New Note
            </button>
          </div>
        ) : !loading ? (
          sortedNotes.map((note) => (
            <div
              key={note.path}
              onClick={() => {
                if (renamingPath !== note.path) handleNoteClick(note);
              }}
              onDoubleClick={() => {
                setRenamingPath(note.path);
                setRenameValue(note.title);
              }}
              className={cn(
                "group flex items-start gap-2 px-3 py-2 cursor-pointer border-b border-app-border/50 transition-colors",
                activeNote?.path === note.path
                  ? "bg-accent/10 border-l-2 border-l-accent"
                  : "hover:bg-muted/30 border-l-2 border-l-transparent",
              )}
            >
              <FileText
                size={14}
                className={cn(
                  "mt-0.5 shrink-0",
                  activeNote?.path === note.path
                    ? "text-accent"
                    : "text-muted-foreground",
                )}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  {renamingPath === note.path ? (
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => handleFinishRename(note.path)}
                      onKeyDown={(e) => handleRenameKeyDown(e, note.path)}
                      className="w-full bg-muted border border-accent/40 rounded px-1 py-0.5 text-sm text-foreground font-medium outline-none"
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span
                      className={cn(
                        "text-sm truncate",
                        activeNote?.path === note.path
                          ? "text-foreground font-medium"
                          : "text-muted-foreground",
                      )}
                    >
                      {note.title}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-muted-foreground/60 font-mono">
                    {note.word_count}w
                  </span>
                  {note.tags.length > 0 && (
                    <span className="text-[10px] text-accent/70 truncate">
                      {note.tags.slice(0, 2).join(", ")}
                      {note.tags.length > 2 && "…"}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  onClick={(e) => handleStartRename(e, note)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-foreground hover:text-accent transition-all"
                  title="Rename"
                >
                  <PencilLine size={12} />
                </button>
                <button
                  onClick={(e) => handleDeleteNote(e, note.path)}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-foreground hover:text-destructive transition-all"
                  title="Delete note"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))
        ) : null}

        {/* Bottom spacing */}
        <div className="h-8" />
      </div>
    </aside>
  );
}
