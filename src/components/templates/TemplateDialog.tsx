import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import {
  buildTemplateVars,
  substituteTemplate,
  getTemplateNotes,
  dailyNotePath,
  todayDate,
  DEFAULT_DAILY_TEMPLATE,
  DEFAULT_NOTE_TEMPLATE,
} from "@/services/templates";
import { loadNoteContent } from "@/services/notes-service";
import {
  FileText,
  Calendar,
  LayoutTemplate,
  Plus,
  FileDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NoteMeta } from "@/types";

interface TemplateDialogProps {
  open: boolean;
  onClose: () => void;
  initialTab?: "templates" | "daily";
}

type Tab = "templates" | "daily";

export function TemplateDialog({ open, onClose, initialTab = "templates" }: TemplateDialogProps) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const notes = useNotesStore((s) => s.notes);
  const activeNote = useNotesStore((s) => s.activeNote);
  const openNote = useNotesStore((s) => s.openNote);
  const createNote = useNotesStore((s) => s.createNote);
  const saveNote = useNotesStore((s) => s.saveNote);
  const loadNotes = useNotesStore((s) => s.loadNotes);
  const setRoute = useUIStore((s) => s.setRoute);

  const templates = getTemplateNotes(notes);

  // Reset state and sync initial tab when opened
  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelectedIndex(0);
    }
  }, [open, initialTab]);

  /** Insert template content into the current active note */
  const handleInsertTemplate = useCallback(
    async (template: NoteMeta) => {
      if (!activeNote) return;

      const templateContent = await loadNoteContent(template.path);

      // Build vars from the active note's title
      const vars = buildTemplateVars(activeNote.title);
      const substituted = substituteTemplate(templateContent, vars);

      // Append to current note content
      const newContent = activeNote.content + "\n\n" + substituted;
      await saveNote(activeNote.path, newContent);
      onClose();
    },
    [activeNote, saveNote, onClose],
  );

  /** Create a new note from a template */
  const handleCreateFromTemplate = useCallback(
    async (template: NoteMeta) => {
      const templateContent = await loadNoteContent(template.path);

      const title = `note-${Date.now()}`;
      const vars = buildTemplateVars(title);
      const substituted = substituteTemplate(templateContent, vars);

      await createNote(`${title}.md`, substituted);
      await loadNotes();
      await openNote(`${title}.md`);
      setRoute("vault");
      onClose();
    },
    [createNote, loadNotes, openNote, setRoute, onClose],
  );

  /** Create or open today's daily note */
  const handleDailyNote = useCallback(async () => {
    const path = dailyNotePath();
    const existing = notes.find((n) => n.path === path);

    if (existing) {
      await openNote(path);
    } else {
      const vars = buildTemplateVars(todayDate());
      const content = substituteTemplate(DEFAULT_DAILY_TEMPLATE, vars);
      await createNote(path, content);
      await loadNotes();
      await openNote(path);
    }
    setRoute("vault");
    onClose();
  }, [notes, openNote, createNote, loadNotes, setRoute, onClose]);

  /** Create a new blank note */
  const handleNewNote = useCallback(async () => {
    const title = `note-${Date.now()}`;
    const vars = buildTemplateVars(title);
    const content = substituteTemplate(DEFAULT_NOTE_TEMPLATE, vars);
    await createNote(`${title}.md`, content);
    await loadNotes();
    await openNote(`${title}.md`);
    setRoute("vault");
    onClose();
  }, [createNote, loadNotes, openNote, setRoute, onClose]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => {
            const max = tab === "daily" ? 2 : templates.length + 1;
            return Math.min(i + 1, max - 1);
          });
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          if (tab === "daily") {
            if (selectedIndex === 0) handleDailyNote();
            else if (selectedIndex === 1) handleNewNote();
          } else {
            if (selectedIndex === 0) {
              handleNewNote();
            } else {
              const tmpl = templates[selectedIndex - 1];
              if (tmpl) handleCreateFromTemplate(tmpl);
            }
          }
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
        case "Tab":
          e.preventDefault();
          setTab((t) => (t === "templates" ? "daily" : "templates"));
          setSelectedIndex(0);
          break;
      }
    },
    [tab, selectedIndex, templates, handleDailyNote, handleNewNote, handleCreateFromTemplate, onClose],
  );

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const item = listRef.current.children[selectedIndex] as HTMLElement | undefined;
      item?.scrollIntoView({ block: "nearest" });
    }
  }, [selectedIndex]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />

      {/* Dialog */}
      <div className="relative w-full max-w-lg rounded-xl border border-app-border bg-app-panel shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Tabs */}
        <div className="flex border-b border-app-border">
          <button
            onClick={() => { setTab("templates"); setSelectedIndex(0); }}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors flex-1 justify-center",
              tab === "templates"
                ? "text-accent border-b-2 border-accent bg-accent/5"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutTemplate size={14} />
            Templates
          </button>
          <button
            onClick={() => { setTab("daily"); setSelectedIndex(0); }}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs font-medium transition-colors flex-1 justify-center",
              tab === "daily"
                ? "text-accent border-b-2 border-accent bg-accent/5"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Calendar size={14} />
            Daily Notes
          </button>
        </div>

        {/* Tab content */}
        <div ref={listRef} className="max-h-72 overflow-y-auto scrollbar-thin py-1" onKeyDown={handleKeyDown}>
          {tab === "templates" ? (
            <>
              {/* New blank note */}
              <button
                onClick={() => {
                  handleNewNote();
                }}
                onMouseEnter={() => setSelectedIndex(0)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors",
                  selectedIndex === 0
                    ? "bg-accent/10 text-accent"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
                )}
              >
                <Plus size={16} className={cn("shrink-0", selectedIndex === 0 ? "text-accent" : "text-muted-foreground/50")} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm">New blank note</div>
                  <div className="text-[10px] text-muted-foreground/50">Create a new note from the default template</div>
                </div>
              </button>

              {templates.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No templates yet. Create a note with <code className="text-accent">type: template</code> in frontmatter.
                </div>
              ) : (
                templates.map((template, i) => {
                  const idx = i + 1;
                  return (
                    <div key={template.path} className="group">
                      <button
                        onClick={() => {
                          // Enter on "create new" creates; Ctrl+Enter inserts
                          if (activeNote) {
                            handleInsertTemplate(template);
                          } else {
                            handleCreateFromTemplate(template);
                          }
                        }}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors",
                          selectedIndex === idx
                            ? "bg-accent/10 text-accent"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
                        )}
                      >
                        <FileText size={16} className={cn("shrink-0", selectedIndex === idx ? "text-accent" : "text-muted-foreground/50")} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm truncate">{template.title}</div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground/50">
                            <span>{template.word_count} words</span>
                            {template.tags.length > 0 && (
                              <span>· {template.tags.slice(0, 3).join(", ")}</span>
                            )}
                          </div>
                        </div>
                        {/* Insert into current note (only when a note is active) */}
                        {activeNote && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInsertTemplate(template);
                            }}
                            className="px-2 py-1 rounded text-[10px] bg-accent/10 text-accent opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-accent/20"
                            title="Insert into current note"
                          >
                            Insert
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </>
          ) : (
            /* Daily Notes tab */
            <div className="p-3 space-y-2">
              <button
                onClick={handleDailyNote}
                onMouseEnter={() => setSelectedIndex(0)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors border",
                  selectedIndex === 0
                    ? "border-accent/30 bg-accent/10 text-accent"
                    : "border-app-border bg-app-bg/30 hover:bg-muted/30 text-muted-foreground",
                )}
              >
                <Calendar size={20} className={cn("shrink-0", selectedIndex === 0 ? "text-accent" : "text-muted-foreground/50")} />
                <div className="flex-1">
                  <div className="text-sm font-medium">Today's Daily Note</div>
                  <div className="text-[10px] text-muted-foreground/50 mt-0.5">
                    {dailyNotePath()} — {todayDate()}
                  </div>
                </div>
                <kbd className="text-[10px] font-mono text-muted-foreground/40 bg-muted/50 px-1.5 py-0.5 rounded">
                  ↵
                </kbd>
              </button>

              <button
                onClick={handleNewNote}
                onMouseEnter={() => setSelectedIndex(1)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors border",
                  selectedIndex === 1
                    ? "border-accent/30 bg-accent/10 text-accent"
                    : "border-app-border bg-app-bg/30 hover:bg-muted/30 text-muted-foreground",
                )}
              >
                <Plus size={20} className={cn("shrink-0", selectedIndex === 1 ? "text-accent" : "text-muted-foreground/50")} />
                <div className="flex-1">
                  <div className="text-sm font-medium">New Note</div>
                  <div className="text-[10px] text-muted-foreground/50 mt-0.5">
                    Create a blank note using the default template
                  </div>
                </div>
              </button>

              {/* Existing daily notes this week */}
              {notes.filter((n) => n.path.startsWith("daily/")).length > 0 && (
                <div className="pt-2 border-t border-app-border">
                  <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 px-1">
                    Recent daily notes
                  </div>
                  {notes
                    .filter((n) => n.path.startsWith("daily/"))
                    .slice(0, 5)
                    .map((note) => (
                      <button
                        key={note.path}
                        onClick={async () => {
                          await openNote(note.path);
                          setRoute("vault");
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-1.5 rounded-md text-left hover:bg-muted/30 transition-colors text-muted-foreground hover:text-foreground"
                      >
                        <FileDown size={12} className="shrink-0 text-muted-foreground/50" />
                        <span className="text-xs truncate flex-1">{note.title}</span>
                        {note.tags.length > 0 && (
                          <span className="text-[10px] text-muted-foreground/50">{note.tags[0]}</span>
                        )}
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center gap-3 px-4 py-2 border-t border-app-border bg-app-bg/50">
          <span className="text-[10px] text-muted-foreground/40">
            ↑↓ Navigate
          </span>
          <span className="text-[10px] text-muted-foreground/40">
            ↵ Select
          </span>
          <span className="text-[10px] text-muted-foreground/40">
            Tab Switch
          </span>
          <span className="text-[10px] text-muted-foreground/40">
            Esc Close
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
