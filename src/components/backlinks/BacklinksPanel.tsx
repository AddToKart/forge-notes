import { useMemo, useCallback } from "react";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import { ArrowLeftFromLine, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import { extractWikiLinks } from "@/services/parser";

interface BacklinksPanelProps {
  /** The path of the currently active note */
  notePath: string;
  /** Title of the active note (used for matching wiki-links) */
  noteTitle: string;
  className?: string;
}

/**
 * Shows which notes link to the current note via [[wiki-links]].
 * Uses the store's content cache for real [[wiki-link]] detection.
 */
export function BacklinksPanel({
  notePath,
  noteTitle,
  className,
}: BacklinksPanelProps) {
  const notes = useNotesStore((s) => s.notes);
  const contentCache = useNotesStore((s) => s.contentCache);
  const getNoteContent = useNotesStore((s) => s.getNoteContent);
  const openNoteAndRoute = useNotesStore((s) => s.openNote);
  const setRoute = useUIStore((s) => s.setRoute);
  const setGraphFocusId = useUIStore((s) => s.setGraphFocusId);

  const handleOpenBacklink = useCallback(
    (path: string) => {
      openNoteAndRoute(path);
      setRoute("vault");
      setGraphFocusId(path);
    },
    [openNoteAndRoute, setRoute, setGraphFocusId],
  );

  // Find all notes that link to this note via [[wiki-links]]
  const backlinks = useMemo(() => {
    const results: Array<{
      path: string;
      title: string;
      context: string;
      tags: string[];
    }> = [];

    for (const note of notes) {
      if (note.path === notePath) continue;

      // Use content cache if available, otherwise fall back to heuristic
      const content = contentCache[note.path];
      if (content) {
        // Real [[wiki-link]] detection
        const links = extractWikiLinks(content);
        const matchingLink = links.find(
          (link) => link.toLowerCase() === noteTitle.toLowerCase(),
        );
        if (matchingLink) {
          results.push({
            path: note.path,
            title: note.title,
            context: `Links via [[${matchingLink}]]`,
            tags: note.tags,
          });
          continue;
        }
        // Also check for partial matches (display text like [[Note|display]])
        const displayLink = links.find((link) =>
          link.toLowerCase().startsWith(noteTitle.toLowerCase() + "|"),
        );
        if (displayLink) {
          results.push({
            path: note.path,
            title: note.title,
            context: `Links via [[${displayLink}]]`,
            tags: note.tags,
          });
          continue;
        }
      }

      // Fallback: heuristic matching when content not cached
      const linkNote = notes.find((n) => n.path === notePath);
      if (!linkNote) continue;

      const sharedTags = note.tags.filter((t) => linkNote.tags.includes(t));
      const titleWords = new Set(noteTitle.toLowerCase().split(/\s+/));
      const linkedWords = note.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2 && titleWords.has(w));

      if (sharedTags.length > 0 || linkedWords.length > 0) {
        results.push({
          path: note.path,
          title: note.title,
          context: sharedTags.length > 0
            ? `Shared tags: ${sharedTags.join(", ")}`
            : `Related: "${note.title}" mentions similar topics`,
          tags: note.tags,
        });
      }
    }

    // Trigger async content loading for remaining notes (non-blocking)
    if (results.length === 0 && notes.length > 1) {
      const needsLoad = notes.filter(
        (n) => n.path !== notePath && !(n.path in contentCache),
      );
      if (needsLoad.length > 0) {
        Promise.all(needsLoad.map((n) => getNoteContent(n.path))).then(() => {
          // Force re-render by touching a store subscription
          useNotesStore.setState({});
        });
      }
    }

    return results;
  }, [notes, notePath, noteTitle, contentCache, getNoteContent]);

  if (backlinks.length === 0) return null;

  return (
    <div className={cn("border-t border-app-border", className)}>
      <div className="flex items-center gap-1.5 px-3 py-1.5">
        <ArrowLeftFromLine size={11} className="text-muted-foreground/50" />
        <span className="text-[10px] text-muted-foreground/50 uppercase tracking-wider font-medium">
          Backlinks
        </span>
        <span className="text-[10px] text-muted-foreground/30 font-mono">
          {backlinks.length}
        </span>
      </div>
      <div className="px-2 pb-2 space-y-0.5">
        {backlinks.map((bl) => (
          <button
            key={bl.path}
            onClick={() => handleOpenBacklink(bl.path)}
            className="w-full flex flex-col gap-0.5 px-2 py-1.5 rounded-md text-left hover:bg-muted/40 transition-colors group"
          >
            <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors truncate">
              {bl.title}
            </span>
            <span className="text-[10px] text-muted-foreground/50 leading-tight line-clamp-1">
              {bl.context}
            </span>
            {bl.tags.length > 0 && (
              <div className="flex items-center gap-1 mt-0.5">
                <Hash size={9} className="text-muted-foreground/30" />
                {bl.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="text-[9px] text-accent/60 truncate"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

