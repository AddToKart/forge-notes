import { useMemo } from "react";
import { renderNoteToHtml, getNoteSummary } from "@/services/renderer";
import { extractHeadings, parseFrontmatter } from "@/services/parser";
import { cn } from "@/lib/utils";
import type { Note } from "@/types";
import { ListTree } from "lucide-react";
import { useState, useCallback } from "react";
import { useNotesStore } from "@/services/stores/notes-store";

interface NoteRendererProps {
  note: Note;
  className?: string;
}

export function NoteRenderer({ note, className }: NoteRendererProps) {
  const [showToc, setShowToc] = useState(false);
  const notes = useNotesStore((s) => s.notes);

  // Build a title -> metadata resolver for embedded notes
  const getNoteByTitle = useCallback(
    (title: string) => {
      // Match by title (path without .md, dashes/spaces)
      const match = notes.find(
        (n) =>
          n.title.toLowerCase() === title.toLowerCase() ||
          n.path.replace(/\.md$/, "").toLowerCase() === title.toLowerCase(),
      );
      return match
        ? { path: match.path, title: match.title, tags: match.tags }
        : null;
    },
    [notes],
  );

  const html = useMemo(() => renderNoteToHtml(note, { getNoteByTitle }), [note, getNoteByTitle]);
  const headings = useMemo(() => extractHeadings(note.content), [note.content]);
  const frontmatter = useMemo(() => parseFrontmatter(note.content), [note.content]);

  return (
    <div className={cn("relative h-full overflow-hidden flex", className)}>
      {/* Table of Contents sidebar */}
      {showToc && headings.length > 0 && (
        <div className="w-48 border-r border-app-border bg-app-panel/50 p-3 overflow-y-auto shrink-0 scrollbar-thin">
          <div className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-3">
            Contents
          </div>
          <nav className="space-y-1">
            {headings.map((h) => (
              <a
                key={h.id}
                href={`#${h.id}`}
                className="block text-xs text-muted-foreground hover:text-foreground transition-colors truncate"
                style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
              >
                {h.text}
              </a>
            ))}
          </nav>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-3xl mx-auto px-8 py-6">
          {/* Frontmatter type badge */}
          {frontmatter?.type && (
            <div className="flex items-center gap-2 mb-4">
              <span className="px-2 py-0.5 rounded-full bg-accent/10 text-accent text-[10px] font-medium uppercase tracking-wider">
                {frontmatter.type}
              </span>
              {frontmatter.status && (
                <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-medium">
                  {frontmatter.status}
                </span>
              )}
            </div>
          )}

          {/* Rendered content */}
          <div
            className="prose-forge"
            dangerouslySetInnerHTML={{ __html: html }}
          />

          {/* Tags footer */}
          {note.tags.length > 0 && (
            <div className="mt-8 pt-4 border-t border-app-border">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Tags:</span>
                {note.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-accent/10 text-accent text-[10px] font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Bottom spacing */}
          <div className="h-16" />
        </div>
      </div>

      {/* TOC toggle button */}
      {headings.length > 0 && (
        <button
          onClick={() => setShowToc(!showToc)}
          className={cn(
            "absolute top-2 right-2 p-1.5 rounded-md transition-colors",
            showToc ? "bg-accent/20 text-accent" : "text-muted-foreground hover:text-foreground hover:bg-muted",
          )}
          title="Table of contents"
        >
          <ListTree size={14} />
        </button>
      )}
    </div>
  );
}

/** Renders a plaintext summary (used in search results, note list previews) */
export function NoteSummary({ content, maxLength = 200 }: { content: string; maxLength?: number }) {
  return (
    <span className="text-xs text-muted-foreground/70 leading-relaxed line-clamp-2">
      {getNoteSummary(content, maxLength)}
    </span>
  );
}
