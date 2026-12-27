import type { Written } from "../github/types";
import { GUIDE, POINTER } from "./notes";
import { HOME } from "./roles";

/** The first files of a new memory: small, plain, and in the shape that both assistants and this site read well. */
export function skeleton(name: string, about: string, day: string): Written[] {
  const line = about.trim() || "اكتب هنا فقرة قصيرة: ما هذا المشروع، ولمن، وما الذي يجب أن ينتهي إليه.";
  return [
    {
      path: "START_HERE.md",
      text: `# ${name}\n\n${line}\n\n## ترتيب القراءة\n1. [آخر تسليم](HANDOFF.md): أين توقف العمل، وما الخطوة التالية.\n2. [القرارات](DECISIONS.md): ما اعتُمد، ولماذا.\n3. [الأسئلة المفتوحة](OPEN_QUESTIONS.md): ما ينتظر جواب صاحب المشروع.\n4. [ملاحظات صاحب المشروع](${HOME}/README.md).\n`,
    },
    {
      path: "AGENTS.md",
      text: `# تعليمات المساعدين\n\n- ابدأ كل جلسة بقراءة [START_HERE.md](START_HERE.md).\n- سجّل كل قرار في [DECISIONS.md](DECISIONS.md) مع سببه وتاريخه، ولا تغيّر قرارًا معتمدًا دون إذن.\n- إذا احتجت جوابًا من صاحب المشروع فاكتب السؤال في [OPEN_QUESTIONS.md](OPEN_QUESTIONS.md)، وامضِ بقرار مؤقت واضح.\n- في نهاية كل جلسة أضف تسليمًا جديدًا في أول [HANDOFF.md](HANDOFF.md): ما أُنجز، وما بقي، والتالي.\n- لا تكتب في هذا المستودع كلمات مرور ولا مفاتيح.\n\n${POINTER}`,
    },
    { path: "CLAUDE.md", text: "@AGENTS.md\n" },
    {
      path: "HANDOFF.md",
      text: `# التسليم\n\n## ${day} | بداية المشروع\n\n- **ما أُنجز:** جُهزت ملفات الذاكرة.\n- **التالي:** كتابة وصف المشروع في START_HERE.md، ثم أول قرار في DECISIONS.md.\n`,
    },
    {
      path: "DECISIONS.md",
      text: `# سجل القرارات\n\n| ID | القرار | السبب | الحالة | التاريخ |\n|---|---|---|---|---|\n| D-001 | ذاكرة المشروع كلها في هذا المستودع | ليبدأ كل مساعد من المكان نفسه | معتمد | ${day} |\n`,
    },
    {
      path: "OPEN_QUESTIONS.md",
      text: "# الأسئلة المفتوحة\n\n| ID | السؤال | الأولوية | لماذا مهم | القرار المؤقت | مواضع التأثير | الحالة |\n|---|---|---|---|---|---|---|\n| Q-001 | ما أول نتيجة تريد أن تراها من هذا المشروع؟ | عالية | تحدد ترتيب العمل | يبدأ العمل بوصف المشروع وحده | كل الملفات | مفتوح |\n",
    },
    { path: `${HOME}/README.md`, text: GUIDE },
  ];
}
/** GitHub allows only these letters in a repository name. */
export const repoName = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
