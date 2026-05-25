/**
 * Lightweight markdown parser for extracting:
 * - Wiki links [[Page Name]]
 * - Forge references @vault:name, @query:name, @drive:path, @terminal:command
 * - Frontmatter
 * - Headings (for TOC generation)
 * - Tags from frontmatter
 */
import type { ForgeRef, Frontmatter } from "@/types";

/** Extract wiki links from markdown content */
export function extractWikiLinks(content: string): string[] {
  const regex = /\[\[([^\]]+)\]\]/g;
  const links: string[] = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    links.push(match[1].trim());
  }
  return links;
}

/** Extract Forge ecosystem references (@vault:, @query:, @drive:, @terminal:) */
export function extractForgeRefs(content: string): ForgeRef[] {
  const refs: ForgeRef[] = [];
  const patterns: Array<{ type: ForgeRef["type"]; regex: RegExp }> = [
    { type: "vault", regex: /@vault:([a-zA-Z0-9_-]+)/g },
    { type: "query", regex: /@query:([a-zA-Z0-9_-]+)/g },
    { type: "drive", regex: /@drive:([^\s)]+)/g },
    { type: "terminal", regex: /@terminal:`([^`]+)`/g },
  ];

  for (const { type, regex } of patterns) {
    let match;
    while ((match = regex.exec(content)) !== null) {
      refs.push({
        type,
        value: match[1].trim(),
        label: match[0],
      });
    }
  }

  return refs;
}

/** Parse YAML frontmatter from markdown content */
export function parseFrontmatter(content: string): Frontmatter | null {
  const trimmed = content.trim();
  if (!trimmed.startsWith("---")) return null;

  const endIndex = trimmed.indexOf("---", 3);
  if (endIndex === -1) return null;

  const yamlBlock = trimmed.slice(3, endIndex).trim();
  const frontmatter: Frontmatter = {};

  // Simple YAML-like parser for common fields
  const lines = yamlBlock.split("\n");
  for (const line of lines) {
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const key = line.slice(0, colonIndex).trim();
    let value: unknown = line.slice(colonIndex + 1).trim();

    // Remove quotes
    if (typeof value === "string") {
      value = value.replace(/^["']|["']$/g, "");
    }

    // Parse arrays: [item1, item2]
    if (typeof value === "string" && value.startsWith("[") && value.endsWith("]")) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((v) => v.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    }

    // Map to known fields
    switch (key) {
      case "title":
        frontmatter.title = value as string;
        break;
      case "type":
        frontmatter.type = value as Frontmatter["type"];
        break;
      case "tags":
        frontmatter.tags = value as string[];
        break;
      case "status":
        frontmatter.status = value as string;
        break;
      case "date":
        frontmatter.date = value as string;
        break;
      default:
        frontmatter[key] = value;
    }
  }

  return Object.keys(frontmatter).length > 0 ? frontmatter : null;
}

/** Extract all headings for table of contents */
export function extractHeadings(content: string): Array<{ level: number; text: string; id: string }> {
  const headings: Array<{ level: number; text: string; id: string }> = [];
  const regex = /^(#{1,6})\s+(.+)$/gm;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const text = match[2].trim();
    const id = text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    headings.push({ level: match[1].length, text, id });
  }
  return headings;
}

/**
 * Serialize frontmatter fields to a YAML-like string block.
 * Handles strings, arrays, and unknown values.
 */
function serializeFrontmatter(fields: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      lines.push(`${key}: [${value.map((v) => String(v).includes(" ") ? `"${v}"` : v).join(", ")}]`);
    } else if (typeof value === "string") {
      if (value === "") continue;
      lines.push(`${key}: ${value}`);
    } else {
      lines.push(`${key}: ${String(value)}`);
    }
  }
  return lines.join("\n");
}

/**
 * Update (or create) frontmatter in markdown content.
 * Merges the given fields into existing frontmatter, then replaces/inserts the block.
 */
export function updateFrontmatter(content: string, fields: Record<string, unknown>): string {
  const existing = parseFrontmatter(content) ?? {};
  const merged = { ...existing, ...fields };

  // Clean up keys that have special handling
  const knownKeys = ["title", "type", "tags", "status", "date"];
  const clean: Record<string, unknown> = {};
  for (const key of knownKeys) {
    if (key in merged) clean[key] = merged[key];
  }
  // Copy any extra custom keys (excluding known ones)
  for (const [key, val] of Object.entries(merged)) {
    if (!knownKeys.includes(key)) {
      clean[key] = val;
    }
  }

  // Build the frontmatter block
  const fmText = serializeFrontmatter(clean);
  const fmBlock = `---\n${fmText}\n---`;

  // Replace existing frontmatter or prepend
  const trimmed = content.trimStart();
  if (trimmed.startsWith("---")) {
    const endIndex = trimmed.indexOf("---", 3);
    if (endIndex !== -1) {
      const after = trimmed.slice(endIndex + 3);
      return fmBlock + after;
    }
  }

  // No existing frontmatter — prepend
  return fmBlock + "\n\n" + content;
}

/** Extract tags from frontmatter or inline #tags */
export function extractTags(content: string): string[] {
  // Try frontmatter first
  const fm = parseFrontmatter(content);
  if (fm?.tags && fm.tags.length > 0) return fm.tags;

  // Fall back to #tag syntax (but not in code blocks)
  const tags: string[] = [];
  const lines = content.split("\n");
  let inCodeBlock = false;

  for (const line of lines) {
    if (line.trimStart().startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const tagRegex = /(?<!\w)#([a-zA-Z][a-zA-Z0-9_-]+)/g;
    let match;
    while ((match = tagRegex.exec(line)) !== null) {
      if (!tags.includes(match[1])) {
        tags.push(match[1]);
      }
    }
  }

  return tags;
}
