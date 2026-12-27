import { brief } from "./board";
import { openNotes, pathIn, placesToStart, type Dossier } from "./dossier";
import { KIND, WHEN, type Note } from "./notes";

const rank = (n: Note) => ({ first: 0, normal: 1, later: 2 })[n.when];
const forNext = (d: Dossier) => openNotes(d).sort((a, b) => rank(a) - rank(b) || a.created.localeCompare(b.created));

/** The first message of a new session: where to look, what waits, and how to answer. Works with any assistant. */
export function startMessage(d: Dossier, name: string, wish = ""): string {
  const L: string[] = [],
    notes = forNext(d),
    away = d.desk.away;
  L.push(
    `المشروع: ${name}`,
    `المستودع: ${d.repo.full}`,
    ...(d.root ? [`المجلد: ${d.root}`] : []),
    `الفرع: ${d.branch}${d.branch !== d.repo.base ? ` (وليس ${d.repo.base})` : ""}`,
    "",
  );
  if (wish.trim()) L.push("المطلوب الآن:", wish.trim(), "");
  L.push(
    `ابدأ بقراءة: ${placesToStart(d)
      .map((x) => pathIn(d, x))
      .join("، ثم ")}`,
    "",
  );
  if (notes.length) {
    L.push(away ? "ملاحظاتي:" : `ملاحظاتي الجديدة في المجلد ${d.desk.folder}:`);
    for (const n of notes) {
      L.push(`- ${n.id} (${KIND[n.kind]}${n.when === "first" ? `، ${WHEN.first}` : n.when === "later" ? "، لاحقًا" : ""}): ${n.title}`);
      if (away) {
        if (n.quote) L.push(`  الاقتباس: ${n.quote}`);
        if (n.text && n.text !== n.title) L.push(`  ${n.text.replace(/\n/g, "\n  ")}`);
        for (const a of n.answers) L.push(`  ${a.id}: ${a.accept ? "يُعتمد القرار المؤقت" : ""}${a.accept && a.text ? ". " : ""}${a.text}`);
      }
    }
    if (!away) L.push("", "بعد تنفيذ كل ملاحظة غيّر حالتها واكتب ردك في ملفها تحت «رد Claude».");
    L.push("");
  }
  const b = brief(d.picks);
  if (b.length)
    L.push(
      away ? "المراجع البصرية التي اخترتها:" : `المراجع البصرية التي اخترتها في ${d.desk.folder}/references.md:`,
      ...b.map((x) => `- ${x}`),
      "",
    );
  return L.join("\n").trim() + "\n";
}

/** One note as a message, for the moment when it cannot be saved. */
export function noteMessage(
  n: Pick<Note, "kind" | "text" | "quote" | "about" | "answers" | "refs">,
  name: string,
  full: string,
  branch: string,
): string {
  const L = [`${KIND[n.kind]} على مشروع ${name}`, `المستودع: ${full}، الفرع: ${branch}`];
  if (n.about.length) L.push(`الموضوع: ${n.about.join("، ")}`);
  if (n.quote) L.push("", ...n.quote.split("\n").map((l) => `> ${l}`));
  if (n.text.trim()) L.push("", n.text.trim());
  for (const a of n.answers) L.push(`- ${a.id}: ${a.accept ? "يُعتمد القرار المؤقت" : ""}${a.accept && a.text ? ". " : ""}${a.text}`);
  if (n.refs.length) L.push("", `مراجع: ${n.refs.join("، ")}`);
  return L.join("\n") + "\n";
}
