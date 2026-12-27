import { plain } from "../words";

/** What a file is for. Read from its name first and its title second; the reader can say otherwise in the project's settings. */
export const ROLES = {
  start: "بداية القراءة",
  status: "الحالة",
  handoff: "التسليم والجلسات",
  questions: "الأسئلة",
  decisions: "القرارات",
  ideas: "الأفكار",
  work: "الأعمال",
  changes: "سجل التغييرات",
  rules: "تعليمات المساعدين",
  card: "بطاقة مرجع",
  note: "ملاحظاتك",
  record: "سجل",
  other: "ملف",
} as const;
export type Role = keyof typeof ROLES;

/** The one folder this site writes in. Everything else belongs to the assistants. */
export const HOME = "notes-to-claude";

export function roleOf(path: string, title = ""): Role {
  const p = path.toLowerCase(),
    f = p.split("/").at(-1)!,
    t = plain(title);
  if (p.startsWith(`${HOME}/`)) return "note";
  if (/(^|\/)(reference-cards?|cards)\//.test(p)) return "card";
  if (/^(agents|claude|gemini|copilot-instructions)\.md$/.test(f)) return "rules";
  if (/question|اسئله/.test(plain(f)) || /اسئله|open questions/.test(t)) return "questions";
  if (/(^|\/)(decisions?|adr)\//.test(p) || /decision|قرارات/.test(f)) return "decisions";
  if (/changelog|release_?notes|corrections|history\.md$/.test(f) && !/session/.test(f)) return "changes";
  if (/handoff|session|resume/.test(f) || /(^|\/)(handoffs?|sessions?)\//.test(p) || /^(اخر تسليم|سجل الجلسات)/.test(t)) return "handoff";
  if (/backlog|todo|tasks?\b|roadmap|checklist|master_plan|^plan\./.test(f)) return "work";
  if (/idea|inspiration|افكار/.test(plain(f)) || /^افكار/.test(t)) return "ideas";
  if (/status|progress|readiness|project_memory/.test(f) || /حاله المشروع|ذاكره المشروع/.test(t)) return "status";
  if (/^(start_here|start|readme)\.md$/.test(f)) return "start";
  return "other";
}
/** Files worth reading first, so a project opens before all of its files have arrived. */
export const urgency = (path: string): number => {
  const r = roleOf(path),
    deep = path.split("/").length;
  return (
    (
      {
        note: 0,
        handoff: 1,
        questions: 1,
        status: 2,
        start: 2,
        decisions: 3,
        rules: 3,
        work: 4,
        ideas: 4,
        card: 5,
        changes: 6,
        record: 7,
        other: 8,
      } satisfies Record<Role, number>
    )[r] *
      10 +
    deep
  );
};
