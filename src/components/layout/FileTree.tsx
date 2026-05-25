import { useMemo, useState, useCallback, useEffect, useRef } from "react";
import type { NoteMeta } from "@/types";
import { cn } from "@/lib/utils";
import {
  FileText,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  FilePlus,
  Trash2,
  PencilLine,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────

interface TreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children: TreeNode[];
  note?: NoteMeta;
  depth: number;
}

// ─── Tree Builder ────────────────────────────────────────────────────

function buildTree(notes: NoteMeta[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const note of notes) {
    const parts = note.path.replace(/\\/g, "/").split("/");
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      const name = parts[i];

      if (isLast) {
        // File
        current.push({
          name,
          path: note.path,
          type: "file",
          children: [],
          note,
          depth: i,
        });
      } else {
        // Directory — find or create
        let dir = current.find(
          (n) => n.type === "directory" && n.name === name,
        );
        if (!dir) {
          dir = {
            name,
            path: parts.slice(0, i + 1).join("/"),
            type: "directory",
            children: [],
            depth: i,
          };
          current.push(dir);
        }
        current = dir.children;
      }
    }
  }

  // Sort: directories first, then files, both alphabetical
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === "directory" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children.length > 0) sortNodes(node.children);
    }
  };
  sortNodes(root);

  return root;
}

// ─── Tree Node Component ────────────────────────────────────────────

interface FileTreeNodeProps {
  node: TreeNode;
  activePath: string | null;
  expandedPaths: Set<string>;
  onToggle: (path: string) => void;
  onSelect: (note: NoteMeta) => void;
  onDelete: (e: React.MouseEvent, path: string) => void;
  onStartRename: (path: string) => void;
  renamingPath: string | null;
  renameValue: string;
  onRenameChange: (value: string) => void;
  onFinishRename: (oldPath: string) => void;
  onRenameKeyDown: (e: React.KeyboardEvent, oldPath: string) => void;
}

function FileTreeNode({
  node,
  activePath,
  expandedPaths,
  onToggle,
  onSelect,
  onDelete,
  onStartRename,
  renamingPath,
  renameValue,
  onRenameChange,
  onFinishRename,
  onRenameKeyDown,
}: FileTreeNodeProps) {
  const isExpanded = expandedPaths.has(node.path);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingPath === node.path && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [renamingPath, node.path]);

  if (node.type === "directory") {
    return (
      <div>
        <button
          onClick={() => onToggle(node.path)}
          className={cn(
            "w-full flex items-center gap-1.5 px-2 py-1 text-xs transition-colors",
            "text-muted-foreground hover:text-foreground hover:bg-muted/30",
          )}
          style={{ paddingLeft: `${12 + node.depth * 14}px` }}
        >
          {isExpanded ? (
            <ChevronDown size={12} className="shrink-0" />
          ) : (
            <ChevronRight size={12} className="shrink-0" />
          )}
          {isExpanded ? (
            <FolderOpen size={14} className="shrink-0 text-accent/70" />
          ) : (
            <Folder size={14} className="shrink-0 text-accent/50" />
          )}
          <span className="truncate font-medium">{node.name}</span>
          <span className="text-[9px] text-muted-foreground/40 ml-auto">
            {node.children.length}
          </span>
        </button>

        {isExpanded && (
          <div>
            {node.children.map((child) => (
              <FileTreeNode
                key={child.path}
                node={child}
                activePath={activePath}
                expandedPaths={expandedPaths}
                onToggle={onToggle}
                onSelect={onSelect}
                onDelete={onDelete}
                onStartRename={onStartRename}
                renamingPath={renamingPath}
                renameValue={renameValue}
                onRenameChange={onRenameChange}
                onFinishRename={onFinishRename}
                onRenameKeyDown={onRenameKeyDown}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // File node
  return (
    <div
      onClick={() => {
        if (renamingPath !== node.path && node.note) onSelect(node.note);
      }}
      onDoubleClick={() => {
        if (node.note) onStartRename(node.path);
      }}
      className={cn(
        "group flex items-center gap-1.5 px-2 py-1 cursor-pointer text-xs transition-colors",
        activePath === node.path
          ? "bg-accent/10 text-accent border-l-2 border-l-accent"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/30 border-l-2 border-l-transparent",
      )}
      style={{ paddingLeft: `${12 + node.depth * 14}px` }}
    >
      <FileText
        size={12}
        className={cn(
          "shrink-0",
          activePath === node.path ? "text-accent" : "text-muted-foreground/50",
        )}
      />
      {renamingPath === node.path ? (
        <input
          ref={inputRef}
          value={renameValue}
          onChange={(e) => onRenameChange(e.target.value)}
          onBlur={() => onFinishRename(node.path)}
          onKeyDown={(e) => onRenameKeyDown(e, node.path)}
          className="flex-1 bg-muted border border-accent/40 rounded px-1 py-0.5 text-xs text-foreground outline-none min-w-0"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <span className="truncate flex-1">{node.name}</span>
      )}
      {node.note && !(renamingPath === node.path) && (
        <span className="text-[9px] text-muted-foreground/40 mr-1">
          {node.note.word_count}w
        </span>
      )}
      <div className="flex items-center gap-0.5 shrink-0">
        {node.note && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              node.note && onStartRename(node.path);
            }}
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-foreground hover:text-accent transition-all"
            title="Rename"
          >
            <PencilLine size={10} />
          </button>
        )}
        {node.note && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              node.note && onDelete(e, node.path);
            }}
            className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-muted-foreground hover:text-destructive transition-all shrink-0"
            title="Delete"
          >
            <Trash2 size={10} />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────

interface FileTreeProps {
  notes: NoteMeta[];
  activePath: string | null;
  onSelect: (note: NoteMeta) => void;
  onDelete: (e: React.MouseEvent, path: string) => void;
  onCreateNote: () => void;
  renamingPath: string | null;
  renameValue: string;
  onRenameChange: (value: string) => void;
  onStartRename: (path: string) => void;
  onFinishRename: (oldPath: string) => void;
  onRenameKeyDown: (e: React.KeyboardEvent, oldPath: string) => void;
}

export function FileTree({
  notes,
  activePath,
  onSelect,
  onDelete,
  onCreateNote,
  renamingPath,
  renameValue,
  onRenameChange,
  onStartRename,
  onFinishRename,
  onRenameKeyDown,
}: FileTreeProps) {
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => {
    // Auto-expand root directories by default
    const initial = new Set<string>();
    for (const note of notes) {
      const parts = note.path.replace(/\\/g, "/").split("/");
      if (parts.length > 1) {
        initial.add(parts[0]);
      }
    }
    return initial;
  });

  const tree = useMemo(() => buildTree(notes), [notes]);

  const handleToggle = useCallback((path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  // Also auto-expand the directory of the active note
  const activeDir = useMemo(() => {
    if (!activePath) return null;
    const parts = activePath.replace(/\\/g, "/").split("/");
    return parts.length > 1 ? parts.slice(0, -1).join("/") : null;
  }, [activePath]);

  // Auto-expand active note's directory
  useEffect(() => {
    if (activeDir) {
      setExpandedPaths((prev) => {
        if (prev.has(activeDir)) return prev;
        const next = new Set(prev);
        next.add(activeDir);
        return next;
      });
    }
  }, [activeDir]);

  if (notes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4 text-center">
        <FolderOpen size={28} className="text-muted-foreground/30 mb-2" />
        <p className="text-xs text-muted-foreground mb-3">No notes yet</p>
        <button
          onClick={onCreateNote}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-accent text-accent-foreground text-[10px] font-medium hover:bg-accent/90 transition-colors"
        >
          <FilePlus size={12} />
          New Note
        </button>
      </div>
    );
  }

  return (
    <div className="py-1">
      {tree.map((node) => (
        <FileTreeNode
          key={node.path}
          node={node}
          activePath={activePath}
          expandedPaths={expandedPaths}
          onToggle={handleToggle}
          onSelect={onSelect}
          onDelete={onDelete}
          onStartRename={onStartRename}
          renamingPath={renamingPath}
          renameValue={renameValue}
          onRenameChange={onRenameChange}
          onFinishRename={onFinishRename}
          onRenameKeyDown={onRenameKeyDown}
        />
      ))}
    </div>
  );
}
