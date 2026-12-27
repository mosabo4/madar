import type { Token, Tokens } from "marked";
import { clip, isoDay, plain } from "../words";
import { textOf, type Block, type Parsed } from "./md";
import { boldStart, dateIn, type Place } from "./records";
import type { Role } from "./roles";

/** One hand-over: what an assistant left for the next one. */
export interface Session {
  /** empty when the heading holds only a date and a name */ title: string;
  /** what to call it in a list */ name: string;
  date?: string;
  /** the newest day the text itself speaks of */ until?: string;
  who: string;
  place: Place;
  blocks: Block[];
  points: Point[];
  next: Point[];
}
export interface Point {
  label: string;
  text: string;
  tokens: Token[];
}

const WHO = /Claude|ChatGPT|Codex|Gemini|Copilot/;
const NEXT =
  /^(ال)?(تالي|متبقي|باقي|بقي|مطلوب)|^(ال)?خطوه (ال)?(تاليه|قادمه)|^(ال)?خطوات (ال)?(تاليه|قادمه)|^next|^remaining|^left|^to do|^todo|^not (tried|done|tested)|^لم يختبر|^ما بقي/;
export const isNext = (s: string) => NEXT.test(plain(s).replace(/[*_:]/g, "").trim());
/** A log keeps old entries under words such as "سجل سابق"; they are history even when their date is recent. */
const OLD = /^(سجل سابق|سابق|تاريخي|archive|old)/;

function newest(text: string, today: string): string | undefined {
  let best: string | undefined;
  for (const m of text.matchAll(/(?<!\d)(20\d{2}-\d{2}-\d{2})(?!\d)/g)) if (m[1]! <= today && (!best || m[1]! > best)) best = m[1];
  return best;
}

/** "- **التالي:** …" becomes a labelled point; anything else is a point without a label. */
function pointsOf(blocks: Block[]): Point[] {
  const out: Point[] = [];
  const add = (ts: Token[]) => {
    const bold = boldStart(ts),
      all = textOf(ts).trim();
    if (!all) return;
    const label = bold && (/[:：]$/.test(bold.trim()) || /^\s*[:：]/.test(all.slice(bold.length))) ? bold.replace(/[:：\s]+$/, "") : "";
    out.push({ label, text: label ? all.slice(bold.length).replace(/^[\s:：]+/, "") : all, tokens: ts });
  };
  for (const b of blocks) {
    if (b.t.type === "list") (b.t as Tokens.List).items.forEach((i) => add(i.tokens));
    else if (b.t.type === "paragraph") add((b.t as Tokens.Paragraph).tokens);
  }
  return out;
}

export function sessionsOf(docs: { path: string; role: Role; p: Parsed }[], now = new Date()): Session[] {
  const out: Session[] = [],
    today = isoDay(now);
  for (const { path, role, p } of docs) {
    if (role !== "handoff") continue;
    const fileDay = dateIn(path);
    const cuts = fileDay
      ? []
      : p.blocks
          .map((b, i) => ({ b, i }))
          .filter(({ b }) => b.t.type === "heading" && (b.t as Tokens.Heading).depth <= 2 && !!dateIn(textOf(b.t)));
    const parts = cuts.length
      ? cuts.map((c, k) => ({ head: c.b, body: p.blocks.slice(c.i + 1, cuts[k + 1]?.i ?? p.blocks.length) }))
      : [{ head: p.blocks.find((b) => b.t.type === "heading") ?? p.blocks[0], body: p.blocks.slice(1) }];
    for (const { head, body } of parts) {
      if (!head || !body.length) continue;
      const raw = textOf(head.t).trim(),
        blocks = body.filter((b) => b.t.type !== "hr"),
        all = blocks.map((b) => textOf(b.t)).join("\n"),
        date = dateIn(raw) ?? fileDay;
      if (!date && !WHO.test(all)) continue;
      const title = raw
        .replace(/20\d{2}-\d{2}-\d{2}/, "")
        .replace(/^(نقطة الاستئناف|آخر تسليم|سجل الجلسة|سجل سابق)\s*:?\s*/, "")
        .replace(/^[\s|·—–:\-،]+|[\s|·—–:\-،]+$/g, "")
        .replace(new RegExp(`^(?:${WHO.source})[\\s|·—–:\\-،]*`), "")
        .replace(/^\(([^()]*)\)$/, "$1")
        .trim();
      const points = pointsOf(blocks),
        next = points.filter((x) => isNext(x.label));
      let under = false;
      for (const b of blocks) {
        if (b.t.type === "heading") under = isNext(textOf(b.t));
        else if (under) next.push(...pointsOf([b]));
      }
      const first = points[0] ?? next[0];
      out.push({
        title,
        name: title || (first ? clip(first.text.split(/(?<=[.؟!])\s/)[0]!, 90) : "تسليم بلا عنوان"),
        date,
        until: OLD.test(plain(raw)) ? date : (newest(`${raw}\n${all}`, today) ?? date),
        who: WHO.exec(raw)?.[0] ?? WHO.exec(all.slice(0, 400))?.[0] ?? "",
        place: { path, line: head.line, section: raw },
        blocks,
        points: points.filter((x) => !isNext(x.label)),
        next,
      });
    }
  }
  // the newest first; on the same day a hand-over that says what comes next is worth more than a diary
  return out.sort(
    (a, b) =>
      (b.until ?? "").localeCompare(a.until ?? "") ||
      Number(b.next.length > 0) - Number(a.next.length > 0) ||
      Number(/handoff/i.test(b.place.path)) - Number(/handoff/i.test(a.place.path)) ||
      a.place.line - b.place.line,
  );
}
