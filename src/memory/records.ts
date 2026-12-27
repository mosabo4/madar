import { plain } from "../words";
import { textOf, type Head, type Parsed, type Table } from "./md";
import type { Role } from "./roles";
import type { Token, Tokens } from "marked";

/** Where a statement stands: every fact on the site can be followed back to its line. */
export interface Place {
  path: string;
  line: number;
  section: string;
}
export type State = "open" | "closed" | "approved" | "proposed" | "rejected" | "doing" | "unclear";
export interface Mention {
  place: Place;
  date?: string;
  text: string;
  state?: State;
  said?: string;
  kind: "asked" | "answered" | "mentioned";
}
export interface Question {
  id: string;
  text: string;
  state: State;
  said: string;
  weight: 1 | 2 | 3;
  why?: string;
  interim?: string;
  where?: string;
  answer?: string;
  date?: string;
  place: Place;
  life: Mention[];
}
export interface Decision {
  id: string;
  text: string;
  state: State;
  said: string;
  why?: string;
  date?: string;
  place: Place;
  group: string;
}
export interface Work {
  id: string;
  text: string;
  state: State;
  said: string;
  place: Place;
  group: string;
}

/** Codes as projects write them: Q-007, C-031, AB-C001, X2-A08, A14 */
const ID = String.raw`[A-Z]{1,5}\d{0,2}-[A-Z]{0,2}\d{1,4}[a-z]?|[A-Z]{1,3}\d{1,4}[a-z]?`;
export const ID_ALL = new RegExp(String.raw`(?<![A-Za-z0-9-])(?:${ID})(?![A-Za-z0-9-])`, "g");
export const idsIn = (s: string) => [...new Set(s.match(ID_ALL) ?? [])];
/** "Q-011 إلى Q-014" names four questions, not two. */
export function idsWithRanges(s: string): string[] {
  const out = new Set(idsIn(s));
  for (const m of s.matchAll(/([A-Z]{1,5}-)(\d{1,4})\s*(?:إلى|الى|حتى|–|—|to)\s*(?:\1)?(\d{1,4})(?!\d)/g)) {
    const a = Number(m[2]),
      b = Number(m[3]);
    if (b > a && b - a < 60) for (let i = a; i <= b; i++) out.add(m[1]! + String(i).padStart(m[2]!.length, "0"));
  }
  return [...out];
}
/** A cell that is nothing but identifiers: "Q-011 وQ-012", "Q-013 (أ) و(ب)". */
export function idCell(s: string): string[] {
  const ids = idsIn(s);
  if (!ids.length) return [];
  const rest = s
    .replace(ID_ALL, "")
    .replace(/\([^)]{1,8}\)/g, "")
    .replace(/[\sو،,*`/&+-]/g, "");
  return rest.length <= 1 ? ids : [];
}

export const dateIn = (s: string) => /(?<!\d)(20\d{2}-\d{2}-\d{2})(?!\d)/.exec(s)?.[1];

/** Reads a status in the words people use for it. The words themselves always stay visible next to it. */
export function stateOf(said: string): State | undefined {
  const s = plain(said).replace(/[*_`]/g, "").trim();
  if (!s || /^[-–—]+$/.test(s)) return undefined;
  // half an ending is not an ending: "أُغلق جزء الألوان، وبقي جزء الخطوط"
  if (
    /(اغلق|مغلق|closed|طبق|done).{0,60}(وبقي|ويبقي|وتبقي|جزء|جزييا|partly|partially)/.test(s) ||
    /^(اغلق|closed) (جزييا|جزء|partly)/.test(s)
  )
    return "open";
  if (
    /^(ما زال|لا يزال|لا تزال|بقي)? ?(مفتوح|مفتوحه)|^open|^owner\b|^deferred|^مؤجل|^موجل|بانتظار|ينتظر|لم يحل|لم يجب|اجيب جزييا|جزيي|^unknown|^غير محسوم|not yet/.test(
      s,
    )
  )
    return "open";
  if (
    /اغلق|مغلق|^closed|^done|^answered|^applied|^verified|^مطبق|^طبق|^تم(?![\u0621-\u064a])|^تمت|^منجز|^منفذ|^نفذ|^مكتمل|^اكتمل|^resolved|^shipped|^released|^implemented|^منشور/.test(
      s,
    )
  )
    return "closed";
  if (/superseded|^rejected|^مرفوض|^dropped|^مستبدل|^removed|^ملغي|^cancel/.test(s)) return "rejected";
  if (/^approved|^accepted|^معتمد|^اعتمد|owner-approved|(?<!not )approved by the owner/.test(s)) return "approved";
  if (/^proposed|^مقترح|^مقترحه|^proposal|^idea|^فكره/.test(s)) return "proposed";
  if (/^doing|^in (progress|development)|^قيد|^جار|^started|^بدا/.test(s)) return "doing";
  if (/مفتوح/.test(s)) return "open";
  return undefined;
}
export const STATE: Record<State, string> = {
  open: "مفتوح",
  closed: "مغلق",
  approved: "معتمد",
  proposed: "مقترح",
  rejected: "مستبعد",
  doing: "قيد العمل",
  unclear: "غير واضح",
};

const col = (t: Table, re: RegExp, not?: RegExp) =>
  t.head.findIndex((h) => {
    const p = plain(h);
    return re.test(p) && !not?.test(p);
  });
const cell = (r: { cells: string[] }, i: number) => (i >= 0 ? (r.cells[i] ?? "").trim() : "");
const real = (s: string) => (/^[-–—\s]*$/.test(s) ? "" : s);
const sectionOf = (u: Head[]) => u.filter((h) => h.depth > 1).at(-1)?.text ?? u.at(-1)?.text ?? "";
const ONLY_WEIGHT = /^\**(عاليه|عالي|متوسطه|متوسط|منخفضه|منخفض|حرجه?|high|medium|low|critical)( جدا)?\**[.!]?$/;
const weigh = (s: string): 1 | 2 | 3 | undefined => {
  const p = plain(s);
  return /^(عاليه|عالي|high|حرج)|^\**عاليه/.test(p)
    ? 3
    : /^(متوسطه|متوسط|medium)/.test(p)
      ? 2
      : /^(منخفضه|منخفض|low)/.test(p)
        ? 1
        : undefined;
};

/** "أُغلق Q-007"، "وأُغلقت Q-011 وQ-012" */
const CLOSED = /(?:وأ|أ|و|)(?:ُ)?غلق(?:ت)?\s+((?:Q-?\d+(?:\s*\([^)]*\))?[\sو،,]*)+)/g;

/**
 * Questions live long: asked in one table, answered in another, closed in a sentence further down, sometimes opened again.
 * Every mention is collected in the order of the file, which is the order it happened in; the last one that says something about the state wins.
 */
export function questionsOf(docs: { path: string; p: Parsed }[], logs: { path: string; p: Parsed }[] = []): Question[] {
  const life = new Map<string, Mention[]>(),
    facts = new Map<string, Partial<Question>>(),
    order: string[] = [];
  const note = (id: string, m: Mention) => {
    let l = life.get(id);
    if (!l) {
      life.set(id, (l = []));
      order.push(id);
    }
    l.push(m);
  };
  const keep = (id: string, f: Partial<Question>) =>
    facts.set(id, { ...facts.get(id), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });

  for (const { path, p } of docs) {
    let date = dateIn(p.title),
      section = "";
    const known = new Set<string>();
    const tables = new Map(p.tables.map((t) => [t.line, t]));
    for (const b of p.blocks) {
      if (b.t.type === "heading") {
        const h = textOf(b.t);
        if ((b.t as Tokens.Heading).depth <= 2) {
          section = h;
          date = dateIn(h) ?? date;
        }
        continue;
      }
      const place: Place = { path, line: b.line, section };
      const table = b.t.type === "table" ? tables.get(b.line) : undefined;
      if (table) {
        const cId = [0, 1].find((i) => table.rows.some((r) => idCell(r.cells[i] ?? "").some((x) => /^Q/.test(x)))) ?? -1;
        if (cId < 0) continue;
        const cQ = col(table, /سوال|question|التحقق/),
          cA = col(table, /جواب|النتيجه|answer/, /سوال/),
          cS = col(table, /^الحاله|^حاله|status|state/),
          cW = col(table, /الاولويه|priority/),
          cEff = col(table, /لماذا|الاثر|السبب|الاهميه|impact|why|reason/, /مواضع/),
          cI = col(table, /الموقت|المطبق حاليا|القرار|interim|current/),
          cP = col(table, /مواضع|الصفحه|الصفحات|يظهر|where|page/);
        for (const r of table.rows) {
          const at = { ...place, line: r.line };
          for (const id of idCell(cell(r, cId))) {
            if (!/^Q/.test(id)) continue;
            known.add(id);
            // in "| السؤال | الجواب |" the first column holds the code and not the question
            const q = cQ === cId ? "" : real(cell(r, cQ)),
              said = real(cell(r, cS)),
              a = real(cell(r, cA)),
              pri = real(cell(r, cW)),
              eff = real(cell(r, cEff)),
              why = [eff, pri].find((x) => x && !ONLY_WEIGHT.test(plain(x)));
            // a question can carry its own ending: "(أُغلق 2026-01-15: …) النص"
            const own = /^\s*\(([^)]*)\)/.exec(q.replace(/\*\*/g, "")),
              inside = own ? stateOf(own[1]!) : undefined;
            const held = real(cell(r, cI)),
              ended = /^\s*\S*(اغلق|مغلق|closed)/.test(plain(held)) ? stateOf(held) : undefined;
            const state =
              stateOf(said) ??
              inside ??
              ended ??
              (a ? (/^(لا جواب|لم يجب|لا يوجد جواب|no answer)/.test(plain(a)) ? "open" : "closed") : q ? "open" : undefined);
            note(id, {
              place: at,
              date: dateIn(said) ?? date,
              text: a || q || said,
              state,
              said: said || (inside ? own![1] : ended ? held : undefined),
              kind: a ? "answered" : q ? "asked" : "mentioned",
            });
            keep(id, {
              ...(q ? { text: q, place: at } : {}),
              answer: a,
              interim: ended ? undefined : held,
              where: real(cell(r, cP)),
              why,
              weight: weigh(pri || eff),
            });
          }
        }
        continue;
      }
      // sentences: "أُغلق Q-007"، "**عالية:** Q-001، وQ-002"، "- **Q-003:** …"
      const lines = b.t.type === "list" ? (b.t as Tokens.List).items.map((i) => textOf(i.tokens)) : [textOf(b.t)];
      for (const l of lines) {
        const ids = idsWithRanges(l).filter((x) => /^Q/.test(x));
        if (!ids.length) continue;
        const w = /^(عالية|متوسطة|منخفضة|high|medium|low)\s*:/i.exec(l.trim());
        if (w) {
          ids.forEach((id) => keep(id, { weight: weigh(w[1]!) }));
          continue;
        }
        const head = /^\s*((?:Q-?\d+[\sو،,]*)+)\s*:/.exec(l);
        if (head) {
          for (const id of idsIn(head[1]!)) {
            const rest = l.slice(head[0].length).trim();
            note(id, {
              place,
              date: dateIn(l) ?? date,
              text: rest,
              state: stateOf(rest) ?? (/يبقى السؤال مفتوح|السؤال مفتوح/.test(l) ? "open" : undefined),
              kind: "mentioned",
            });
          }
          continue;
        }
        for (const m of l.matchAll(CLOSED))
          for (const id of idsIn(m[1]!))
            if (known.has(id) || life.has(id))
              note(id, { place, date: dateIn(l) ?? date, text: l, state: "closed", said: "أُغلق", kind: "mentioned" });
        // "دُمج Q-011 في Q-012": the first one lives on inside the second
        for (const m of l.matchAll(/دُ?مج(?:ت)?\s+(Q-?\d+)[^.؛\n]*?\s+في\s+((?:Q-?\d+[\sو،,]*)+)/g))
          if (life.has(m[1]!))
            note(m[1]!, {
              place,
              date: dateIn(l) ?? date,
              text: l,
              state: "closed",
              said: `دُمج في ${idsIn(m[2]!).join(" و")}`,
              kind: "mentioned",
            });
        if (/(?:لم يصل|لم يرد)\s[^.؛\n]{0,14}جواب|(?:تبقى|بقيت) على حالها/.test(l))
          for (const id of ids) if (life.has(id)) note(id, { place, date, text: l, state: "open", kind: "mentioned" });
      }
    }
  }
  // an assistant may close a question in the hand-over and forget the list: "وأُغلق Q-007"
  for (const { path, p } of logs) {
    let date = dateIn(path) ?? dateIn(p.title),
      section = "";
    for (const b of p.blocks) {
      if (b.t.type === "heading") {
        const h = textOf(b.t);
        if ((b.t as Tokens.Heading).depth <= 2) {
          section = h;
          date = dateIn(h) ?? date;
        }
        continue;
      }
      for (const l of b.t.type === "list" ? (b.t as Tokens.List).items.map((i) => textOf(i.tokens)) : [textOf(b.t)])
        for (const m of l.matchAll(CLOSED))
          for (const id of idsIn(m[1]!)) {
            const had = life.get(id),
              last = had?.at(-1),
              day = dateIn(l) ?? date;
            if (
              !had ||
              !day ||
              !last ||
              had.some((x) => x.state === "closed") ||
              (last.said && last.state === "open") ||
              (last.date ?? "") > day
            )
              continue;
            had.push({
              place: { path, line: b.line, section },
              date: day,
              text: l,
              state: "closed",
              said: "أُغلق في التسليم",
              kind: "mentioned",
            });
          }
    }
  }
  return order.map((id): Question => {
    const l = life.get(id)!,
      f = facts.get(id) ?? {},
      last = [...l].reverse().find((m) => m.state),
      latest = l.at(-1)!;
    // a later mention that says nothing clear about the state does not close or open anything: the reader decides
    const later = last ? l.slice(l.indexOf(last) + 1).find((m) => m.said) : undefined;
    return {
      id,
      text: f.text || l.find((m) => m.kind === "asked")?.text || latest.text,
      state: later ? "unclear" : (last?.state ?? "unclear"),
      said: later?.said ?? last?.said ?? "",
      weight: f.weight ?? 2,
      why: f.why,
      interim: f.interim,
      where: f.where,
      answer: f.answer,
      date: l[0]!.date,
      place: f.place ?? latest.place,
      life: l,
    };
  });
}

const NOT_DECISION = /^(Q|P\d\d-\d)/;
/** Decisions: rows with an identifier or a date, dated bullets under a heading about decisions, and one-file-per-decision records. */
export function decisionsOf(docs: { path: string; role: Role; p: Parsed }[]): Decision[] {
  const out = new Map<string, Decision>();
  let n = 0;
  const add = (d: Omit<Decision, "id"> & { id?: string }) => {
    const id = d.id || `${d.place.path}:${d.place.line}:${n++}`;
    const had = out.get(id);
    if (!had || (d.date ?? "") >= (had.date ?? "")) out.set(id, { ...d, id });
  };
  for (const { path, role, p } of docs) {
    const file = path.split("/").at(-1)!,
      byName: State | undefined = /reject/i.test(file)
        ? "rejected"
        : /propos/i.test(file)
          ? "proposed"
          : /approv/i.test(file)
            ? "approved"
            : undefined;
    if (role === "decisions" && /^\d{3,4}-/.test(file)) {
      const lines = p.blocks
          .slice(0, 6)
          .map((b) => textOf(b.t))
          .join("\n"),
        said = /status\s*:\s*([^\n]+)|الحاله\s*:\s*([^\n]+)/i.exec(plain(lines))?.[0]?.replace(/^[^:]*:\s*/, "") ?? "";
      const first = p.blocks.find((b) => b.t.type === "paragraph" && b.line > (p.heads.find((h) => h.depth === 2)?.line ?? 0));
      add({
        id: `ADR ${file.slice(0, 4)}`,
        text: p.title.replace(/^\d+\s*[—–:-]\s*/, ""),
        why: first ? textOf(first.t) : undefined,
        state: stateOf(said.split(/[(·]/)[0]!) ?? "unclear",
        said,
        date: dateIn(lines),
        place: { path, line: 1, section: "" },
        group: "سجلات القرار",
      });
      continue;
    }
    for (const t of p.tables) {
      const section = sectionOf(t.under),
        about = role === "decisions" || /قرار|decision/.test(plain(section));
      if (!about) continue;
      const named = col(t, /قرار|decision|الفكره|idea|المبدا/),
        cId =
          [0, 1].find(
            (i) => t.rows.length > 0 && t.rows.filter((r) => idCell(r.cells[i] ?? "").length === 1).length >= t.rows.length * 0.6,
          ) ?? -1;
      const cS = col(t, /^الحاله|^حاله|status|state/),
        cT = col(t, /تاريخ|date/);
      const cD =
        named >= 0 && named !== cId
          ? named
          : role === "decisions" && cId >= 0
            ? t.head.findIndex((_, i) => i !== cId && i !== cS && i !== cT)
            : -1;
      if (cD < 0) continue;
      const cY = col(t, /اثر|سبب|مصدر|why|reason|impact/);
      for (const r of t.rows) {
        const id = cell(r, cId),
          text = real(cell(r, cD));
        if (!text || (id && NOT_DECISION.test(id))) continue;
        const said = real(cell(r, cS));
        add({
          ...(idIn1(id) ? { id: idIn1(id) } : {}),
          text,
          said: said || (byName ? { rejected: "Rejected", proposed: "Proposed", approved: "Approved" }[byName as "approved"] : ""),
          state: stateOf(said) ?? byName ?? "unclear",
          why: real(cell(r, cY)) || undefined,
          date: dateIn(cell(r, cT)) ?? dateIn(said) ?? dateIn(section),
          place: { path, line: r.line, section },
          group: section || p.title,
        });
      }
    }
    // "- **2026-01-15 — قائمة قصيرة في الأعلى (معتمدة).** …"
    let section = "";
    for (const b of p.blocks) {
      if (b.t.type === "heading") {
        section = textOf(b.t);
        continue;
      }
      if (b.t.type !== "list" || !(role === "decisions" || /قرار|decision/.test(plain(section)))) continue;
      let line = b.line;
      for (const i of (b.t as Tokens.List).items) {
        const all = textOf(i.tokens),
          coded = role === "decisions" ? /^([A-Z]{1,5}-\d{1,4})\s*[·|:—–-]\s*/.exec(all) : null;
        if (coded) {
          const rest = all.slice(coded[0].length),
            d0 = dateIn(rest.slice(0, 12));
          add({
            id: coded[1]!,
            text: rest.replace(/^20\d{2}-\d{2}-\d{2}\s*[·|:—–-]?\s*/, ""),
            said: section.split("|")[0]!.trim(),
            state: stateOf(section) === "open" ? "unclear" : (stateOf(section) ?? byName ?? "unclear"),
            ...(d0 ? { date: d0 } : {}),
            place: { path, line, section },
            group: section,
          });
          line += (i.raw.match(/\n/g) ?? []).length;
          continue;
        }
        const bold = boldStart(i.tokens),
          date = bold && dateIn(bold.slice(0, 14));
        if (bold && date) {
          const text = bold
              .replace(date, "")
              .replace(/^[\s—–:-]+/, "")
              .replace(/[.:]$/, ""),
            par = /\(([^)]*)\)\s*$/.exec(text);
          add({
            text: par ? text.slice(0, par.index).trim() : text,
            said: par?.[1] ?? "",
            state: stateOf(par?.[1] ?? "") ?? (/معتمد|approved|اعتمد/.test(plain(par?.[1] ?? "")) ? "approved" : "unclear"),
            why: textOf(i.tokens).replace(bold, "").trim() || undefined,
            date,
            place: { path, line, section },
            group: section,
          });
        }
        line += (i.raw.match(/\n/g) ?? []).length;
      }
    }
  }
  return [...out.values()].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}
const idIn1 = (s: string) => {
  const x = idCell(s);
  return x.length === 1 ? x[0]! : "";
};
export function boldStart(ts: Token[]): string {
  const f = ts[0];
  if (!f) return "";
  const inner = "tokens" in f && Array.isArray(f.tokens) ? (f.tokens as Token[]) : ts;
  return inner[0]?.type === "strong" ? textOf(inner[0]) : "";
}

/** What is waiting to be done: rows of a backlog or a list of ideas, and task lists with ticks. */
export function worksOf(docs: { path: string; role: Role; p: Parsed }[]): Work[] {
  const out: Work[] = [];
  for (const { path, role, p } of docs) {
    if (role !== "work" && role !== "ideas") continue;
    for (const t of p.tables) {
      const section = sectionOf(t.under),
        cS = col(t, /^الحاله|^حاله|status|state/),
        cId = [0].find((i) => t.rows.filter((r) => idCell(r.cells[i] ?? "").length === 1).length >= t.rows.length * 0.6) ?? -1;
      if (cId < 0 && cS < 0) continue;
      const cT = t.head.findIndex((_, i) => i !== cId && i !== cS && !/تاريخ|date/.test(plain(t.head[i]!)));
      if (cT < 0) continue;
      for (const r of t.rows) {
        const text = real(cell(r, cT)),
          said = real(cell(r, cS));
        if (text)
          out.push({
            id: idIn1(cell(r, cId)) || `${path}:${r.line}`,
            text,
            said,
            state: stateOf(said) ?? (role === "ideas" ? "proposed" : "unclear"),
            place: { path, line: r.line, section },
            group: section || p.title,
          });
      }
    }
    let section = "";
    for (const b of p.blocks) {
      if (b.t.type === "heading") {
        section = textOf(b.t);
        continue;
      }
      if (b.t.type !== "list") continue;
      let line = b.line;
      for (const i of (b.t as Tokens.List).items) {
        if (i.task)
          out.push({
            id: `${path}:${line}`,
            text: textOf(i.tokens).trim(),
            said: i.checked ? "تم" : "",
            state: i.checked ? "closed" : "open",
            place: { path, line, section },
            group: section || p.title,
          });
        line += (i.raw.match(/\n/g) ?? []).length;
      }
    }
  }
  return out;
}
