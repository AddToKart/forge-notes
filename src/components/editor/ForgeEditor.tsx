import { useCallback, useMemo, useRef } from "react";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { oneDarkHighlightStyle } from "@codemirror/theme-one-dark";
import {
  autocompletion,
  closeBrackets,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  bracketMatching,
  foldGutter,
  indentOnInput,
  syntaxHighlighting,
  HighlightStyle,
} from "@codemirror/language";
import {
  highlightActiveLine,
  lineNumbers,
  drawSelection,
  keymap,
  EditorView,
} from "@codemirror/view";
import { history, defaultKeymap, historyKeymap } from "@codemirror/commands";
import { searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";
import { vim } from "@replit/codemirror-vim";
import { useUIStore } from "@/services/stores/ui-store";
import { slashCommandSource } from "./slash-commands";

interface ForgeEditorProps {
  value: string;
  onChange: (value: string) => void;
  vimMode?: boolean;
  className?: string;
}

/**
 * Forge-themed CodeMirror editor for Markdown notes.
 * Supports syntax highlighting, optional Vim keybindings,
 * line wrapping, folding, bracket matching, and search.
 */
const forgeEditorTheme = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "13px",
    fontFamily:
      "'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'Consolas', monospace",
    backgroundColor: "transparent",
    color: "oklch(0.87 0.006 286)",
  },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "1.7",
    overflow: "auto",
    backgroundColor: "transparent",
  },
  ".cm-content": {
    caretColor: "oklch(0.72 0.12 200)",
    padding: "12px 0",
    backgroundColor: "transparent",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    borderRight: "1px solid #30363d",
    color: "#8b949e",
    minWidth: "40px",
    userSelect: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    color: "#8b949e",
    padding: "0 6px 0 12px",
    fontSize: "11px",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "#21262d",
    color: "#e6edf3",
  },
  ".cm-activeLine": {
    backgroundColor: "rgba(33, 38, 45, 0.4)",
  },
  ".cm-cursor": {
    borderLeftColor: "oklch(0.72 0.12 200)",
    borderLeftWidth: "2px",
  },
  ".cm-selectionBackground": {
    backgroundColor: "#264f78",
  },
  "&.cm-focused .cm-selectionBackground": {
    backgroundColor: "#264f78",
  },
  ".cm-matchingBracket": {
    backgroundColor: "rgba(0, 188, 212, 0.1)",
    outline: "1px solid rgba(0, 188, 212, 0.3)",
    borderRadius: "2px",
  },
  ".cm-foldGutter": {
    width: "14px",
  },
  ".cm-foldGutter .cm-gutterElement": {
    color: "#6e6e6e",
    cursor: "pointer",
  },
  ".cm-tooltip": {
    backgroundColor: "#1c2128",
    border: "1px solid #30363d",
    borderRadius: "6px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
  },
  ".cm-tooltip-autocomplete": {
    backgroundColor: "#1c2128",
    border: "1px solid #30363d",
    borderRadius: "8px",
    padding: "4px",
    minWidth: "200px",
  },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    backgroundColor: "rgba(0, 188, 212, 0.12)",
    color: "#22d3ee",
    borderRadius: "4px",
  },
  ".cm-searchMatch": {
    backgroundColor: "rgba(234, 179, 8, 0.2)",
    outline: "1px solid rgba(234, 179, 8, 0.4)",
    borderRadius: "2px",
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: "rgba(234, 179, 8, 0.4)",
  },
  ".cm-panels": {
    backgroundColor: "#161b22",
    borderTop: "1px solid #30363d",
    color: "#e6edf3",
    fontFamily: "inherit",
    fontSize: "12px",
  },
  ".cm-panels input": {
    backgroundColor: "#21262d",
    border: "1px solid #30363d",
    borderRadius: "4px",
    color: "#e6edf3",
    padding: "2px 6px",
    fontFamily: "inherit",
  },
  ".cm-panels label": {
    color: "#8b949e",
  },
  ".cm-panels .cm-button": {
    backgroundColor: "#21262d",
    border: "1px solid #30363d",
    borderRadius: "4px",
    color: "#e6edf3",
    cursor: "pointer",
    padding: "2px 8px",
    fontFamily: "inherit",
  },
  ".cm-panels .cm-button:hover": {
    backgroundColor: "#30363d",
  },
  // Vim mode status
  ".cm-vimMode": {
    backgroundColor: "rgba(0, 188, 212, 0.08)",
  },
});

/** Override for markdown-specific syntax colors */
const markdownHighlightStyle = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.heading, color: "oklch(0.72 0.12 200)", fontWeight: "700" },
    { tag: t.heading1, color: "oklch(0.72 0.12 200)", fontWeight: "700", fontSize: "1.2em" },
    { tag: t.heading2, color: "oklch(0.72 0.12 200)", fontWeight: "700" },
    { tag: t.heading3, color: "oklch(0.68 0.1 200)", fontWeight: "600" },
    { tag: t.emphasis, fontStyle: "italic", color: "oklch(0.8 0.04 286)" },
    { tag: t.strong, fontWeight: "700", color: "oklch(0.9 0.01 286)" },
    { tag: t.link, color: "oklch(0.6 0.1 240)", textDecoration: "underline" },
    { tag: t.url, color: "oklch(0.6 0.1 240)", textDecoration: "underline" },
    { tag: t.strikethrough, textDecoration: "line-through", color: "oklch(0.5 0.004 286)" },
    { tag: t.monospace, fontFamily: "'JetBrains Mono', monospace", color: "oklch(0.75 0.06 200)" },
    { tag: t.quote, color: "oklch(0.64 0.006 286)", fontStyle: "italic" },
    { tag: t.list, color: "oklch(0.72 0.12 200)" },
    { tag: t.comment, color: "oklch(0.5 0.004 286)", fontStyle: "italic" },
    { tag: t.processingInstruction, color: "oklch(0.5 0.004 286)" },
    { tag: t.meta, color: "oklch(0.5 0.004 286)" },
    { tag: t.separator, color: "oklch(0.37 0.004 286)" },
    // Code markup
    { tag: t.definition(t.keyword), color: "oklch(0.6 0.1 200)" },
    { tag: t.keyword, color: "oklch(0.6 0.1 200)" },
    { tag: t.atom, color: "oklch(0.75 0.06 200)" },
    { tag: t.number, color: "oklch(0.75 0.1 320)" },
    { tag: t.bool, color: "oklch(0.75 0.1 320)" },
    { tag: t.string, color: "oklch(0.7 0.1 140)" },
    { tag: t.regexp, color: "oklch(0.7 0.1 140)" },
    { tag: t.variableName, color: "oklch(0.75 0.06 200)" },
    { tag: t.function(t.variableName), color: "oklch(0.68 0.1 200)" },
    { tag: t.propertyName, color: "oklch(0.68 0.1 200)" },
    { tag: t.operator, color: "oklch(0.7 0.04 286)" },
  ]),
);

// Light mode variant using zinc palette
const forgeEditorThemeLight = EditorView.theme({
  "&": {
    height: "100%",
    fontSize: "13px",
    fontFamily:
      "'JetBrains Mono', 'Cascadia Code', 'Fira Code', 'Consolas', monospace",
    backgroundColor: "transparent",
    color: "oklch(0.27 0.006 286)",
  },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "1.7",
    overflow: "auto",
    backgroundColor: "transparent",
  },
  ".cm-content": {
    caretColor: "oklch(0.6 0.12 200)",
    padding: "12px 0",
    backgroundColor: "transparent",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    borderRight: "1px solid oklch(0.87 0.006 286)",
    color: "oklch(0.56 0.006 286)",
    minWidth: "40px",
    userSelect: "none",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    color: "oklch(0.56 0.006 286)",
    padding: "0 6px 0 12px",
    fontSize: "11px",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "oklch(0.9 0.004 286)",
    color: "oklch(0.27 0.006 286)",
  },
  ".cm-activeLine": {
    backgroundColor: "oklch(0.92 0.004 286 / 0.5)",
  },
  ".cm-cursor": {
    borderLeftColor: "oklch(0.6 0.12 200)",
    borderLeftWidth: "2px",
  },
  ".cm-selectionBackground": {
    backgroundColor: "oklch(0.6 0.11 58 / 0.15)",
  },
  "&.cm-focused .cm-selectionBackground": {
    backgroundColor: "oklch(0.6 0.11 58 / 0.22)",
  },
  ".cm-matchingBracket": {
    backgroundColor: "oklch(0.6 0.11 58 / 0.1)",
    outline: "1px solid oklch(0.6 0.11 58 / 0.3)",
    borderRadius: "2px",
  },
  ".cm-searchMatch": {
    backgroundColor: "oklch(0.85 0.1 85 / 0.25)",
    outline: "1px solid oklch(0.85 0.1 85 / 0.5)",
  },
  ".cm-panels": {
    backgroundColor: "oklch(0.95 0.002 286)",
    borderTop: "1px solid oklch(0.87 0.006 286)",
    color: "oklch(0.27 0.006 286)",
  },
  ".cm-panels input": {
    backgroundColor: "oklch(0.92 0.004 286)",
    border: "1px solid oklch(0.83 0.006 286)",
    color: "oklch(0.27 0.006 286)",
  },
  ".cm-tooltip": {
    backgroundColor: "oklch(0.98 0.002 286)",
    border: "1px solid oklch(0.87 0.006 286)",
    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
  },
});

const lightMarkdownHighlightStyle = syntaxHighlighting(
  HighlightStyle.define([
    { tag: t.heading, color: "oklch(0.5 0.12 200)", fontWeight: "700" },
    { tag: t.emphasis, fontStyle: "italic", color: "oklch(0.4 0.01 286)" },
    { tag: t.strong, fontWeight: "700" },
    { tag: t.link, color: "oklch(0.4 0.1 240)", textDecoration: "underline" },
    { tag: t.url, color: "oklch(0.4 0.1 240)", textDecoration: "underline" },
    { tag: t.monospace, fontFamily: "'JetBrains Mono', monospace", color: "oklch(0.4 0.06 200)" },
    { tag: t.comment, color: "oklch(0.56 0.006 286)", fontStyle: "italic" },
    { tag: t.keyword, color: "oklch(0.4 0.1 200)" },
    { tag: t.string, color: "oklch(0.45 0.1 140)" },
    { tag: t.number, color: "oklch(0.55 0.1 320)" },
  ]),
);

export function ForgeEditor({
  value,
  onChange,
  vimMode = false,
  className,
}: ForgeEditorProps) {
  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const { theme } = useUIStore();
  const isDark = theme !== "light";

  const handleChange = useCallback(
    (val: string) => {
      onChange(val);
    },
    [onChange],
  );

  const extensions = useMemo(
    () => [
      vimMode ? vim() : [],
      isDark
        ? syntaxHighlighting(oneDarkHighlightStyle)
        : [],
      isDark ? forgeEditorTheme : forgeEditorThemeLight,
      isDark ? markdownHighlightStyle : lightMarkdownHighlightStyle,
      markdown({ base: markdownLanguage }),
      history(),
      lineNumbers(),
      foldGutter(),
      bracketMatching(),
      closeBrackets(),
      autocompletion({ override: [slashCommandSource] }),
      indentOnInput(),
      highlightActiveLine(),
      EditorView.lineWrapping,
      EditorState.allowMultipleSelections.of(true),
      drawSelection(),
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap,
        ...completionKeymap,
      ]),
    ],
    [vimMode, isDark],
  );

  return (
    <div className={className}>
      <CodeMirror
        ref={editorRef}
        value={value}
        height="100%"
        theme="none"
        extensions={extensions}
        onChange={handleChange}
        basicSetup={false}
        style={{ height: "100%", overflow: "hidden" }}
      />
    </div>
  );
}
