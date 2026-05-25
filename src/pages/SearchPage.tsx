import { useCallback } from "react";
import { useSearchStore } from "@/services/stores/search-store";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import { FileText, Search, X } from "lucide-react";

export function SearchPage() {
  const { results, searching, query, search, clearSearch } = useSearchStore();
  const { setRoute } = useUIStore();

  const handleResultClick = useCallback(
    (path: string) => {
      useNotesStore.getState().openNote(path);
      setRoute("vault");
    },
    [setRoute],
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Search header */}
      <div className="px-4 py-3 border-b border-app-border">
        <div className="flex items-center gap-3 max-w-xl">
          <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-md border border-app-border bg-muted/30">
            <Search size={14} className="text-muted-foreground shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="Search notes..."
              autoFocus
              className="flex-1 bg-transparent text-sm text-foreground placeholder-muted-foreground outline-none"
            />
            {query && (
              <button
                onClick={clearSearch}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-2xl mx-auto p-4">
          {searching && (
            <div className="flex items-center gap-3 py-8 justify-center text-muted-foreground">
              <div className="w-4 h-4 border-2 border-zinc-700 border-t-accent rounded-full animate-spin" />
              <span className="text-sm">Searching...</span>
            </div>
          )}

          {!searching && query && results.length === 0 && (
            <div className="flex flex-col items-center py-16 text-center">
              <Search size={40} className="text-muted-foreground/20 mb-4" />
              <p className="text-sm text-muted-foreground mb-1">
                No results for "{query}"
              </p>
              <p className="text-xs text-muted-foreground/60">
                Try a different search term
              </p>
            </div>
          )}

          {!query && (
            <div className="flex flex-col items-center py-16 text-center">
              <Search size={40} className="text-muted-foreground/20 mb-4" />
              <p className="text-sm text-muted-foreground">
                Search across all your notes
              </p>
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground mb-3">
                {results.length} result{results.length !== 1 ? "s" : ""} for "{query}"
              </p>
              {results.map((result) => (
                <button
                  key={result.notePath}
                  onClick={() => handleResultClick(result.notePath)}
                  className="w-full flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/50 transition-colors text-left group"
                >
                  <FileText
                    size={16}
                    className="text-muted-foreground group-hover:text-accent transition-colors shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-sm text-foreground font-medium truncate block">
                      {result.title}
                    </span>
                    <span className="text-[11px] text-muted-foreground/60 block mt-0.5">
                      {result.snippet}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
