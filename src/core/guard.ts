import { readFront } from "./front";
import { readRecord, str, strings, type Half, type Memory, type Origin } from "./memory";
import { secretsIn } from "./health";
import { bodyField } from "./schema";

/**
 * What an assistant may change by itself, checked on every change after it was made. GitHub gives a key to a whole repository and not to
 * a folder of it, so this cannot stop a change from being written; it makes sure that none goes by unseen.
 */
export interface Touch {
  path: string;
  from?: string;
  kind: "added" | "changed" | "removed" | "renamed";
  before?: string | undefined;
  after?: string | undefined;
}
export interface Breach {
  path: string;
  what: "agent" | "path" | "protected" | "gone" | "owner" | "quote" | "id" | "head" | "secret";
  text: string;
}
/** Files that say how the memory itself works, and who the owner is. */
export const PROTECTED = [/^system\//, /^\.github\//, /^(?:AGENTS|CLAUDE|START_HERE|README)\.md$/, /^profile\//];
/** Ends that follow from the work itself and need nobody's yes. */
const FREE = new Set(["done", "ended", "solved", "old"]);
const says = (r: Half | undefined): Origin[] => (r?.source ?? []).filter((s) => s.who === "owner");
const inside = (path: string, folders: string[]) => folders.some((f) => path === f || path.startsWith(`${f.replace(/\/+$/, "")}/`));

export function breaches(m: Memory, touches: Touch[], who: string, message: string): Breach[] {
  const out: Breach[] = [],
    say = (path: string, what: Breach["what"], text: string) => out.push({ path, what, text }),
    half = (path: string, text: string | undefined) => (text === undefined ? undefined : readRecord({ path, sha: "", text }, m.schemas));
  for (const t of touches) {
    if (t.after === undefined) continue;
    const old = new Set(secretsIn(t.before ?? "").map((x) => x.kind));
    for (const x of secretsIn(t.after)) if (!old.has(x.kind)) say(t.path, "secret", `السطر ${x.line} فيه ما يشبه ${x.kind}`);
    const h = /\.md$/i.test(t.path) ? readFront(t.after) : undefined;
    if (h?.errors.length && /^(id|type):/m.test(t.after.slice(0, 600))) say(t.path, "head", `بيانات الملف لا تُقرأ: ${h.errors[0]}`);
    const a = half(t.from ?? t.path, t.before),
      b = half(t.path, t.after);
    if (a?.id && b && a.id !== b.id && !strings(b.data.aliases).includes(a.id))
      say(t.path, "id", `تغيّر المعرّف من ${a.id} إلى ${b.id || "لا شيء"}. المعرّفات ثابتة`);
  }
  if (who === "owner") return out;
  const agent = m.records.get(who),
    ok = /^Owner-OK:[ \t]*(\S.*)$/im.test(message),
    joins = touches.some(
      (t) => t.kind === "added" && /^agents\/[^/]+\/README\.md$/.test(t.path) && half(t.path, t.after)?.type === "agent",
    );
  if (!agent || agent.type !== "agent") {
    if (!joins) say("", "agent", "التعديل لا يحمل توقيع وكيل مسجل. أضف السطر Agent: agent-<name> إلى رسالة التعديل");
  } else {
    if (agent.status !== "registered") say("", "agent", `${agent.title} موقوف`);
    const may = strings(agent.data.may);
    if (may.length && !may.includes("write") && touches.length) say("", "agent", `${agent.title} غير مسموح له بالكتابة`);
  }
  const folders = strings(agent?.data.paths);
  for (const t of touches) {
    const a = half(t.from ?? t.path, t.before),
      b = half(t.path, t.after),
      paths = t.from ? [t.from, t.path] : [t.path];
    if (folders.length && !paths.every((p) => inside(p, folders))) say(t.path, "path", `خارج المجلدات المسموحة له (${folders.join("، ")})`);
    if (!ok && paths.some((p) => PROTECTED.some((re) => re.test(p))))
      say(t.path, "protected", "ملف محمي. يحتاج موافقة صاحب الذاكرة: Owner-OK: <كلامه> في رسالة التعديل");
    if (!ok && t.kind === "removed" && a?.id) say(t.path, "gone", `حُذف السجل ${a.id}. السجلات تُؤرشف ولا تُحذف`);
    if (!b?.id || !t.after) continue;
    const s = m.schemas.get(b.type),
      mine = s?.["x-owner"] ?? [],
      main = bodyField(s),
      value = (h: Half | undefined, k: string) =>
        k === main ? (h?.body ?? "") : JSON.stringify(h?.data[k] ?? s?.properties?.[k]?.default ?? ""),
      fresh = !a?.id,
      started = (h: Half | undefined) => !h || h.status === String(s?.properties?.status?.default ?? "");
    // what the owner decides: nothing of it changes on a record that already stands, and a new one begins as an offer
    const moved = mine.filter((k) => {
      if (value(a, k) === value(b, k)) return false;
      if (k === "status" && FREE.has(b.status)) return false;
      // a step that can be undone may be taken before the owner has said yes, as long as it says so
      if (k === "status" && b.status === "applied" && ["", "proposed"].includes(a?.status ?? "")) return false;
      if (b.type === "agent") return !fresh || (k === "may" && strings(b.data.may).includes("close"));
      return k === "status" || !started(a) || !started(b) || !s?.properties?.status;
    });
    const more = says(b).length > says(a).length;
    if (moved.length && !more && !ok)
      say(
        t.path,
        "owner",
        `${b.title || b.id}: ${moved.map((k) => s?.properties?.[k]?.title ?? k).join(" و")} لا يقررها إلا صاحب الذاكرة. اكتبه مقترحًا، أو أضف إلى source كلامه كما قاله`,
      );
    // his words, or the written place that holds his direction: something a reader can check
    if (more && says(b).some((x) => !str(x.quote) && !str(x.where)))
      say(t.path, "quote", `${b.title || b.id}: منسوب إلى صاحب الذاكرة بلا نص كلامه (quote) ولا المكان المكتوب فيه (where)`);
  }
  return out;
}
