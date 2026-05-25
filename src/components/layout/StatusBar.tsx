import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import {
  BookOpen,
  GitBranch,
  Wifi,
  WifiOff,
  Clock,
} from "lucide-react";
import { isTauri } from "@/lib/tauri";

export function StatusBar() {
  const { notes, activeNote } = useNotesStore();
  const { viewMode, setViewMode, route } = useUIStore();

  const totalWords = notes.reduce((sum, n) => sum + n.word_count, 0);

  return (
    <footer className="h-7 border-t border-app-border bg-app-panel flex items-center justify-between px-3 text-[10px] text-muted-foreground font-mono shrink-0 select-none">
      {/* Left section */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <BookOpen size={10} />
          <span>{notes.length} notes</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>{totalWords.toLocaleString()} words</span>
        </div>
        {activeNote && route === "vault" && (
          <div className="flex items-center gap-1.5">
            <Clock size={10} />
            <span>{activeNote.word_count} words</span>
          </div>
        )}
      </div>

      {/* Center: View mode toggles (only visible on vault/editor route) */}
      {route === "vault" && activeNote && (
        <div className="flex items-center gap-1">
          {(["edit", "split", "preview"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider transition-colors ${
                viewMode === mode
                  ? "bg-accent/20 text-accent"
                  : "text-muted-foreground/60 hover:text-muted-foreground"
              }`}
            >
              {mode === "edit" ? "Edit" : mode === "preview" ? "View" : "Split"}
            </button>
          ))}
        </div>
      )}

      {/* Right section */}
      <div className="flex items-center gap-4">
        {isTauri() ? (
          <div className="flex items-center gap-1.5">
            <Wifi size={10} className="text-status-online" />
            <span>Tauri</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <WifiOff size={10} className="text-status-idle" />
            <span>Web</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <GitBranch size={10} />
          <span>v0.1.0</span>
        </div>
      </div>
    </footer>
  );
}
