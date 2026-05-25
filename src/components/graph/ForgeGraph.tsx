import { useMemo, useState, useCallback, useRef, useEffect } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node as FlowNode,
  type Edge as FlowEdge,
  type NodeProps,
  type NodeTypes,
  MarkerType,
  Handle,
  Position,
  useReactFlow,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { NoteMeta, NoteNodeData } from "@/types";
import { cn } from "@/lib/utils";
import { GitBranch } from "lucide-react";

// ─── Custom Note Node ────────────────────────────────────────────────

function NoteGraphNode({ data }: NodeProps) {
  const nodeData = data as unknown as NoteNodeData;
  const radius = 8 + Math.min(nodeData.connections * 3, 16);
  const isHighlighted = nodeData.isSelected || nodeData.isFocused;

  return (
    <div className="relative group">
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2 !h-2 !border-0 !bg-accent/60 opacity-0 group-hover:opacity-100 transition-opacity"
      />

      <div
        className={cn(
          "rounded-lg border px-3 py-2 min-w-[140px] max-w-[200px] transition-all duration-200",
          isHighlighted
            ? "border-accent bg-accent/10 shadow-lg shadow-accent/10"
            : "border-app-border bg-app-panel/80 hover:border-accent/40 hover:bg-app-panel",
        )}
      >
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "rounded-full shrink-0 transition-colors",
              isHighlighted ? "bg-accent" : "bg-muted-foreground/30",
            )}
            style={{ width: radius, height: radius }}
          />
          <span
            className={cn(
              "text-xs font-medium truncate leading-tight",
              isHighlighted ? "text-accent" : "text-foreground",
            )}
          >
            {nodeData.label}
          </span>
        </div>

        {nodeData.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {nodeData.tags.slice(0, 3).map((tag: string) => (
              <span
                key={tag}
                className="px-1 py-0.5 rounded bg-accent/8 text-accent text-[9px] leading-none"
              >
                {tag}
              </span>
            ))}
            {nodeData.tags.length > 3 && (
              <span className="text-[9px] text-muted-foreground/50 leading-none mt-0.5">
                +{nodeData.tags.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-1 mt-1.5">
          <GitBranch size={9} className="text-muted-foreground/40" />
          <span className="text-[9px] text-muted-foreground/40">
            {nodeData.connections} connection{nodeData.connections !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2 !h-2 !border-0 !bg-accent/60 opacity-0 group-hover:opacity-100 transition-opacity"
      />
    </div>
  );
}

const nodeTypes: NodeTypes = {
  noteNode: NoteGraphNode,
};

// ─── Graph Builder ───────────────────────────────────────────────────

interface GraphBuildResult {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

interface GraphNodeData {
  id: string;
  label: string;
  tags: string[];
  connections: number;
}

interface GraphEdgeData {
  source: string;
  target: string;
}

/** Build graph nodes and edges from notes list (shared utility) */
export function buildGraphData(
  notes: Pick<NoteMeta, "path" | "title" | "tags">[],
): GraphBuildResult {
  const nodeMap = new Map<string, GraphNodeData>();
  const edgeSet = new Set<string>();

  for (const note of notes) {
    nodeMap.set(note.path, {
      id: note.path,
      label: note.title,
      tags: note.tags,
      connections: 0,
    });
  }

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

  const edges: GraphEdgeData[] = [];
  for (const key of edgeSet) {
    const [source, target] = key.split("::");
    edges.push({ source, target });
    const src = nodeMap.get(source);
    const tgt = nodeMap.get(target);
    if (src) src.connections++;
    if (tgt) tgt.connections++;
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

// ─── Layout ──────────────────────────────────────────────────────────

function computeLayout(
  graphData: GraphBuildResult,
  canvasWidth: number,
  canvasHeight: number,
) {
  const cx = canvasWidth / 2;
  const cy = canvasHeight / 2;
  const baseRadius = Math.min(
    Math.max(canvasWidth, canvasHeight) * 0.35,
    350,
  );
  const flowNodes: FlowNode[] = [];
  const flowEdges: FlowEdge[] = [];

  // Build a lookup for edge connections
  const edgeMap = new Map<string, string[]>();
  for (const edge of graphData.edges) {
    if (!edgeMap.has(edge.source)) edgeMap.set(edge.source, []);
    if (!edgeMap.has(edge.target)) edgeMap.set(edge.target, []);
    edgeMap.get(edge.source)!.push(edge.target);
    edgeMap.get(edge.target)!.push(edge.source);
  }

  graphData.nodes.forEach((node, i) => {
    const angle = (2 * Math.PI * i) / graphData.nodes.length;
    const r = baseRadius + node.connections * 12;
    flowNodes.push({
      id: node.id,
      type: "noteNode",
      position: {
        x: cx + r * Math.cos(angle) - 70,
        y: cy + r * Math.sin(angle) - 30,
      },
      data: {
        label: node.label,
        path: node.id,
        type: "doc",
        tags: node.tags,
        connections: node.connections,
        wordCount: 0,
        isSelected: false,
        isFocused: false,
      } satisfies NoteNodeData,
    });
  });

  // Deduplicate edges for React Flow
  const seen = new Set<string>();
  for (const edge of graphData.edges) {
    const key = [edge.source, edge.target].sort().join("->");
    if (seen.has(key)) continue;
    seen.add(key);
    flowEdges.push({
      id: key,
      source: edge.source,
      target: edge.target,
      type: "smoothstep",
      style: {
        stroke: "oklch(0.37 0.004 286 / 0.4)",
        strokeWidth: 1,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: "oklch(0.37 0.004 286 / 0.4)",
        width: 10,
        height: 6,
      },
    });
  }

  return { nodes: flowNodes, edges: flowEdges };
}

// ─── Main Component ──────────────────────────────────────────────────

interface ForgeGraphProps {
  notes: NoteMeta[];
  focusedId: string | null;
  onNodeSelect: (nodeId: string | null) => void;
  onOpenNote: (nodeId: string) => void;
  onFocusChange: (nodeId: string | null) => void;
}

function GraphInner({
  notes,
  focusedId,
  onNodeSelect,
  onOpenNote,
  onFocusChange,
}: ForgeGraphProps) {
  const { fitView } = useReactFlow();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  // Track container size
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Build graph data
  const graphData = useMemo(() => buildGraphData(notes), [notes]);

  // Compute layout
  const { nodes: flowNodes, edges: flowEdges } = useMemo(
    () => computeLayout(graphData, dimensions.width, dimensions.height),
    [graphData, dimensions],
  );

  // Apply selection/focus state
  const nodes = useMemo(
    () =>
      flowNodes.map((n) => ({
        ...n,
        data: {
          ...(n.data as unknown as NoteNodeData),
          isSelected: n.id === selectedId,
          isFocused: n.id === focusedId,
        },
      })),
    [flowNodes, selectedId, focusedId],
  );

  // Highlight connected edges
  const edges = useMemo(
    () =>
      flowEdges.map((e) => {
        const isConnected =
          e.source === selectedId || e.target === selectedId;
        return {
          ...e,
          style: {
            stroke: isConnected
              ? "oklch(0.72 0.11 58 / 0.6)"
              : "oklch(0.37 0.004 286 / 0.4)",
            strokeWidth: isConnected ? 2 : 1,
          },
          animated: isConnected,
        } as FlowEdge;
      }),
    [flowEdges, selectedId],
  );

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: FlowNode) => {
      const newId = node.id === selectedId ? null : node.id;
      setSelectedId(newId);
      onNodeSelect(newId);
      if (newId) onFocusChange(newId);
    },
    [selectedId, onNodeSelect, onFocusChange],
  );

  const handleDoubleClick = useCallback(
    (_event: React.MouseEvent, node: FlowNode) => {
      onOpenNote(node.id);
    },
    [onOpenNote],
  );

  const handlePaneClick = useCallback(() => {
    setSelectedId(null);
    onNodeSelect(null);
  }, [onNodeSelect]);

  // Fit view on mount and when dimensions/nodes change
  useEffect(() => {
    if (nodes.length > 0) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.2, duration: 300 });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [nodes.length, dimensions.width, dimensions.height, fitView]);

  if (notes.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
        Create some notes first to see the graph.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleDoubleClick}
        onPaneClick={handlePaneClick}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={3}
        colorMode="dark"
        proOptions={{ hideAttribution: true }}
        style={{ background: "transparent" }}
      >
        <Background
          color="oklch(0.18 0.002 286)"
          gap={24}
          size={1}
        />
        <Controls
          className="!bg-app-panel !border-app-border !rounded-lg !shadow-lg [&_button]:!text-muted-foreground [&_button]:!border-app-border [&_button:hover]:!bg-muted [&_button:hover]:!text-foreground"
          showInteractive={false}
        />
        <MiniMap
          className="!bg-app-panel !border-app-border !rounded-lg !shadow-lg overflow-hidden"
          nodeColor={(n: FlowNode) => {
            const d = n.data as unknown as NoteNodeData;
            return d?.isSelected || d?.isFocused
              ? "oklch(0.72 0.11 58)"
              : "oklch(0.3 0.004 286)";
          }}
          maskColor="oklch(0.1 0.002 286 / 0.6)"
          style={{ width: 160, height: 100 }}
          pannable
          zoomable
        />
      </ReactFlow>
    </div>
  );
}

/** Root graph component with required ReactFlowProvider */
export function ForgeGraph(props: ForgeGraphProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  );
}
