/**
 * Template and daily note utilities for forge-notes.
 *
 * Templates are notes with `type: template` in their frontmatter.
 * They support `{{date}}`, `{{time}}`, `{{title}}`, `{{datetime}}` substitution.
 * Daily notes are auto-created as `daily/YYYY-MM-DD.md` from a default or user template.
 */
import type { NoteMeta } from "@/types";

/** Default template for daily notes */
export const DEFAULT_DAILY_TEMPLATE = `---
type: daily
date: {{date}}
tags: [daily]
---

# {{title}}

## Tasks

- [ ]

## Notes


## Log

- {{time}} —
`;

/** Default template for a new general note */
export const DEFAULT_NOTE_TEMPLATE = `# {{title}}

Tags: 

## Overview


## Details

`;

/** Get today's date as YYYY-MM-DD */
export function todayDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Get current time as HH:mm */
export function nowTime(): string {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

/** Get current datetime as YYYY-MM-DD HH:mm */
export function nowDateTime(): string {
  return `${todayDate()} ${nowTime()}`;
}

/** Supported variable map for template substitution */
export interface TemplateVars {
  date: string;
  time: string;
  datetime: string;
  title: string;
  today: string;
  [key: string]: string;
}

/** Build template variables for a given title */
export function buildTemplateVars(title: string): TemplateVars {
  return {
    date: todayDate(),
    time: nowTime(),
    datetime: nowDateTime(),
    title,
    today: todayDate(),
  };
}

/** Substitute {{var}} placeholders in a template string */
export function substituteTemplate(template: string, vars: TemplateVars): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return key in vars ? vars[key] : `{{${key}}}`;
  });
}

/** Filter notes to find templates */
export function getTemplateNotes(notes: NoteMeta[]): NoteMeta[] {
  return notes.filter((n) => n.type === "template");
}

/** Check if a note is a template */
export function isTemplateNote(note: NoteMeta): boolean {
  return note.type === "template";
}

/** Build daily note path for today */
export function dailyNotePath(date?: string): string {
  const d = date ?? todayDate();
  return `daily/${d}.md`;
}

/** Check if a path is a daily note */
export function isDailyNotePath(path: string): boolean {
  return path.startsWith("daily/") && /^\d{4}-\d{2}-\d{2}\.md$/.test(path.replace("daily/", ""));
}

/** Extract date from a daily note path */
export function dailyDateFromPath(path: string): string | null {
  const match = path.match(/daily\/(\d{4}-\d{2}-\d{2})\.md$/);
  return match ? match[1] : null;
}
