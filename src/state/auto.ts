import { effect, signal } from "@preact/signals";
import type { ApiError } from "../github/types";
import { canChange } from "./central";
import { changes } from "./changes";
import { held, push } from "./records";
import { go, route } from "./route";
import { alone, canWrite, cure, saveAnswers, savePicks } from "./save";
import { answers, files, picking } from "./store";
import { dropUndo, say } from "./toast";

/**
 * Answers, choices and changes of records are written into the memory by themselves: a moment after the last one, when the reader goes on to something else
 * or leaves the site, and when it is opened again with something still unsaved. Several of them make one commit. Until then this browser
 * keeps them, so nothing is lost when a save fails.
 */
export const WAIT = 9000,
  MOST = 60_000;
export const saving = signal(false),
  /** why the last try did not work */ trouble = signal<ApiError | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined,
  since = 0,
  now: Promise<void> | undefined,
  /** what GitHub refused for good. The same is not sent again until something changes or the reader asks for it */ refused: unknown[] = [];
const unsaved = () => [answers.peek(), picking.peek(), changes.peek()],
  same = () => unsaved().every((x, i) => x === refused[i]),
  /** records that were changed here and may be sent now */ owed = () =>
    canChange.peek() && changes.peek().some((x) => !x.clash && !x.gone);

const waiting = () =>
  [...new Set([...Object.keys(answers.peek()), ...Object.keys(picking.peek())])].filter((id) => canWrite(files.peek()[id]?.d));

export function saveNow(asked = false): Promise<void> {
  clearTimeout(timer);
  since = 0;
  if (now) return now;
  if ((!waiting().length && !owed()) || (!asked && same())) return Promise.resolve();
  saving.value = true;
  dropUndo();
  now = (async () => {
    let bad: ApiError | null = null,
      where = "";
    const back = held.peek().length;
    const mine = await alone("save", async () => {
      for (const id of waiting()) {
        const e = (answers.peek()[id] && (await saveAnswers(id))) || (picking.peek()[id] && (await savePicks(id)));
        if (e) [bad, where] = [e, id];
      }
      if (owed()) bad = (await push()) ?? bad;
    });
    if (!mine) timer = setTimeout(() => void saveNow(), 5000);
    trouble.value = bad;
    refused = [];
    if (held.peek().length > back)
      say("غيّر أحد هذا السجل قبل أن يُحفظ تعديلك، ولم يُكتب فوقه شيء", "bad", { label: "اختر", run: () => go("#/waiting/clash") }, 12_000);
    if (!bad) return;
    const e = bad as ApiError,
      help = cure(e, where);
    if (help) refused = unsaved();
    // without a connection there is nothing to press: it is saved when the connection is back
    if (e.kind !== "offline")
      say(
        `${where ? "لم يُحفظ اختيارك في المشروع" : "لم يُحفظ تعديلك في الذاكرة"}. ${e.message}`,
        "bad",
        help ? { label: help.label, run: () => go(help.href) } : { label: "أعد المحاولة", run: () => void saveNow(true) },
        12_000,
      );
  })().finally(() => {
    now = undefined;
    saving.value = false;
  });
  return now;
}
/** Starts the clock again with every change, but never lets the first one wait longer than a minute. */
export function watchSaves(): () => void {
  let at = "";
  const off = effect(() => {
      const some =
        [...new Set([...Object.keys(answers.value), ...Object.keys(picking.value)])].some((id) => canWrite(files.value[id]?.d)) ||
        (canChange.value && changes.value.some((x) => !x.clash && !x.gone));
      clearTimeout(timer);
      if (!some) {
        since = 0;
        return;
      }
      since ||= Date.now();
      timer = setTimeout(() => void saveNow(), Math.max(0, Math.min(WAIT, since + MOST - Date.now())));
    }),
    // from one question or picture to the next is still the same work
    moves = effect(() => {
      const r = route.value,
        to = r.page === "project" ? `${r.id}/${r.part}` : r.page;
      if (at && at !== to) setTimeout(() => void saveNow());
      at = to;
    }),
    leave = () => {
      if (document.hidden) void saveNow();
    },
    back = () => void saveNow();
  document.addEventListener("visibilitychange", leave);
  addEventListener("online", back);
  return () => {
    off();
    moves();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", leave);
    removeEventListener("online", back);
  };
}
