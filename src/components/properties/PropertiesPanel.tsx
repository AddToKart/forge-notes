import { useState, useCallback, useMemo } from "react";
import { useNotesStore } from "@/services/stores/notes-store";
import { parseFrontmatter, updateFrontmatter } from "@/services/parser";
import { cn } from "@/lib/utils";
import { ChevronDown, Settings2, X } from "lucide-react";
import type { NoteType } from "@/types";

const NOTE_TYPES: NoteType[] = ["doc", "daily", "template", "adr", "meeting", "runbook", "snippet"];

interface PropertiesPanelProps {
  content: string;
  notePath: string;
  className?: string;
}

export function PropertiesPanel({ content, notePath, className }: PropertiesPanelProps) {
  const { saveNote, loadNotes } = useNotesStore();
  const [collapsed, setCollapsed] = useState(true);
  const [saving, setSaving] = useState(false);

  const frontmatter = useMemo(() => parseFrontmatter(content), [content]);

  const title = frontmatter?.title ?? "";
  const type = frontmatter?.type ?? "doc";
  const tags = frontmatter?.tags ?? [];
  const status = frontmatter?.status ?? "";

  /** Save updated frontmatter fields to the note */
  const saveFields = useCallback(
    async (fields: Record<string, unknown>) => {
      setSaving(true);
      const newContent = updateFrontmatter(content, fields);
      await saveNote(notePath, newContent);
      await loadNotes();
      setSaving(false);
    },
    [content, notePath, saveNote, loadNotes],
  );

  /** Handle tag input — tags can be comma or space separated on blur */
  const handleTagsChange = useCallback(
    (value: string) => {
      const parsed = value
        .split(/[,\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      saveFields({ tags: parsed });
    },
    [saveFields],
  );

  // Don't render anything if the note has no frontmatter and we're collapsed
  if (!frontmatter && collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className={cn(
          "flex items-center gap-2 px-4 py-1.5 text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors border-b border-app-border",
          className,
        )}
      >
        <Settings2 size={12} />
        Add properties…
      </button>
    );
  }

  return (
    <div className={cn("border-b border-app-border", className)}>
      {/* Toggle bar */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center gap-2 px-4 py-1.5 text-[10px] text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted/20 transition-colors"
      >
        <ChevronDown
          size={12}
          className={cn(
            "transition-transform",
            collapsed ? "-rotate-90" : "",
          )}
        />
        Properties
        {saving && (
          <span className="text-status-idle ml-auto text-[9px]">Saving…</span>
        )}
      </button>

      {!collapsed && (
        <div className="px-4 py-3 space-y-2.5 bg-app-bg/30">
          <div className="grid grid-cols-[80px_1fr] gap-x-3 gap-y-2 text-xs">
            {/* Type */}
            <label className="text-muted-foreground self-center text-[10px] uppercase tracking-wider font-medium">
              Type
            </label>
            <select
              value={type}
              onChange={(e) => saveFields({ type: e.target.value as NoteType })}
              className="bg-muted/40 border border-app-border rounded px-2 py-1 text-foreground text-xs outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-colors"
            >
              {NOTE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Title */}
            <label className="text-muted-foreground self-center text-[10px] uppercase tracking-wider font-medium">
              Title
            </label>
            <input
              type="text"
              defaultValue={title}
              placeholder="Note title"
              onBlur={(e) => {
                const val = e.target.value.trim();
                if (val && val !== title) {
                  saveFields({ title: val });
                }
              }}
              className="bg-muted/40 border border-app-border rounded px-2 py-1 text-foreground text-xs outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-colors placeholder:text-muted-foreground/40"
            />

            {/* Status */}
            <label className="text-muted-foreground self-center text-[10px] uppercase tracking-wider font-medium">
              Status
            </label>
            <input
              type="text"
              defaultValue={status}
              placeholder="draft, review, published…"
              onBlur={(e) => {
                const val = e.target.value.trim();
                if (val !== status) {
                  saveFields({ status: val || undefined });
                }
              }}
              className="bg-muted/40 border border-app-border rounded px-2 py-1 text-foreground text-xs outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-colors placeholder:text-muted-foreground/40"
            />

            {/* Date */}
            <label className="text-muted-foreground self-center text-[10px] uppercase tracking-wider font-medium">
              Date
            </label>
            <input
              type="date"
              defaultValue={frontmatter?.date ?? ""}
              onChange={(e) => {
                saveFields({ date: e.target.value || undefined });
              }}
              className="bg-muted/40 border border-app-border rounded px-2 py-1 text-foreground text-xs outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-colors"
            />

            {/* Tags */}
            <div className="flex items-start gap-2">
              <label className="text-muted-foreground self-center text-[10px] uppercase tracking-wider font-medium">
                Tags
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5 items-center min-h-[28px]">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[10px] font-medium group"
                >
                  {tag}
                  <button
                    onClick={() => {
                      const updated = tags.filter((t) => t !== tag);
                      saveFields({ tags: updated });
                    }}
                    className="opacity-0 group-hover:opacity-100 hover:text-accent-foreground transition-opacity"
                  >
                    <X size={10} />
                  </button>
                </span>
              ))}
              <input
                type="text"
                placeholder={tags.length === 0 ? "Add tags…" : ""}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    const input = e.target as HTMLInputElement;
                    const val = input.value.trim();
                    if (val && !tags.includes(val)) {
                      handleTagsChange([...tags, val].join(" "));
                    }
                    input.value = "";
                  }
                }}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val) {
                    const all = [...tags, ...val.split(/[,\s]+/).filter(Boolean)];
                    // Deduplicate
                    const unique = [...new Set(all)];
                    handleTagsChange(unique.join(" "));
                  }
                  e.target.value = "";
                }}
                className="flex-1 min-w-[80px] bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/40"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
