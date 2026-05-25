/**
 * Slash-command autocompletion for the CodeMirror editor.
 *
 * Typing `/` followed by characters opens a completion menu for:
 * - Callout blocks: /note, /warning, /tip, /info, /success, /question, /danger, ...
 * - Date/time: /date, /time
 *
 * Uses @codemirror/autocomplete's CompletionSource interface.
 */
import {
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";

interface SlashCommand {
  label: string;
  detail: string;
  /** The text inserted when the completion is selected */
  text: string;
  /** Cursor offset from end of inserted text (negative = move left) */
  cursorOffset?: number;
}

const SLASH_COMMANDS: SlashCommand[] = [
  // Callouts
  { label: "/note", detail: "Styled callout block", text: "> [!note]\n> ", cursorOffset: -3 },
  { label: "/warning", detail: "Styled callout block", text: "> [!warning]\n> ", cursorOffset: -3 },
  { label: "/tip", detail: "Styled callout block", text: "> [!tip]\n> ", cursorOffset: -3 },
  { label: "/info", detail: "Styled callout block", text: "> [!info]\n> ", cursorOffset: -3 },
  { label: "/success", detail: "Styled callout block", text: "> [!success]\n> ", cursorOffset: -3 },
  { label: "/danger", detail: "Styled callout block", text: "> [!danger]\n> ", cursorOffset: -3 },
  { label: "/question", detail: "Styled callout block", text: "> [!question]\n> ", cursorOffset: -3 },
  { label: "/bug", detail: "Styled callout block", text: "> [!bug]\n> ", cursorOffset: -3 },
  { label: "/quote", detail: "Styled callout block", text: "> [!quote]\n> ", cursorOffset: -3 },
  { label: "/example", detail: "Styled callout block", text: "> [!example]\n> ", cursorOffset: -3 },
  { label: "/abstract", detail: "Styled callout block", text: "> [!abstract]\n> ", cursorOffset: -3 },
  { label: "/important", detail: "Styled callout block", text: "> [!important]\n> ", cursorOffset: -3 },

  // Date / Time
  { label: "/date", detail: "Insert today's date", text: formatToday() },
  { label: "/time", detail: "Insert current time", text: formatNow() },
  { label: "/datetime", detail: "Insert date and time", text: `${formatToday()} ${formatNow()}` },

  // Horizontal rule
  { label: "/hr", detail: "Horizontal rule", text: "\n---\n" },
  { label: "/br", detail: "Line break", text: "  \n" },
];

function formatToday(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * CodeMirror autocomplete source for slash commands.
 * Activates when the user types `/` followed by characters.
 */
export function slashCommandSource(context: CompletionContext): CompletionResult | null {
  // Match the /word pattern at the cursor
  const word = context.matchBefore(/\/(\w*)$/);

  // No match or cursor is not at the end of the match
  if (!word || (word.from === word.to && !context.explicit)) return null;

  // Only trigger on / prefix
  if (!word.text.startsWith("/")) return null;

  const prefix = word.text.slice(1).toLowerCase();

  const options = SLASH_COMMANDS
    .filter((cmd) => cmd.label.slice(1).toLowerCase().startsWith(prefix))
    .map((cmd) => ({
      label: cmd.label,
      detail: cmd.detail,
      type: "keyword" as const,
      apply: cmd.text,
    }));

  return {
    from: word.from,
    options,
    filter: false,
  };
}
