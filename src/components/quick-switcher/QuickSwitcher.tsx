import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import { FileText, Search, Hash } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuickSwitcherProps {
  open: boolean;
  onClose: () => void;
}

/** Fuzzy-match a query against a target string, returns a score (lower = better) */
function fuzzyScore(query: string, target: string): number {
  const lowerQuery = query.toLowerCase();
  const lowerTarget = target.toLowerCase();
  let qi = 0;
  let score = 0;
  let prevMatch = -2;
  for (let ti = 0; ti < lowerTarget.length && qi < lowerQuery.length; ti++) {
    if (lowerTarget[ti] === lowerQuery[qi]) {
      // Bonus for consecutive matches
      if (ti === prevMatch + 1) score -= 3;
      // Bonus for match at word start
      if (ti === 0 || lowerTarget[ti - 1] === " " || lowerTarget[ti - 1] === "-") score -= 2;
      qi++;
      prevMatch = ti;
    }
  }
  // Incomplete match gets worst score
  if (qi < lowerQuery.length) return 999;
  return score + target.length; // shorter targets favored
}

export function QuickSwitcher({ open, onClose }: QuickSwitcherProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const notes = useNotesStore((s) => s.notes);
  const openNote = useNotesStore((s) => s.openNote);
  const setRoute = useUIStore((s) => s.setRoute);

  // Reset state when opened
  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Filter notes by fuzzy search
  const results = useMemo(() => {
    if (!query.trim()) {
      // Show recent notes when no query
      return notes.slice(0, 10).map((n) => ({ note: n, score: 0 }));
    }
    return notes
      .map((n) => ({ note: n, score: fuzzyScore(query, n.title) }))
      .filter((r) => r.score < 999)
      .sort((a, b) => a.score - b.score)
      .slice(0, 15);
  }, [query, notes]);

  const handleSelect = useCallback(
    (index: number) => {
      const result = results[index];
      if (!result) return;
      openNote(result.note.path);
      setRoute("vault");
      onClose();
    },
    [results, openNote, setRoute, onClose],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((i) => Math.max(i - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          handleSelect(selectedIndex);
          break;
        case "Escape":
          e.preventDefault();
          onClose();
          break;
      }
    },
    [results.length, selectedIndex, handleSelect, onClose],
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
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-app-border">
          <Search size={16} className="text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search notes..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none"
          />
          <kbd className="text-[10px] font-mono text-muted-foreground/40 bg-muted/50 px-1.5 py-0.5 rounded">
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-80 overflow-y-auto scrollbar-thin py-1">
          {results.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              {query ? "No notes found" : "No notes yet"}
            </div>
          ) : (
            results.map((result, i) => (
              <button
                key={result.note.path}
                onClick={() => handleSelect(i)}
                onMouseEnter={() => setSelectedIndex(i)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-2 text-left transition-colors",
                  i === selectedIndex
                    ? "bg-accent/10 text-accent"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30",
                )}
              >
                <FileText
                  size={14}
                  className={cn(
                    "shrink-0",
                    i === selectedIndex ? "text-accent" : "text-muted-foreground/50",
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm truncate">{result.note.title}</div>
                  {result.note.tags.length > 0 && (
                    <div className="flex items-center gap-1 mt-0.5">
                      <Hash size={10} className="text-muted-foreground/40" />
                      <span className="text-[10px] text-muted-foreground/50 truncate">
                        {result.note.tags.join(", ")}
                      </span>
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-muted-foreground/40 font-mono shrink-0">
                  {result.note.word_count}w
                </span>
              </button>
            ))
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center gap-3 px-4 py-2 border-t border-app-border bg-app-bg/50">
          <span className="text-[10px] text-muted-foreground/40">
            ↑↓ Navigate
          </span>
          <span className="text-[10px] text-muted-foreground/40">
            ↵ Open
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
