/** A single note's metadata (from file system or store) */
export interface NoteMeta {
  path: string;
  title: string;
  modified_at: string;
  created_at: string;
  tags: string[];
  word_count: number;
  type?: NoteType;
}

/** A note with full content */
export interface Note extends NoteMeta {
  content: string;
}

/** Frontmatter parsed from a markdown note */
export interface Frontmatter {
  title?: string;
  type?: NoteType;
  tags?: string[];
  status?: string;
  date?: string;
  templates?: string[];
  vault_refs?: string[];
  query_refs?: QueryRef[];
  [key: string]: unknown;
}

export type NoteType = "doc" | "daily" | "template" | "adr" | "meeting" | "runbook" | "snippet";

export interface QueryRef {
  name: string;
  query: string;
}

/** Forge ecosystem reference parsed from markdown */
export interface ForgeRef {
  type: "vault" | "query" | "drive" | "terminal";
  value: string;
  label?: string;
}

/** A link between notes in the graph */
export interface NoteLink {
  sourceId: string;
  targetId: string;
  linkType: "wiki" | "markdown" | "vault" | "query" | "drive";
  context?: string;
}

/** Graph node for visualization */
export interface GraphNode {
  id: string;
  label: string;
  type: NoteType;
  tags: string[];
  connections: number;
}

/** Graph edge for visualization */
export interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

/** Search result */
export interface SearchResult {
  notePath: string;
  title: string;
  snippet: string;
  score: number;
}

/** Data payload for React Flow note nodes */
export interface NoteNodeData {
  label: string;
  path: string;
  type: NoteType;
  tags: string[];
  connections: number;
  wordCount: number;
  isSelected: boolean;
  isFocused: boolean;
}

/** Sort options for note listing */
export type SortOption = "modified" | "title" | "created" | "wordCount";
export type SortDirection = "asc" | "desc";

/** UI layout state */
export type ViewMode = "edit" | "preview" | "split";
export type PageRoute = "vault" | "graph" | "search" | "settings";
