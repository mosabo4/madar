import { signal } from "@preact/signals";
import { honest } from "./base";
export interface Toast {
  id: number;
  text: string;
  tone: "good" | "bad" | "plain";
  /** `undo`: it can only be taken back until it is saved */ act?: { label: string; run(): void; undo?: boolean };
}
export const toasts = signal<Toast[]>([]);
let n = 0;
/** One message at a time, or the reader would not know which «تراجع» belongs to what. Only what went wrong may stand beside it. */
export function say(words: string, tone: Toast["tone"] = "plain", act?: Toast["act"], ms = act ? 8000 : 4200): () => void {
  const id = ++n,
    text = honest(words),
    off = () => {
      toasts.value = toasts.value.filter((t) => t.id !== id);
    };
  toasts.value = [...toasts.value.filter((t) => (t.tone === "bad") !== (tone === "bad")), { id, text, tone, ...(act ? { act } : {}) }];
  setTimeout(off, ms);
  return off;
}
/** An older message must not stand beside something that says the opposite. */
export const hush = () => {
  toasts.value = [];
};
export const dropUndo = () => {
  toasts.value = toasts.value.filter((t) => !t.act?.undo);
};
export async function copy(text: string, done = "نُسخ"): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    say(done, "good");
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      /* told below */
    }
    t.remove();
    say(ok ? done : "لم يسمح المتصفح بالنسخ", ok ? "good" : "bad");
    return ok;
  }
}
