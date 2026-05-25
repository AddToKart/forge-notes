import { useCallback, useEffect, useRef, useState } from "react";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import { NoteRenderer } from "@/components/renderer/NoteRenderer";
import { ForgeEditor } from "@/components/editor/ForgeEditor";
import { BacklinksPanel } from "@/components/backlinks/BacklinksPanel";
import { PropertiesPanel } from "@/components/properties/PropertiesPanel";
import {
  FileText,
  Clock,
  Hash,
  BookOpen,
  ArrowLeft,
  Pencil,
  Eye,
  Columns2,
  ArrowLeftFromLine,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function VaultPage() {
  const { activeNote, openNote, notes, loading } = useNotesStore();
  const { viewMode } = useUIStore();
  const [editContent, setEditContent] = useState("");
  const [saved, setSaved] = useState(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Update editor when active note changes
  useEffect(() => {
    if (activeNote) {
      setEditContent(activeNote.content);
      setSaved(true);
    }
  }, [activeNote?.path]);

  // Auto-save with debounce
  const handleEdit = useCallback(
    (value: string) => {
      setEditContent(value);
      setSaved(false);

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        if (activeNote) {
          await useNotesStore.getState().saveNote(activeNote.path, value);
          setSaved(true);
        }
      }, 800);
    },
    [activeNote],
  );

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const [showBacklinks, setShowBacklinks] = useState(true);

  // Recent notes for the landing view
  const recentNotes = notes.slice(0, 10);

  // No note selected — show welcome / recent notes
  if (!activeNote) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
        {loading ? (
          <div className="flex items-center gap-3 text-muted-foreground">
            <div className="w-4 h-4 border-2 border-zinc-700 border-t-accent rounded-full animate-spin" />
            <span className="text-sm">Loading notes...</span>
          </div>
        ) : notes.length === 0 ? (
          <div className="text-center max-w-md">
            <BookOpen size={48} className="mx-auto text-muted-foreground/20 mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">
              Welcome to Forge Notes
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your knowledge base for the Forge ecosystem. Create notes,
              link them together, and embed live infrastructure references.
            </p>
            <div className="mt-6 flex items-center gap-3 justify-center">
              <kbd className="px-2 py-0.5 rounded bg-muted text-xs font-mono text-muted-foreground">
                Ctrl+N
              </kbd>
              <span className="text-xs text-muted-foreground">to create a new note</span>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-2xl">
            <h2 className="text-sm font-medium text-foreground mb-4 flex items-center gap-2">
              <Clock size={14} className="text-muted-foreground" />
              Recent Notes
            </h2>
            <div className="space-y-1">
              {recentNotes.map((note) => (
                <button
                  key={note.path}
                  onClick={() => openNote(note.path)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/50 transition-colors text-left group"
                >
                  <FileText
                    size={16}
                    className="text-muted-foreground group-hover:text-accent transition-colors shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm text-foreground truncate block">
                      {note.title}
                    </span>
                    <span className="text-[11px] text-muted-foreground/60">
                      {note.word_count} words
                      {note.tags.length > 0 && ` · ${note.tags.join(", ")}`}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground/40 font-mono">
                    {new Date(note.modified_at).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Note is active — show editor/preview
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Note header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-app-border bg-app-panel/50">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => useNotesStore.getState().clearActiveNote()}
            className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Back to notes"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            <h2 className="text-sm font-medium text-foreground truncate">
              {activeNote.title}
            </h2>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground/60">
              <span>{activeNote.path}</span>
              <span>·</span>
              <span>{activeNote.word_count} words</span>
              {!saved && (
                <>
                  <span>·</span>
                  <span className="text-status-idle">Saving...</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Tags */}
        <div className="flex items-center gap-2">
          {activeNote.tags.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Hash size={12} className="text-muted-foreground" />
              {activeNote.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[10px] font-medium"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Backlinks toggle + View mode toggles */}
          <div className="flex items-center gap-0.5 ml-2 border-l border-app-border/50 pl-2">
            <button
              onClick={() => setShowBacklinks(!showBacklinks)}
              className={cn(
                "p-1 rounded-md transition-colors",
                showBacklinks
                  ? "bg-accent/15 text-accent"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted",
              )}
              title="Toggle backlinks"
            >
              <ArrowLeftFromLine size={14} />
            </button>
            {(["edit", "split", "preview"] as const).map((mode) => {
              const Icon = mode === "edit" ? Pencil : mode === "split" ? Columns2 : Eye;
              return (
                <button
                  key={mode}
                  onClick={() => useUIStore.getState().setViewMode(mode)}
                  className={cn(
                    "p-1 rounded-md transition-colors",
                    viewMode === mode
                      ? "bg-accent/15 text-accent"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted",
                  )}
                  title={mode.charAt(0).toUpperCase() + mode.slice(1)}
                >
                  <Icon size={14} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Properties panel (collapsible frontmatter editor) */}
      <PropertiesPanel
        content={editContent}
        notePath={activeNote.path}
      />

      {/* Editor / Preview content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Edit pane */}
          {(viewMode === "edit" || viewMode === "split") && (
            <div
              className={cn(
                "flex-1 min-w-0 overflow-hidden",
                viewMode === "split" && "border-r border-app-border/50",
              )}
            >
              <ForgeEditor
                value={editContent}
                onChange={handleEdit}
                vimMode={false}
                className="h-full"
              />
            </div>
          )}

          {/* Preview pane */}
          {(viewMode === "preview" || viewMode === "split") && (
            <div className="flex-1 overflow-hidden">
              <NoteRenderer
                note={{ ...activeNote, content: editContent }}
                className="h-full"
              />
            </div>
          )}
        </div>

        {/* Backlinks panel */}
        {showBacklinks && (
          <BacklinksPanel
            notePath={activeNote.path}
            noteTitle={activeNote.title}
            className="shrink-0 max-h-48 overflow-y-auto scrollbar-thin"
          />
        )}
      </div>
    </div>
  );
}
