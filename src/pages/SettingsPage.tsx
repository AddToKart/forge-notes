import { useUIStore } from "@/services/stores/ui-store";
import {
  Sun,
  Moon,
  PanelLeft,
  Info,
  BookOpen,
  Wifi,
  FolderOpen,
} from "lucide-react";
import { isTauri } from "@/lib/tauri";
import { useNotesStore } from "@/services/stores/notes-store";

export function SettingsPage() {
  const { theme, toggleTheme, sidebarWidth, setSidebarWidth } = useUIStore();
  const { notes, loadNotes } = useNotesStore();

  const totalWords = notes.reduce((sum, n) => sum + n.word_count, 0);

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="max-w-2xl mx-auto p-6 space-y-8">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure Forge Notes to your preferences.
          </p>
        </div>

        {/* Appearance */}
        <section className="space-y-4">
          <h2 className="text-sm font-medium text-foreground flex items-center gap-2">
            <Sun size={16} className="text-muted-foreground" />
            Appearance
          </h2>

          <div className="space-y-3">
            {/* Theme toggle */}
            <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-app-border bg-app-panel">
              <div className="flex items-center gap-3">
                {theme === "dark" ? (
                  <Moon size={16} className="text-muted-foreground" />
                ) : (
                  <Sun size={16} className="text-muted-foreground" />
                )}
                <div>
                  <span className="text-sm text-foreground">Theme</span>
                  <p className="text-[10px] text-muted-foreground">
                    Currently: {theme === "dark" ? "Dark" : "Light"}
                  </p>
                </div>
              </div>
              <button
                onClick={toggleTheme}
                className="px-3 py-1 rounded-md bg-muted hover:bg-muted/80 text-xs font-medium text-foreground transition-colors"
              >
                {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
              </button>
            </div>

            {/* Sidebar width */}
            <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-app-border bg-app-panel">
              <div className="flex items-center gap-3">
                <PanelLeft size={16} className="text-muted-foreground" />
                <div>
                  <span className="text-sm text-foreground">Sidebar Width</span>
                  <p className="text-[10px] text-muted-foreground">
                    {sidebarWidth}px
                  </p>
                </div>
              </div>
              <input
                type="range"
                min={200}
                max={400}
                value={sidebarWidth}
                onChange={(e) => setSidebarWidth(Number(e.target.value))}
                className="w-24 h-1.5"
              />
            </div>
          </div>
        </section>

        {/* Storage */}
        <section className="space-y-4">
          <h2 className="text-sm font-medium text-foreground flex items-center gap-2">
            <FolderOpen size={16} className="text-muted-foreground" />
            Storage
          </h2>

          <div className="px-3 py-2 rounded-lg border border-app-border bg-app-panel">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Wifi size={16} className={isTauri() ? "text-status-online" : "text-status-idle"} />
                <div>
                  <span className="text-sm text-foreground">Mode</span>
                  <p className="text-[10px] text-muted-foreground">
                    {isTauri()
                      ? "Tauri (filesystem storage)"
                      : "Web (localStorage storage)"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg border border-app-border bg-app-panel">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <BookOpen size={16} className="text-muted-foreground" />
                <div>
                  <span className="text-sm text-foreground">Note Statistics</span>
                  <p className="text-[10px] text-muted-foreground">
                    {notes.length} notes · {totalWords.toLocaleString()} total words
                  </p>
                </div>
              </div>
              <button
                onClick={loadNotes}
                className="px-3 py-1 rounded-md bg-muted hover:bg-muted/80 text-xs font-medium text-foreground transition-colors"
              >
                Refresh
              </button>
            </div>
          </div>
        </section>

        {/* About */}
        <section className="space-y-4">
          <h2 className="text-sm font-medium text-foreground flex items-center gap-2">
            <Info size={16} className="text-muted-foreground" />
            About
          </h2>

          <div className="px-3 py-3 rounded-lg border border-app-border bg-app-panel space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Version</span>
              <span className="text-foreground font-mono">0.1.0</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Build</span>
              <span className="text-foreground font-mono">Development</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Ecosystem</span>
              <span className="text-foreground font-mono">Forge</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
