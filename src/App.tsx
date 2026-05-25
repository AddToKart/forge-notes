import { useEffect, useCallback, useState } from "react";
import { useUIStore } from "@/services/stores/ui-store";
import { useNotesStore } from "@/services/stores/notes-store";
import { QuickSwitcher } from "@/components/quick-switcher/QuickSwitcher";
import { TemplateDialog } from "@/components/templates/TemplateDialog";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatusBar } from "@/components/layout/StatusBar";
import { VaultPage } from "@/pages/VaultPage";
import { GraphPage } from "@/pages/GraphPage";
import { SearchPage } from "@/pages/SearchPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ForgeWidgetHandler } from "@/components/forge/ForgeWidgetHandler";

function App() {
  const { route } = useUIStore();
  const { loadNotes } = useNotesStore();
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateDialogTab, setTemplateDialogTab] = useState<"templates" | "daily">("templates");

  // Load notes on mount
  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Global keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ctrl+N or Cmd+N: new note
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault();
        const title = `note-${Date.now()}.md`;
        useNotesStore.getState().createNote(title, `# New Note\n\n`);
        setTimeout(() => {
          useNotesStore.getState().loadNotes();
          useNotesStore.getState().openNote(title);
          useUIStore.getState().setRoute("vault");
        }, 100);
      }

      // Ctrl+O or Cmd+O: quick switcher
      if ((e.ctrlKey || e.metaKey) && e.key === "o") {
        e.preventDefault();
        setQuickSwitcherOpen((open) => !open);
      }

      // Ctrl+K or Cmd+K: focus search (handled in header, but provide fallback)
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[placeholder*="Search"]',
        );
        searchInput?.focus();
      }

      // Ctrl+P or Cmd+P: quick switcher (alternative keybind)
      if ((e.ctrlKey || e.metaKey) && e.key === "p") {
        e.preventDefault();
        setQuickSwitcherOpen((open) => !open);
      }

      // Ctrl+B or Cmd+B: toggle sidebar
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        e.preventDefault();
        useUIStore.getState().toggleSidebar();
      }

      // Ctrl+Shift+T or Cmd+Shift+T: template dialog
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "t") {
        e.preventDefault();
        setTemplateDialogTab("templates");
        setTemplateDialogOpen((open) => !open);
      }

      // Ctrl+Shift+D or Cmd+Shift+D: daily note
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "d") {
        e.preventDefault();
        setQuickSwitcherOpen(false);
        setTemplateDialogTab("daily");
        setTemplateDialogOpen(true);
      }
    },
    [],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Render the active page
  const renderPage = () => {
    switch (route) {
      case "graph":
        return <GraphPage />;
      case "search":
        return <SearchPage />;
      case "settings":
        return <SettingsPage />;
      case "vault":
      default:
        return <VaultPage />;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-app-bg">
      {/* Header — global search, actions, theme toggle */}
      <Header />

      {/* Main content area with sidebar */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 flex overflow-hidden">
          {renderPage()}
        </main>
      </div>

      {/* Status bar — info, view mode toggles, connection status */}
      <StatusBar />

      {/* Global forge widget handler — intercepts clicks on forge refs */}
      <ForgeWidgetHandler />

      {/* Quick switcher — Cmd+O / Ctrl+O / Ctrl+P */}
      <QuickSwitcher
        open={quickSwitcherOpen}
        onClose={() => setQuickSwitcherOpen(false)}
      />

      {/* Template dialog — Ctrl+Shift+T / Cmd+Shift+T / Ctrl+Shift+D */}
      <TemplateDialog
        open={templateDialogOpen}
        onClose={() => setTemplateDialogOpen(false)}
        initialTab={templateDialogTab}
      />
    </div>
  );
}

export default App;
