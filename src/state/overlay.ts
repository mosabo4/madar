import { signal } from "@preact/signals";
import type { Note } from "../memory/notes";
import { go, toProject } from "./route";

/** What the next note speaks of: a place in a file, a question, a reply. The page for writing reads it when it opens. */
export interface Pen {
  project: string;
  about: string[];
  quote?: string;
  text?: string;
  files?: File[];
  /** changing a note that is already saved */ edit?: Note;
}
export const pen = signal<Pen | null>(null);
export function write(project: string, p: Partial<Omit<Pen, "project">> = {}, how: "push" | "replace" = "push") {
  hush();
  pen.value = { project, about: [], ...p };
  go(toProject(project, "write"), how);
}
/** Something for the inbox that another app handed over. The page that writes it down reads this when it opens. */
export const pocket = signal<{ text: string; files: File[] } | null>(null);
export function jot(text: string, files: File[] = [], how: "push" | "replace" = "push") {
  pocket.value = { text, files };
  go("#/inbox/new", how);
}

/** A picture or a link on its way into the references of a project. The page that adds it reads this when it opens. */
export interface Bring {
  project: string;
  files?: File[];
  url?: string;
  title?: string;
  words?: string;
}
export const bring = signal<Bring | null>(null);
export function addRef(project: string, v: Omit<Bring, "project"> = {}, how: "push" | "replace" = "push") {
  hush();
  bring.value = { project, ...v };
  go(toProject(project, "refs", {}, "add"), how);
}

/** The small card that says what a code or a file name stands for while the pointer rests on it. */
export interface Peek {
  project: string;
  code?: string;
  file?: string;
  /** a record of the central memory */ rec?: string;
  box: DOMRect;
}
export const peeking = signal<Peek | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
export function hush() {
  clearTimeout(timer);
  peeking.value = null;
}
export function peekSoon(p: Peek) {
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      peeking.value = p;
    },
    peeking.value ? 90 : 320,
  );
}
