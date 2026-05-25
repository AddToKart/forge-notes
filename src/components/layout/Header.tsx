import { Search, Sun, Moon, PanelLeft, Plus, Calendar } from "lucide-react";
import { useUIStore } from "@/services/stores/ui-store";
import { useNotesStore } from "@/services/stores/notes-store";
import { useSearchStore } from "@/services/stores/search-store";
import { WindowControls } from "@/components/layout/WindowControls";
import { cn } from "@/lib/utils";
import { useState, useCallback } from "react";
import { dailyNotePath, todayDate, DEFAULT_DAILY_TEMPLATE, buildTemplateVars, substituteTemplate } from "@/services/templates";

export function Header() {
  const {
    sidebarOpen,
    toggleSidebar,
    theme,
    toggleTheme,
    globalSearchQuery,
    setGlobalSearchQuery,
    route,
    setRoute,
  } = useUIStore();
  const searchStore = useSearchStore();
  const { notes, loadNotes } = useNotesStore();
  const [searchFocused, setSearchFocused] = useState(false);

  const handleSearch = useCallback(
    (value: string) => {
      setGlobalSearchQuery(value);
      searchStore.search(value);
      if (value.trim()) {
        setRoute("search");
      }
    },
    [setGlobalSearchQuery, searchStore, setRoute],
  );

  const handleNewNote = useCallback(async () => {
    const title = `note-${Date.now()}.md`;
    await useNotesStore.getState().createNote(title, `# New Note\n\n`);
    await loadNotes();
    useNotesStore.getState().openNote(title);
  }, [loadNotes]);

  const handleDailyNote = useCallback(async () => {
    const path = dailyNotePath();
    const existing = notes.find((n) => n.path === path);

    if (existing) {
      await useNotesStore.getState().openNote(path);
    } else {
      const vars = buildTemplateVars(todayDate());
      const content = substituteTemplate(DEFAULT_DAILY_TEMPLATE, vars);
      await useNotesStore.getState().createNote(path, content);
      await loadNotes();
      useNotesStore.getState().openNote(path);
    }
    useUIStore.getState().setRoute("vault");
  }, [notes, loadNotes]);

  return (
    <header className="h-12 border-b border-app-border bg-app-panel flex items-center shrink-0 select-none">
      {/* Left section — sidebar toggle (no drag) + breadcrumb (draggable) */}
      <div className="flex items-center gap-2 pl-3 h-full">
        <button
          onClick={toggleSidebar}
          className={cn(
            "p-1.5 rounded-md hover:bg-muted transition-colors shrink-0",
            !sidebarOpen && "text-muted-foreground",
          )}
          title="Toggle sidebar"
        >
          <PanelLeft size={18} />
        </button>
        <div className="flex items-center gap-2 h-full select-none" data-tauri-drag-region>
          <span className="text-muted-foreground font-mono text-xs">
            forge-notes
          </span>
          {route !== "vault" && (
            <>
              <span className="text-muted-foreground">/</span>
              <span className="text-foreground font-medium capitalize">
                {route}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Drag spacer — fills remaining space so user can drag anywhere in the middle */}
      <div className="flex-1 min-w-0 h-full" data-tauri-drag-region />

      {/* Center: Search — not in drag region */}
      <div className="max-w-md mx-4" data-tauri-no-drag>
        <div
          className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-md border transition-colors",
            searchFocused
              ? "border-accent bg-muted/50"
              : "border-transparent bg-muted/30 hover:bg-muted/50",
          )}
        >
          <Search size={14} className="text-muted-foreground shrink-0" />
          <input
            type="text"
            placeholder="Search notes... (Ctrl+K)"
            value={globalSearchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                (e.target as HTMLInputElement).blur();
                setGlobalSearchQuery("");
                searchStore.clearSearch();
              }
            }}
            className="flex-1 bg-transparent text-sm text-foreground placeholder-muted-foreground outline-none"
          />
          {globalSearchQuery && (
            <button
              onClick={() => {
                setGlobalSearchQuery("");
                searchStore.clearSearch();
              }}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Right section — action buttons + window controls, NOT in drag region */}
      <div className="flex items-center gap-1 pr-0 h-full">
        <button
          onClick={handleDailyNote}
          className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Today's daily note (Ctrl+Shift+D)"
        >
          <Calendar size={16} />
        </button>
        <button
          onClick={handleNewNote}
          className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="New note (Ctrl+N)"
        >
          <Plus size={18} />
        </button>
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          title="Toggle theme"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Note count badge */}
        <span className="ml-1 text-xs text-muted-foreground font-mono select-none">
          {notes.length} notes
        </span>

        {/* Window controls — completely outside drag region */}
        <WindowControls />
      </div>
    </header>
  );
}
