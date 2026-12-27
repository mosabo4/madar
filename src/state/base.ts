import { computed, signal } from "@preact/signals";
import type { ApiError, Me, Source, Trouble } from "../github/types";

/** Who is here, and what the site is allowed to read. Every other part of the state stands on these few signals. */
export type Phase = "start" | "locked" | "out" | "choose" | "in";
/** why the page shows what was read before, and until when, if that is known */
export interface Stopped {
  kind: Trouble;
  text: string;
  until?: number;
}
export const because = (e: ApiError): Stopped => ({ kind: e.kind, text: e.message, ...(e.until ? { until: e.until } : {}) });

export const phase = signal<Phase>("start"),
  source = signal<Source | null>(null),
  me = signal<Me | null>(null),
  stopped = signal<Stopped | null>(null);
export const sample = computed(() => source.value?.kind === "sample"),
  /** what the trial keeps in this browser stands apart from what is real */ space = () =>
    source.value?.kind === "sample" ? "sample:" : "";
/** Nothing of the trial reaches GitHub, so no message may say that it did. */
export const honest = (text: string): string => (sample.peek() ? text.replaceAll("في GitHub", "في نسخة التجربة") : text);
/** how much is being read right now, and when the last reading ended */ export const asking = signal(0),
  lastRead = signal(0);
