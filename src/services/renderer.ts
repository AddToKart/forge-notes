/**
 * Simple markdown-to-HTML renderer for displaying notes in preview mode.
 * Forge references (@vault, @query, @drive, @terminal) are rendered as
 * interactive widgets.
 *
 * In a production build, this would be replaced by a proper markdown parser
 * (e.g., marked, remark, or pulldown-cmark via WASM).
 */
import type { ForgeRef, Note } from "@/types";
import { extractForgeRefs, extractWikiLinks } from "./parser";

/** Resolver callback to look up a note by its display title for embedding */
export type NoteResolver = (title: string) => { path: string; title: string; tags: string[] } | null;

/**
 * Render a note's markdown content to HTML with forge widget support.
 * Optionally accepts a resolver for looking up embedded notes (![[Note Title]]).
 */
export function renderNoteToHtml(
  note: Note,
  options?: { getNoteByTitle?: NoteResolver },
): string {
  let html = renderMarkdown(note.content);

  // Process embedded notes: ![[Page Name]] → embed card
  // Must be done before wiki links so ![[ has priority
  const embedRegex = /!\[\[([^\]]+)\]\]/g;
  let embedMatch;
  while ((embedMatch = embedRegex.exec(note.content)) !== null) {
    const title = embedMatch[1].trim();
    const resolved = options?.getNoteByTitle?.(title);
    if (resolved) {
      const embedHtml = renderEmbedCard(resolved);
      html = html.replace(embedMatch[0], embedHtml);
    } else {
      // Note not found — show a broken embed indicator
      const brokenHtml = `<span class="embed-broken" title="Note not found: ${title}">[ missing: ${escapeHtml(title)} ]</span>`;
      html = html.replace(embedMatch[0], brokenHtml);
    }
  }

  // Process wiki links: [[Page Name]] → <a href="#/notes/Page Name">Page Name</a>
  // Skip already-processed ![[ patterns (they are replaced above before we reach here)
  const wikiLinks = extractWikiLinks(note.content);
  for (const link of wikiLinks) {
    const slug = encodeURIComponent(link);
    // Only replace bare [[link]] patterns — ![[link]] are already handled
    html = html.replace(
      `[[${link}]]`,
      `<a href="#/notes/${slug}" class="text-accent hover:underline">${link}</a>`,
    );
  }

  // Process forge references
  const refs = extractForgeRefs(note.content);
  for (const ref of refs) {
    const widgetHtml = renderForgeRefWidget(ref);
    if (ref.label) {
      html = html.replace(ref.label, widgetHtml);
    }
  }

  return html;
}

/** Render an embedded note card for ![[Note Title]] transclusion */
function renderEmbedCard(resolved: { path: string; title: string; tags: string[] }): string {
  const slug = encodeURIComponent(resolved.title);
  const tagsHtml = resolved.tags
    .slice(0, 3)
    .map((t) => `<span class="embed-tag">${t}</span>`)
    .join("");
  return `<a href="#/notes/${slug}" class="embed-card" title="Open ${resolved.title}">
    <span class="embed-card-icon"></span>
    <span class="embed-card-title">${resolved.title}</span>
    ${tagsHtml ? `<span class="embed-card-tags">${tagsHtml}</span>` : ""}
    <span class="embed-card-hint">Click to open</span>
  </a>`;
}

/** Render a Forge reference as an inline widget with SVG icons via CSS */
function renderForgeRefWidget(ref: ForgeRef): string {
  const classes: Record<ForgeRef["type"], string> = {
    vault: "forge-ref-vault",
    query: "forge-ref-query",
    drive: "forge-ref-drive",
    terminal: "forge-ref-terminal",
  };

  const labels: Record<ForgeRef["type"], string> = {
    vault: "Vault",
    query: "Query",
    drive: "Drive",
    terminal: "Terminal",
  };

  const displayValue =
    ref.type === "terminal" ? `$ ${ref.value}` : ref.value;

  // Use SVG icon data-URIs as background-images so no emojis needed
  return `<span class="forge-ref-widget ${classes[ref.type]}" data-forge-ref="${ref.type}:${ref.value}" title="Click to inspect ${labels[ref.type]} reference" role="button" tabindex="0">
    <span class="forge-ref-icon" aria-hidden="true"></span>
    <span class="forge-ref-value">${displayValue}</span>
    <span class="forge-ref-label">${labels[ref.type]}</span>
  </span>`;
}

/** Simple markdown → HTML converter (no code block execution, just rendering) */
function renderMarkdown(md: string): string {
  let html = md;

  // Step 1: Callout blocks — process before any other transformation
  html = processCallouts(html);

  // Code blocks (fenced) — must be done early
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const langClass = lang ? ` class="language-${lang}"` : "";
    return `<pre><code${langClass}>${escapeHtml(code.trim())}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Headings
  html = html.replace(/^### (.+)$/gm, '<h3 id="$1">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 id="$1">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 id="$1">$1</h1>');

  // Bold and italic
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");

  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="text-accent hover:underline">$1</a>');

  // Images
  html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="rounded-lg max-w-full" />');

  // Blockquotes — only match lines that are NOT already inside a callout div
  html = html.replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>");

  // Horizontal rules
  html = html.replace(/^---$/gm, "<hr />");

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, "<li>$1</li>");
  html = html.replace(/(<li>.*<\/li>\n?)+/g, "<ul>$&</ul>");

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, "<li>$1</li>");
  html = html.replace(/(?:^<li>.*<\/li>\n?)+/g, (match) => `<ol>${match}</ol>`);

  // Paragraphs — wrap remaining text blocks
  html = html.replace(/^(?!<[hou]|<li|<pre|<div|$)(.+)$/gm, "<p>$1</p>");

  // Clean up double paragraphs
  html = html.replace(/<\/p>\n<p>/g, "</p><p>");

  return html;
}

/** Supported callout types and their display labels */
const CALLOUT_TYPES: Record<string, { label: string }> = {
  note:     { label: "Note" },
  warning:  { label: "Warning" },
  danger:   { label: "Danger" },
  tip:      { label: "Tip" },
  info:     { label: "Info" },
  success:  { label: "Success" },
  question: { label: "Question" },
  abstract: { label: "Abstract" },
  tldr:     { label: "TL;DR" },
  example:  { label: "Example" },
  bug:      { label: "Bug" },
  quote:    { label: "Quote" },
  important: { label: "Important" },
};

/** Detect and render callout blocks (> [!TYPE] ...) in markdown */
function processCallouts(md: string): string {
  const lines = md.split("\n");
  const result: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const calloutStart = line.match(/^>\s*\[!(\w+)\]\s*(.*)$/);

    if (calloutStart) {
      const rawType = calloutStart[1].toLowerCase();
      const type = CALLOUT_TYPES[rawType] ? rawType : "note";
      const userTitle = calloutStart[2].trim();
      const title = userTitle || CALLOUT_TYPES[type].label;
      const bodyLines: string[] = [];

      // Collect subsequent > lines
      i++;
      while (i < lines.length) {
        const nextLine = lines[i];
        const contentMatch = nextLine.match(/^>\s?(.*)$/);
        if (contentMatch) {
          bodyLines.push(contentMatch[1]);
          i++;
        } else {
          break;
        }
      }

      // Render the callout body through markdown recursively
      const bodyMd = bodyLines.join("\n");
      const bodyHtml = renderMarkdown(bodyMd);

      // Single-line div to avoid paragraph-regex interference with indented lines
      result.push(
        `<div class="callout callout-${type}">` +
        `<div class="callout-title-row">` +
        `<span class="callout-icon callout-icon-${type}" aria-hidden="true"></span>` +
        `<span class="callout-title-text">${escapeHtml(title)}</span>` +
        `</div>` +
        `<div class="callout-body">${bodyHtml}</div>` +
        `</div>`,
      );
    } else {
      result.push(line);
      i++;
    }
  }

  return result.join("\n");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Generate a plain-text summary for search snippets */
export function getNoteSummary(content: string, maxLength = 200): string {
  // Strip frontmatter
  const withoutFrontmatter = content.replace(/^---[\s\S]*?---\n*/, "");
  // Strip markdown syntax
  const plain = withoutFrontmatter
    .replace(/#{1,6}\s+/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/```[\s\S]*?```/g, "")
    .trim();

  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength).trimEnd() + "…";
}
