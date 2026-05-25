import { useMemo, useState, useCallback } from "react";
import { useNotesStore } from "@/services/stores/notes-store";
import { useUIStore } from "@/services/stores/ui-store";
import { ForgeGraph } from "@/components/graph/ForgeGraph";
import type { GraphNode } from "@/types";
import { GitBranch, FileText, Tag } from "lucide-react";
import { extractWikiLinks } from "@/services/parser";

export function GraphPage() {
  const { notes, contentCache, getAllWikiLinks } = useNotesStore();
  const { graphFocusId, setGraphFocusId, setRoute } = useUIStore();
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // Build the graph data from notes, using wiki-links when available
  const graphNodes = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeSet = new Set<string>();

    for (const note of notes) {
      nodeMap.set(note.path, {
        id: note.path,
        label: note.title,
        type: note.type ?? "doc",
        tags: note.tags,
        connections: 0,
      });
    }

    // Build edges from wiki-links (if content is cached)
    const usedInEdges = new Set<string>();
    const titleToPath = new Map<string, string>();
    for (const note of notes) {
      titleToPath.set(note.title.toLowerCase(), note.path);
      // Also map by path-stem for alternative matching
      const stem = note.path.replace(/\.md$/, "").replace(/^.*[/\\]/, "").toLowerCase();
      titleToPath.set(stem, note.path);
    }

    // Real wiki-link edges from content cache
    let hasWikiLinks = false;
    for (const note of notes) {
      const content = contentCache[note.path];
      if (!content) continue;
      const links = extractWikiLinks(content);
      for (const link of links) {
        // Split off display text: [[Title|display]]
        const targetTitle = link.split("|")[0].trim();
        const targetPath = titleToPath.get(targetTitle.toLowerCase());
        if (targetPath && targetPath !== note.path) {
          const [min, max] = [note.path, targetPath].sort();
          edgeSet.add(`${min}::${max}`);
          usedInEdges.add(note.path);
          usedInEdges.add(targetPath);
          hasWikiLinks = true;
        }
      }
    }

    // Only use heuristic edges when no wiki-links are yet cached
    if (!hasWikiLinks) {
      for (let i = 0; i < notes.length; i++) {
        for (let j = i + 1; j < notes.length; j++) {
          const a = notes[i];
          const b = notes[j];
          const sharedTags = a.tags.filter((t) => b.tags.includes(t));
          if (sharedTags.length > 0) {
            edgeSet.add(`${a.path}::${b.path}`);
            continue;
          }
          const aWords = new Set(
            a.title.toLowerCase().split(/\s+/).filter((w) => w.length > 2),
          );
          const bWords = b.title
            .toLowerCase()
            .split(/\s+/)
            .filter((w) => w.length > 2 && aWords.has(w));
          if (bWords.length > 0) {
            edgeSet.add(`${a.path}::${b.path}`);
          }
        }
      }
    }

    for (const key of edgeSet) {
      const [src, tgt] = key.split("::");
      const s = nodeMap.get(src);
      const t = nodeMap.get(tgt);
      if (s) s.connections++;
      if (t) t.connections++;
    }

    // Trigger async wiki-link loading if cache is empty
    if (!hasWikiLinks && notes.length > 0 && Object.keys(contentCache).length === 0) {
      getAllWikiLinks();
    }

    return Array.from(nodeMap.values());
  }, [notes, contentCache]);

  const selectedNodeData = useMemo(
    () => graphNodes.find((n) => n.id === selectedNode) ?? null,
    [graphNodes, selectedNode],
  );

  const handleNodeSelect = useCallback((nodeId: string | null) => {
    setSelectedNode(nodeId);
  }, []);

  const handleOpenNote = useCallback(
    (nodeId: string) => {
      useNotesStore.getState().openNote(nodeId);
      setRoute("vault");
    },
    [setRoute],
  );

  const handleFocusChange = useCallback(
    (nodeId: string | null) => {
      setGraphFocusId(nodeId);
    },
    [setGraphFocusId],
  );

  if (notes.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <GitBranch
            size={48}
            className="mx-auto text-muted-foreground/20 mb-4"
          />
          <p className="text-sm text-muted-foreground">
            Create some notes first to see the graph.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Graph canvas */}
      <div className="flex-1 relative bg-app-bg">
        <ForgeGraph
          notes={notes}
          focusedId={graphFocusId}
          onNodeSelect={handleNodeSelect}
          onOpenNote={handleOpenNote}
          onFocusChange={handleFocusChange}
        />
      </div>

      {/* Side panel — node details */}
      {selectedNodeData && (
        <div className="w-72 border-l border-app-border bg-app-panel p-4 overflow-y-auto scrollbar-thin">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-medium text-foreground mb-1">
                {selectedNodeData.label}
              </h3>
              <p className="text-[10px] text-muted-foreground font-mono break-all">
                {selectedNodeData.id}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <GitBranch size={12} />
              <span>{selectedNodeData.connections} connections</span>
            </div>

            {selectedNodeData.tags.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                  <Tag size={12} />
                  Tags
                </div>
                <div className="flex flex-wrap gap-1">
                  {selectedNodeData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-1.5 py-0.5 rounded bg-accent/10 text-accent text-[10px]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Connected notes */}
            <div>
              <div className="text-xs text-muted-foreground mb-2">
                Connected Notes
              </div>
              <div className="space-y-1">
                {(() => {
                  // Build a list of wiki-linked notes from content cache
                  const wikiLinked = new Set<string>();
                  const selectedContent = contentCache[selectedNodeData.id];
                  if (selectedContent) {
                    const links = extractWikiLinks(selectedContent);
                    for (const link of links) {
                      const targetTitle = link.split("|")[0].trim();
                      const matched = graphNodes.find(
                        (n) =>
                          n.id !== selectedNodeData.id &&
                          (n.label.toLowerCase() === targetTitle.toLowerCase() ||
                            n.id.replace(/\.md$/, "").replace(/^.*[/\\]/, "").toLowerCase() ===
                              targetTitle.toLowerCase()),
                      );
                      if (matched) wikiLinked.add(matched.id);
                    }
                  }

                  const connected = wikiLinked.size > 0
                    ? graphNodes.filter((n) => wikiLinked.has(n.id))
                    : graphNodes.filter(
                        (n) =>
                          n.id !== selectedNodeData.id &&
                          n.tags.some((t) => selectedNodeData.tags.includes(t)),
                      );

                  return connected.slice(0, 10).map((connected) => (
                    <button
                      key={connected.id}
                      onClick={() => setSelectedNode(connected.id)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted transition-colors text-left"
                    >
                      <FileText
                        size={12}
                        className="text-muted-foreground shrink-0"
                      />
                      <span className="text-xs text-muted-foreground truncate">
                        {connected.label}
                      </span>
                    </button>
                  ));
                })()}
              </div>
            </div>

            <button
              onClick={() => handleOpenNote(selectedNodeData.id)}
              className="w-full px-3 py-1.5 rounded-md bg-accent text-accent-foreground text-xs font-medium hover:bg-accent/90 transition-colors"
            >
              Open Note
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
