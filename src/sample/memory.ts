import { writeFront, type Data } from "../core/front";
import { drawn } from "./pictures";
import { daftar, marsa, type Made, type Row } from "./world";

/**
 * A made-up central memory: four projects, what was learned, and who works on it. Nothing here is real. The trial opens it, and the
 * walks through the built site are tested with it. When a record was made is told by the log alone: its first line that names it.
 */
interface Rec {
  path: string;
  data: Data;
  body: string;
  /** what stood there before the change of so many days ago */ was?: [back: number, data: Data][];
}
const recs = new Map<string, Rec>(),
  owner = { who: "owner" };
const rec = (folder: string, type: string, slug: string, title: string, data: Data = {}, body = "", was?: Rec["was"]) => {
  const id = `${type}-${slug}`,
    whole = /README\.md$/.test(folder) ? folder : `${folder}/${slug}.md`;
  recs.set(id, { path: whole, data: { id, type, title, ...data }, body, ...(was ? { was } : {}) });
  return id;
};
/** the owner said it, in these words */
const said = (quote: string, back: number): Data => ({ certainty: "confirmed", source: [{ ...owner, quote, date: `{${back}}` }] }),
  /** an assistant thinks so */ offered = (who: string, where = "", certainty = "proposed"): Data => ({
    certainty,
    source: [{ who: `agent-${who}`, ...(where ? { where } : {}) }],
  }),
  /** it was read somewhere */ read = (who: string, where = ""): Data => ({
    certainty: "confirmed",
    source: [{ who, ...(where ? { where } : {}) }],
  });
const K = "knowledge",
  M = "projects/marsa-2040",
  Y = "projects/yawmi",
  D = "projects/daftar",
  H = "projects/hadiqa";

/* ---- who works here ---- */
const agent = (slug: string, title: string, data: Data, body: string) =>
  rec(`agents/${slug}/README.md`, "agent", slug, title, { names: [title], ...data }, body);
agent(
  "claude",
  "Claude",
  { tool: "Claude Code", maker: "Anthropic", connects: "git", status: "registered", may: ["read", "write", "propose", "claim"] },
  "يعمل على كود «يومي» وتقرير «مرسى الواحة»، ويحدّث الذاكرة في نهاية كل جلسة.",
);
agent(
  "chatgpt",
  "ChatGPT",
  {
    tool: "ChatGPT مع موصّل GitHub",
    maker: "OpenAI",
    connects: "connector",
    status: "registered",
    may: ["read", "write", "propose", "claim"],
    projects: ["project-marsa-2040", "project-daftar"],
  },
  "يراجع الجداول والأرقام، ويكتب المسودات.",
);
agent(
  "codex",
  "Codex",
  { tool: "Codex", maker: "OpenAI", connects: "git", status: "registered", may: ["read", "write", "claim"], projects: ["project-yawmi"] },
  "يصلح الأخطاء الصغيرة في الكود.",
);
agent(
  "gemini",
  "Gemini",
  { tool: "Gemini", maker: "Google", connects: "copy", status: "registered", may: ["read"] },
  "يُعطى السياق نسخًا، ولا يكتب في الذاكرة.",
);
rec("profile/README.md", "profile", "owner", "ضيف", {
  about: "شخص متخيَّل يعمل على مخطط مدينة وتطبيق صغير، ويحب الصفحات الهادئة.",
  roles: ["مخطط", "صاحب تطبيق صغير"],
  languages: ["العربية", "الإنجليزية"],
  tools: ["QGIS", "Figma", "GitHub"],
});

/* ---- projects ---- */
const project = (slug: string, title: string, data: Data, body: string, was?: Rec["was"]) =>
  rec(`projects/${slug}/README.md`, "project", slug, title, data, body, was);
project(
  "marsa-2040",
  marsa.name,
  {
    about: "مخطط لمدينة ساحلية متخيَّلة: الحركة، والواجهة البحرية، والسكن، والماء.",
    goals: ["تقرير يفهمه غير المتخصص", "خرائط تُقرأ من نظرة واحدة"],
    status: "active",
    started: "{74}",
    stage: "كتابة الفصلين 4 و5",
    next: "رسم الشكل 5-2 بعد جواب Q-009، ثم تصدير نسخة PDF جديدة.",
    domain: ["domain-urban-planning", "domain-transport", "domain-gis", "domain-design", "domain-writing"],
    identity: "identity-marsa",
    repos: [{ full: "demo/raff", role: "مكتبة المراجع البصرية" }],
    progress: { done: 2, of: 5, what: "فصول" },
    sections: [
      { title: "التقرير", folder: "report" },
      { title: "النموذج", folder: "model" },
    ],
    color: marsa.color,
    order: 1,
  },
  "التقرير في `report/`، والقيم المعتمدة في [سجل القرارات](decisions/DECISIONS.md). ابدأ من [START_HERE.md](START_HERE.md).",
  [[9, { stage: "كتابة الفصل 3", next: "ترتيب الفصول، ثم كتابة الفصل 4.", progress: { done: 1, of: 5, what: "فصول" } }]],
);
project(
  "yawmi",
  "يومي",
  {
    about: "تطبيق يجمع مهام اليوم وعاداته في صفحة واحدة.",
    goals: ["يُفتح ويُغلق في أقل من دقيقة", "لا يعاقب من نسي"],
    status: "active",
    started: "{52}",
    stage: "النسخة 1.8 جاهزة للمراجعة",
    next: "تجربة صفحة الأسبوع على جوال حقيقي، ثم نشر النسخة 1.8.",
    domain: ["domain-programming", "domain-design"],
    identity: "identity-yawmi",
    repos: [{ full: "demo/yawmi", role: "كود التطبيق", branch: "main" }],
    color: "mint",
    order: 2,
  },
  "الكود في مستودعه، وهنا ما اتُفق عليه وما بقي.",
  [
    [0, { stage: "صفحة الأسبوع", next: "إنهاء التنقل بالسحب في صفحة الأسبوع." }],
    [6, { stage: "إصلاح التنبيهات", next: "صفحة الأسبوع." }],
  ],
);
project(
  "daftar",
  daftar.name,
  {
    about: "وصفات البيت بكتابة قصيرة.",
    status: "paused",
    started: "{90}",
    stage: "أول سبع وصفات",
    next: "اختيار وحدة المقادير.",
    domain: ["domain-writing"],
    color: daftar.color,
    order: 3,
  },
  "كل وصفة في ملف داخل `recipes/`.",
);
project(
  "hadiqa",
  "حديقة السطح",
  {
    about: "زراعة سطح البيت بأحواض خفيفة.",
    status: "idea",
    next: "معرفة ما يتحمله السطح من وزن.",
    color: "sand",
    order: 4,
  },
  "",
);

project(
  "maktaba",
  "فهرس المكتبة",
  {
    about: "فهرس لكتب البيت: أين كل كتاب، ومن استعاره.",
    status: "done",
    started: "{120}",
    ended: "{66}",
    stage: "سُجّلت الكتب كلها، 412 كتابًا",
    color: "lilac",
    order: 5,
  },
  "",
);

/* ---- rules ---- */
const rule = (folder: string, slug: string, title: string, kind: string, data: Data, body: string, was?: Rec["was"]) =>
  rec(`${folder}/rules`, "rule", slug, title, { kind, status: "approved", ...data }, body, was);
const DESIGN = `${K}/design`;
rule(
  DESIGN,
  "grid-eight",
  "المسافات من مضاعفات 8",
  "mandatory",
  {
    ...said("اجعل كل المسافات مضاعفات ثمانية", 44),
    outputs: ["app", "website"],
    topic: "spacing",
    value: "8",
    priority: 4,
    reason: "تتساوى المسافات دون قياسها في كل مرة.",
  },
  "المسافة بين عنصرين 8 أو 16 أو 24 أو 32. وما بداخل المجموعة أقرب إلى بعضه مما بين المجموعات.",
);
rule(
  DESIGN,
  "one-headline",
  "عنوان كبير واحد في الصفحة",
  "default",
  { ...said("العنوان الثاني يضعف الأول", 30), reason: "تعرف العين من أين تبدأ." },
  "يظهر الخط الكبير مرة واحدة في كل صفحة، وما بعده أصغر منه بوضوح.",
  [[12, { kind: "preference" }]],
);
rule(
  DESIGN,
  "contrast",
  "تباين النص مع خلفيته 4.5 إلى 1 على الأقل",
  "mandatory",
  { ...said("لا أريد نصًا رماديًا باهتًا", 44), links: ["resource-contrast-check"], reason: "يُقرأ النص تحت الشمس وعلى الشاشات الضعيفة." },
  "يُقاس التباين قبل اعتماد أي لون للنص، ومعه نص الأزرار ونص الصور.",
);
rule(
  DESIGN,
  "color-means",
  "كل لون له معنى واحد",
  "default",
  { ...said("إذا كان البرتقالي للتنبيه فلا أراه في مكان آخر", 30), links: ["pattern-one-color"] },
  "لون التنبيه للتنبيه وحده. وما لا معنى له يبقى رماديًا.",
);
rule(
  DESIGN,
  "latin-digits",
  "الأرقام لاتينية في كل الصفحات",
  "mandatory",
  { ...said("الأرقام 1 2 3 في كل مكان", 44), topic: "digits", value: "latin" },
  "تُكتب الأرقام 0 إلى 9 في الجداول والرسوم والنص والغلاف.",
);
rule(
  DESIGN,
  "legend-near",
  "مفتاح الخريطة بجانب ما يشرحه",
  "default",
  {
    ...said("تعبت وأنا أنتقل بين الخريطة ومفتاحها", 27),
    outputs: ["map"],
    domain: ["domain-design", "domain-gis"],
    links: ["lesson-far-legend"],
  },
  "يوضع المفتاح داخل الخريطة في أقرب فراغ، لا في صفحة أخرى.",
);
rule(
  DESIGN,
  "soft-motion",
  "حركة قصيرة وهادئة",
  "preference",
  { ...said("أحب الحركة إذا لم أنتظرها", 30), outputs: ["app", "website"] },
  "تنتهي الحركة في أقل من ثلث ثانية، ولا تتكرر وحدها.",
);
rule(
  DESIGN,
  "one-big-picture",
  "صورة كبيرة بدل أربع صغيرة",
  "preference",
  { ...said("صورة واحدة تكفي", 21), outputs: ["report", "slides"] },
  "تأخذ الصورة الرئيسة نصف الصفحة على الأقل.",
);
rule(DESIGN, "card-shadow", "ظل خفيف تحت البطاقات", "preference", { ...said("جرّب ظلًا خفيفًا", 44), status: "paused" }, "", [
  [12, { status: "approved" }],
]);
rule(
  DESIGN,
  "dark-first",
  "تبدأ الشاشات بالوضع الداكن",
  "preference",
  {
    ...offered("claude", "session-week-page", "inferred"),
    status: "proposed",
    outputs: ["app"],
    reason: "اخترت الوضع الداكن في آخر ثلاث صفحات.",
  },
  "يُصمم الوضع الداكن أولًا، ثم يُشتق منه الفاتح.",
);
rule(
  DESIGN,
  "name-on-line",
  "يُكتب اسم الخط على الخط نفسه",
  "default",
  {
    ...offered("claude", "showcase-reach-map"),
    status: "proposed",
    outputs: ["map", "chart"],
    links: ["pattern-fixed-angles"],
    reason: "يغني عن المفتاح في المخططات القليلة الخطوط.",
  },
  "يوضع الاسم على الخط بلونه إذا كانت الخطوط ستة أو أقل.",
);
const WRITING = `${K}/writing`;
rule(
  WRITING,
  "no-filler",
  "كل جملة تضيف معلومة",
  "mandatory",
  { ...said("احذف الجملة التي لا أخسر شيئًا بحذفها", 44) },
  "تُحذف المقدمات العامة والعبارات التي تصلح لأي موضوع.",
);
rule(
  WRITING,
  "result-first",
  "النتيجة في أول جملة",
  "default",
  { ...said("قل لي النتيجة ثم اشرح", 36), outputs: ["report", "text"] },
  "تبدأ الفقرة بما توصلت إليه، ثم السبب.",
);
rule(
  WRITING,
  "plain-arabic",
  "عربية فصيحة بسيطة",
  "preference",
  said("أريد كلامًا يفهمه الجميع", 36),
  "تُختار الكلمة الأقرب إلى كلام الناس.",
);
rule(
  WRITING,
  "number-source",
  "مع كل رقم مصدره وسنته",
  "mandatory",
  {
    ...said("لا تكتب رقمًا بلا مصدر", 38),
    outputs: ["report", "slides"],
    domain: ["domain-writing", "domain-data-analysis"],
    priority: 5,
  },
  "يُكتب المصدر تحت الجدول أو الشكل، ومعه السنة.",
);
const CODE = `${K}/programming`;
rule(
  CODE,
  "tests-first",
  "لا تُنشر نسخة قبل نجاح الاختبارات",
  "mandatory",
  { ...said("لا تنشر شيئًا لم يُختبر", 52), outputs: ["app", "website", "code"] },
  "تُشغّل كل الاختبارات قبل النشر، وتُكتب نتيجتها في سجل الجلسة.",
);
rule(CODE, "small-changes", "كل تعديل يفعل شيئًا واحدًا", "default", said("أريد أن أرجع عن شيء دون أن أخسر غيره", 52), "");
rule(
  CODE,
  "no-new-library",
  "لا تُضاف مكتبة قبل تجربة الحل دونها",
  "default",
  { ...said("كل مكتبة تكبر التطبيق", 40), links: ["resource-preact"] },
  "",
);
rule(
  CODE,
  "no-keys",
  "لا مفتاح ولا كلمة مرور داخل الكود",
  "mandatory",
  said("المفاتيح لا تدخل المستودع", 52),
  "تُقرأ من إعدادات البيئة، ولا تُكتب في الاختبارات أيضًا.",
);
const GIS = `${K}/gis`,
  DATA = `${K}/data-analysis`,
  FLOW = `${K}/workflow`,
  DECKS = `${K}/presentations`,
  MOVE = `${K}/transport`;
rule(
  GIS,
  "one-projection",
  "نظام إحداثيات واحد في المشروع",
  "mandatory",
  { ...said("طبقتان مزاحتان أفسدتا الخريطة", 31), links: ["lesson-shifted-layer"] },
  "تُحوّل كل طبقة إلى نظام المشروع عند إضافتها.",
);
rule(GIS, "layer-year", "اسم الطبقة يذكر سنة بياناتها", "default", said("لا أعرف أي نسخة هذه", 24), "مثل `roads_2038`.");
rule(DATA, "count-gaps", "تُحصى القيم الناقصة قبل حساب المتوسط", "default", said("كم حيًا بلا بيانات؟ قلها أولًا", 24), "");
rule(DECKS, "one-idea", "فكرة واحدة في الشريحة", "default", { ...said("شريحة واحدة، فكرة واحدة", 36), outputs: ["slides"] }, "");
rule(
  FLOW,
  "handoff",
  "كل جلسة تنتهي بتسليم",
  "mandatory",
  said("أريد أن أعرف أين توقفت دون أن أسأل", 52),
  "يُكتب ما تم، وما بقي، والخطوة التالية.",
);
rule(
  FLOW,
  "one-question",
  "سؤال واحد في كل مرة",
  "preference",
  said("لا ترسل لي عشرة أسئلة", 30),
  "ومع كل سؤال ما ستفعله إن لم يأتِ الجواب.",
);
rule(
  MOVE,
  "door-to-door",
  "زمن الرحلة من الباب إلى الباب",
  "default",
  { ...said("المشي والانتظار جزء من الرحلة", 38), links: ["note-walk-speed"] },
  "يشمل المشي إلى المحطة والانتظار فيها.",
);
rule(
  `${K}/principles`,
  "simple-first",
  "البساطة قبل كثرة الخيارات",
  "preference",
  said("إذا احتجت إلى شرح فهو ليس بسيطًا", 44),
  "يُعرض الخيار الأكثر استعمالًا، والبقية خطوة بعده.",
);
rule(
  M,
  "cover-digits",
  "أرقام الغلاف مشرقية",
  "mandatory",
  { ...said("على الغلاف اكتبها ٢٠٤٠", 13), topic: "digits", value: "eastern", section: "التقرير", outputs: ["report"] },
  "يُكتب عام المخطط على الغلاف بالأرقام المشرقية.",
);
rule(
  M,
  "map-scale",
  "خرائط الأحياء بمقياس 1:10000",
  "default",
  { ...said("أريد أن أقارن الخرائط ببعضها", 27), section: "التقرير", outputs: ["map"], links: ["rule-legend-near"] },
  "",
);
rule(
  Y,
  "yawmi-tests",
  "لا تُنشر نسخة يومي قبل نجاح الاختبارات",
  "mandatory",
  said("لا تنشر قبل الاختبارات", 37),
  "تُشغّل كل الاختبارات قبل النشر، وتُكتب نتيجتها في سجل الجلسة.",
);
rule(
  Y,
  "yawmi-freeze",
  "لا مزايا جديدة قبل نشر النسخة 1.8",
  "mandatory",
  { ...said("أغلق الباب حتى تخرج هذه النسخة", 3), until: "{-4}" },
  "",
);
rule(Y, "yawmi-short-buttons", "زر من كلمة أو كلمتين", "preference", { ...said("الأزرار الطويلة تربكني", 26), outputs: ["app"] }, "");
rec(
  `${M}/exceptions`,
  "exception",
  "cover-digits",
  "أرقام مشرقية على الغلاف وحده",
  {
    ...offered("claude", "session-waterfront"),
    rule: "rule-latin-digits",
    reason: "الغلاف لوحة لا جدول، ولا يُقارن فيه رقم برقم.",
    status: "proposed",
  },
  "",
);

/* ---- identities ---- */
const px = (value: number) => ({ $value: { value, unit: "px" } }),
  tokens = (color: Record<string, [string, string?]>, font: [string, string], sizes: number[], ms: number) =>
    JSON.stringify(
      {
        color: {
          $type: "color",
          ...Object.fromEntries(Object.entries(color).map(([k, [v, note]]) => [k, { $value: v, ...(note ? { $description: note } : {}) }])),
        },
        font: {
          $type: "fontFamily",
          title: { $value: font[0] },
          text: { $value: font[1] },
        },
        size: { $type: "dimension", ...Object.fromEntries(sizes.map((v, i) => [["small", "text", "title", "display"][i]!, px(v)])) },
        space: { $type: "dimension", near: px(8), group: px(24), section: px(64) },
        motion: { $type: "duration", quick: { $value: { value: ms, unit: "ms" } } },
      },
      null,
      2,
    ) + "\n";
const LOOKS = `${DESIGN}/identities`,
  identity = (slug: string, title: string, data: Data, body: string, was?: Rec["was"]) =>
    rec(`${LOOKS}/${slug}/README.md`, "identity", slug, title, { tokens: "tokens.json", ...data }, body, was);
identity(
  "yawmi",
  "هدوء الصباح",
  {
    ...said("هذه هي، اعتمدها", 19),
    status: "current",
    project: "project-yawmi",
    version: "2",
    based_on: "identity-yawmi-1",
    changes: ["خلفية داكنة بدل البيضاء", "لون واحد للتنبيه", "خط أخف في العناوين"],
    outputs: ["app"],
    good_for: ["تطبيقات تُفتح كل يوم", "قوائم قصيرة"],
    not_for: ["تقارير مطبوعة"],
    rating: 5,
    pictures: ["screen.svg"],
  },
  "بطاقة ملوّنة واحدة في كل صفحة، وما بعدها قائمة هادئة. لا يظهر الأحمر إلا عند الخطأ.\n\n## الحركة\n\nينزلق العنصر من مكانه، ولا يقفز.",
);
identity(
  "yawmi-1",
  "يومي، النسخة الأولى",
  {
    ...read("agent-claude", "demo/yawmi"),
    status: "previous",
    project: "project-yawmi",
    version: "1",
    outputs: ["app"],
    rating: 3,
  },
  "خلفية بيضاء وبطاقات بظل خفيف.",
  [[19, { status: "current" }]],
);
identity(
  "marsa",
  "أزرق المرسى",
  {
    ...said("هذا الأزرق يناسب البحر", 33),
    status: "current",
    project: "project-marsa-2040",
    version: "1",
    outputs: ["report", "map", "chart"],
    good_for: ["تقارير المدن", "خرائط بطبقات كثيرة"],
    not_for: ["تطبيقات الجوال"],
    rating: 4,
    pictures: ["swatch.svg", "sheet.svg"],
  },
  "خمسة ألوان بحرية، والبرتقالي للتنبيه وحده. تبدأ كل صفحة بصورة واسعة، ثم نص في أعمدة ضيقة.\n\n## الخرائط\n\nالماء أفتح من اليابسة، والطرق رمادية، والمسار المقصود وحده ملوّن.",
);
identity(
  "marsa-print",
  "أزرق المرسى للطباعة",
  {
    ...offered("claude", "session-waterfront"),
    status: "draft",
    project: "project-marsa-2040",
    based_on: "identity-marsa",
    changes: ["خلفية بيضاء خالصة", "أزرق أغمق حتى يظهر عند الطباعة"],
    outputs: ["report"],
  },
  "",
);

/* ---- patterns, and what was liked and disliked ---- */
const pattern = (slug: string, title: string, data: Data, body: string) => rec(`${DESIGN}/patterns`, "pattern", slug, title, data, body),
  shown = (slug: string, title: string, verdict: string, data: Data, was?: Rec["was"]) =>
    rec(`${DESIGN}/showcase`, "showcase", slug, title, { verdict, ...data }, "", was);
pattern(
  "fixed-angles",
  "خطوط بزوايا ثابتة",
  {
    ...said("هذا الأسلوب أفهمه من نظرة", 40),
    traits: ["زوايا 45 و90 فقط", "سماكة واحدة", "المحطات دوائر بيضاء"],
    good_for: ["مخططات النقل", "شرح التسلسل"],
    not_for: ["قياس المسافات"],
    pros: ["يُفهم بسرعة"],
    cons: ["لا يحفظ المسافات الحقيقية"],
    rating: 5,
    used_in: ["project-marsa-2040"],
    pictures: ["img/metro.svg"],
  },
  "تُبسّط الخطوط حتى تبقى الاتجاهات والمحطات وحدها.",
);
pattern(
  "one-color",
  "لون واحد بين الرمادي",
  {
    ...said("عيني تذهب إلى المهم", 30),
    traits: ["كل شيء رمادي", "لون واحد لما نتحدث عنه"],
    good_for: ["الرسوم البيانية", "القوائم الطويلة"],
    not_for: ["مقارنة خمس فئات"],
    rating: 5,
    used_in: ["project-marsa-2040", "project-yawmi"],
    pictures: ["img/bars.svg"],
  },
  "",
);
pattern(
  "quiet-list",
  "بطاقة واحدة وقائمة هادئة",
  {
    ...said("هكذا أريد كل صفحة", 19),
    traits: ["بطاقة رئيسة في الأعلى", "سطور بلا إطارات"],
    good_for: ["تطبيقات الجوال"],
    cons: ["لا تتسع لأكثر من مهمة رئيسة"],
    rating: 4,
    used_in: ["project-yawmi"],
    pictures: ["img/screen.svg"],
  },
  "",
);
pattern(
  "split-layers",
  "طبقات منفصلة رأسيًا",
  {
    ...read("agent-claude", "showcase-city-block"),
    traits: ["كل طبقة وحدها", "منظور ثابت"],
    good_for: ["شرح علاقة بين طبقات"],
    status: "maybe",
    pictures: ["img/layers.svg"],
  },
  "",
);
shown("week-page", "صفحة الأسبوع في يومي", "liked", {
  ...said("هادئة وواضحة، لا تغيّر فيها شيئًا", 0),
  kind: "app",
  project: "project-yawmi",
  date: "{0}",
  words: "هادئة وواضحة، لا تغيّر فيها شيئًا",
  rating: 5,
  reasons: ["بطاقة واحدة ملوّنة", "أيام الأسبوع في سطر واحد"],
  learned: ["يكفي لون واحد لليوم الحالي"],
  identity: "identity-yawmi",
  links: ["pattern-quiet-list"],
  pictures: ["img/week.svg"],
});
shown("reach-map", "خريطة الوصول من محطة السوق", "liked", {
  ...said("أفهمها دون مفتاح", 10),
  kind: "map",
  project: "project-marsa-2040",
  date: "{10}",
  words: "أفهمها دون مفتاح",
  rating: 4,
  reasons: ["تدرّج واحد من الغامق إلى الفاتح"],
  learned: ["التدرّج الواحد يغني عن مفتاح طويل"],
  identity: "identity-marsa",
  pictures: ["img/reach.svg"],
});
shown("one-bar", "ساعة الذروة بعمود واحد ملوّن", "liked", {
  ...said("الآن فهمت", 26),
  kind: "chart",
  project: "project-marsa-2040",
  date: "{26}",
  words: "الآن فهمت",
  rating: 5,
  reasons: ["يظهر المقصود قبل قراءة الأرقام"],
  links: ["pattern-one-color"],
  pictures: ["img/bars.svg"],
});
shown("rainbow-bars", "ساعات اليوم بألوان قوس قزح", "rejected", {
  ...said("ألوان كثيرة بلا معنى", 27),
  kind: "chart",
  project: "project-marsa-2040",
  date: "{27}",
  words: "ألوان كثيرة بلا معنى",
  rating: 1,
  reasons: ["لا يدل اللون على شيء"],
  problems: ["24 لونًا في رسم واحد", "لا يظهر أين الذروة"],
  learned: ["اللون يُستعمل عندما يحمل معنى"],
  instead: "عمود واحد ملوّن بين أعمدة رمادية",
  links: ["rule-color-means", "showcase-one-bar"],
  pictures: ["img/rainbow.svg"],
});
shown("crowded-slide", "شريحة بستة أشكال", "rejected", {
  ...said("لا أعرف أين أنظر", 36),
  kind: "slides",
  project: "project-marsa-2040",
  date: "{36}",
  words: "لا أعرف أين أنظر",
  rating: 1,
  problems: ["ستة أشكال في شريحة واحدة", "نص بحجم 9"],
  learned: ["كل شكل يحتاج إلى شريحته"],
  instead: "ثلاث شرائح، في كل واحدة شكل واحد",
  links: ["rule-one-idea"],
  pictures: ["img/crowded.svg"],
});
shown("cover-letter", "غلاف بحرف واحد", "liked", {
  ...said("جريء ويُعرف من بعيد", 21),
  kind: "report",
  date: "{21}",
  words: "جريء ويُعرف من بعيد",
  rating: 4,
  reasons: ["الحرف هو الصورة"],
  pictures: ["img/letter.svg"],
});
shown("city-block", "حي كامل بإسقاط متوازٍ", "mixed", {
  ...said("الرسم جميل والأسماء ناقصة", 16),
  kind: "scene",
  project: "project-marsa-2040",
  date: "{16}",
  words: "الرسم جميل والأسماء ناقصة",
  rating: 3,
  reasons: ["يحفظ المقاسات في كل مكان"],
  problems: ["لا أسماء على المباني"],
  pictures: ["img/block.svg"],
});

/* ---- what is known, what was learned, what helps ---- */
const note = (area: string, slug: string, title: string, kind: string, data: Data, body: string) =>
    rec(`${K}/${area}/notes`, "note", slug, title, { kind, status: "current", ...data }, body),
  lesson = (area: string, slug: string, title: string, data: Data, body = "") =>
    rec(`${K}/${area}/lessons`, "lesson", slug, title, { status: "current", ...data }, body),
  resource = (area: string, slug: string, title: string, kind: string, data: Data, body = "") =>
    rec(`${K}/${area}/resources`, "resource", slug, title, { kind, status: "current", ...data }, body);
note(
  "transport",
  "walk-speed",
  "سرعة المشي في الحساب 4.8 كم في الساعة",
  "fact",
  { ...read("agent-claude", "projects/marsa-2040/report/chapters/03-movement.md"), projects: ["project-marsa-2040"] },
  "تُستعمل في كل حسابات الوصول. ومن يحمل أمتعة أبطأ منها.",
);
note(
  "urban-planning",
  "near-station",
  "الكثافة تزيد كلما اقتربنا من المحطة",
  "principle",
  { ...said("قرب المحطة نبني أكثر", 33), links: ["rule-door-to-door"] },
  "أعلى كثافة في أول 400 متر، ثم تقل كل 200 متر.",
);
note(
  "urban-planning",
  "shade",
  "الظل قبل المقاعد",
  "principle",
  { ...said("لا أحد يجلس تحت الشمس", 14), projects: ["project-marsa-2040", "project-hadiqa"] },
  "يُرسم الظل في ساعة الظهيرة صيفًا، ثم توضع المقاعد داخله.",
);
note(
  "data-analysis",
  "median",
  "الوسيط أصدق من المتوسط عند وجود قيم شاذة",
  "method",
  read("agent-chatgpt", "session-tables"),
  "حي واحد بعيد يرفع المتوسط 6 دقائق، ولا يغيّر الوسيط.",
);
note("workflow", "session-way", "طريقة الجلسة: اقرأ، ثم نفّذ، ثم اختبر، ثم سلّم", "method", said("امش على هذا الترتيب", 52), "");
note("writing", "page-order", "ترتيب صفحة التقرير: النتيجة، ثم الشكل، ثم المصدر", "method", said("هكذا أقرأ", 36), "");
note("principles", "finish-one", "إنهاء مشروع قبل فتح آخر", "goal", said("لا أريد خمسة مشاريع مفتوحة", 20), "");
note("experience", "two-weeks", "تقدير الوقت يزيد إلى الضعف في أول تجربة", "experience", said("كل مرة أقول أسبوعًا وتصير أسبوعين", 26), "");
note("general", "paper-sizes", "ورقة A3 تساوي ورقتي A4", "fact", read("ISO 216"), "");
note(
  "programming",
  "small-page",
  "تُفتح الصفحة في أقل من ثانية إذا كانت أصغر من 200 كيلوبايت",
  "fact",
  read("agent-codex", "session-night"),
  "",
);
lesson("gis", "shifted-layer", "تُفحص الإحداثيات قبل الرسم لا بعده", {
  ...read("agent-claude", "projects/marsa-2040"),
  happened: "رُسمت 6 خرائط على طبقة مزاحة 40 مترًا.",
  avoid: "إضافة طبقة دون التأكد من نظام إحداثياتها.",
  outputs: ["map"],
  links: ["rule-one-projection"],
});
lesson("design", "far-legend", "المفتاح البعيد لا يُقرأ", {
  ...read("agent-claude", "showcase-crowded-slide"),
  happened: "وُضع المفتاح في آخر التقرير، فسأل القارئ عن كل لون.",
  avoid: "مفتاح في صفحة غير صفحة الخريطة.",
  outputs: ["map", "report"],
});
lesson("programming", "timezone", "يُحفظ الوقت مع منطقته الزمنية", {
  ...read("agent-claude", "issue-double-alerts"),
  happened: "تكررت التنبيهات بعد تغيير المنطقة الزمنية.",
  avoid: "حفظ الساعة وحدها دون المنطقة.",
  outputs: ["app", "code"],
});
lesson("presentations", "small-type", "النص الأصغر من 18 لا يُقرأ على العارض", {
  ...said("من آخر القاعة لم أقرأ شيئًا", 36),
  happened: "عُرضت شرائح بنص حجمه 9.",
  avoid: "نص أصغر من 18 في الشرائح.",
  outputs: ["slides"],
});
lesson("data-analysis", "two-sources", "لا يُجمع رقمان من مصدرين مختلفين", {
  ...read("agent-chatgpt", "session-tables"),
  happened: "جُمع عدد المحطات من ملفين لكل منهما تعريف مختلف للمحطة.",
  avoid: "الجمع قبل قراءة تعريف كل مصدر.",
});
lesson("experience", "ask-early", "السؤال المبكر أرخص من إعادة الرسم", {
  ...said("لو سألتني قبلها لاختصرنا يومين", 21),
  happened: "أُعيد رسم 3 أشكال بعد تغيير طول الممشى.",
  avoid: "البدء برسم يعتمد على قيمة لم تُعتمد.",
});
resource("design", "contrast-check", "حاسبة التباين", "tool", {
  ...read("agent-claude"),
  url: "https://webaim.org/resources/contrastchecker/",
  rating: 5,
});
resource("programming", "preact", "Preact", "library", {
  ...read("agent-claude"),
  url: "https://preactjs.com",
  license: "MIT",
  projects: ["project-yawmi"],
});
resource("programming", "mdn", "MDN", "site", { ...read("agent-codex"), url: "https://developer.mozilla.org" });
resource("gis", "qgis", "QGIS", "tool", {
  ...said("أعمل عليه كل يوم", 31),
  url: "https://qgis.org",
  license: "GPL",
  projects: ["project-marsa-2040"],
});
resource("transport", "gtfs", "GTFS، صيغة جداول النقل العام", "site", { ...read("agent-chatgpt"), url: "https://gtfs.org" });
resource(
  "data-analysis",
  "tidy-data",
  "Tidy Data",
  "study",
  { ...read("Hadley Wickham"), url: "https://www.jstatsoft.org/article/view/v059i10" },
  "كل متغير في عمود، وكل قياس في سطر.",
);
resource(
  "writing",
  "prompt-edit",
  "مراجعة فقرة دون تغيير معناها",
  "prompt",
  {
    ...said("هذا الطلب يعطيني ما أريد", 24),
    rating: 5,
    prompt: "راجع الفقرة التالية. ابدأ بالنتيجة، واحذف كل جملة لا تضيف معلومة، ولا تغيّر أي رقم. ثم اكتب في سطر واحد ما الذي حذفته ولماذا.",
  },
  "",
);
resource(
  "presentations",
  "three-column",
  "صفحة بثلاثة أعمدة",
  "template",
  { ...read("demo/raff"), rating: 4 },
  "صورة واسعة، ثم نص قصير في أعمدة.",
);
resource(
  "workflow",
  "release-steps",
  "خطوات نشر نسخة",
  "workflow",
  { ...read("agent-claude", "projects/yawmi"), projects: ["project-yawmi"] },
  "1. شغّل كل الاختبارات.\n2. اكتب ما تغيّر في ثلاثة أسطر.\n3. احفظ نقطة رجوع.\n4. انشر، ثم افتح التطبيق على الجوال.",
);
resource("tools", "git", "Git", "tool", { ...read("agent-claude"), url: "https://git-scm.com" });
resource("tools", "figma", "Figma", "tool", { ...said("التصميم كله هنا", 44), url: "https://www.figma.com" });

/* ---- work ---- */
const task = (home: string, slug: string, title: string, status: string, data: Data, body = "", was?: Rec["was"]) =>
    rec(`${home}/tasks`, "task", slug, title, { status, ...data }, body, was),
  decision = (home: string, slug: string, title: string, status: string, data: Data, body: string, was?: Rec["was"]) =>
    rec(`${home}/decisions`, "decision", slug, title, { status, ...data }, body, was),
  question = (home: string, slug: string, title: string, data: Data, was?: Rec["was"]) =>
    rec(`${home}/questions`, "question", slug, title, { status: "open", ...data }, "", was),
  idea = (home: string, slug: string, title: string, status: string, data: Data, body = "") =>
    rec(`${home}/ideas`, "idea", slug, title, { status, ...data }, body),
  issue = (home: string, slug: string, title: string, status: string, data: Data, body = "", was?: Rec["was"]) =>
    rec(`${home}/issues`, "issue", slug, title, { status, ...data }, body, was);
task(
  Y,
  "week-phone",
  "تجربة صفحة الأسبوع على جوال حقيقي",
  "claimed",
  {
    when: "now",
    priority: "high",
    claimed_by: "agent-claude",
    claimed_at: "{0@9}",
    claim_until: "{-1@9}",
    session: "session-phone",
    links: ["showcase-week-page"],
  },
  "تُجرّب باللمس، وبخط النظام الكبير، وبلا اتصال.",
  [[0, { status: "open", claimed_by: "", claimed_at: "", claim_until: "", session: "" }]],
);
task(
  Y,
  "publish-18",
  "نشر النسخة 1.8",
  "open",
  {
    when: "now",
    priority: "high",
    for: "agent-claude",
    sensitive: true,
    ok: "asked",
    links: ["resource-release-steps", "rule-tests-first"],
  },
  "النشر يصل إلى كل من يستعمل التطبيق، ولذلك ينتظر موافقتك.",
);
task(Y, "week-drag", "ترتيب المهام بالسحب", "review", {
  when: "now",
  claimed_by: "agent-claude",
  session: "session-drag",
  result: "يُسحب العنصر باللمس وبالفأرة، ومعه 14 اختبارًا جديدًا.",
  done_at: "{1}",
});
task(Y, "backup", "نسخ احتياطي تلقائي", "open", { when: "next", for: "agent-codex" });
task(Y, "search-days", "البحث في الأيام السابقة", "open", { when: "later", priority: "low" });
task(Y, "night-mode", "الوضع الليلي", "done", {
  claimed_by: "agent-codex",
  session: "session-night",
  result: "يتبع إعداد الجهاز، ويمكن تثبيته.",
  done_at: "{37}",
});
task(
  M,
  "figure-5-2",
  "رسم الشكل 5-2: كثافة السكن",
  "blocked",
  { when: "now", priority: "high", for: "agent-claude", why_blocked: "ينتظر جواب Q-009 عن الكثافة قرب المحطات.", section: "التقرير" },
  "ثلاثة أنماط للسكن بجانب بعضها، وبمقياس واحد.",
);
task(M, "tables-4", "مراجعة جداول الفصل 4", "open", { when: "now", for: "agent-chatgpt", section: "التقرير" }, "تُقارن بملفات `data/`.");
task(M, "winter-shade", "خريطة الظل شتاءً", "open", { when: "later", priority: "low", section: "التقرير" });
task(M, "chapter-3", "كتابة الفصل 3: الحركة", "done", {
  claimed_by: "agent-claude",
  session: "session-chapters",
  result: "report/chapters/03-movement.md",
  done_at: "{9}",
});
decision(
  Y,
  "red-errors",
  "الأحمر للأخطاء وحدها",
  "applied",
  {
    ...said("المهمة المتأخرة ليست خطأ", 44),
    code: "DD-004",
    decided: "{44}",
    reason: "حتى لا تبدو المهام المتأخرة عقابًا.",
    links: ["rule-color-means"],
  },
  "لا يُستعمل الأحمر إلا عندما يفشل شيء.",
);
decision(
  Y,
  "big-number",
  "رقم كبير واحد في كل صفحة",
  "applied",
  { ...said("نعم، واحد يكفي", 30), code: "DD-005", decided: "{30}", reason: "الرقم الثاني يضعف الأول." },
  "",
);
decision(
  Y,
  "hidden-buttons",
  "تختفي الأزرار الثانوية حتى يُفتح العنصر",
  "applied",
  {
    ...said("القائمة أهدأ هكذا", 12),
    code: "DD-006",
    decided: "{12}",
    reason: "تبقى القائمة هادئة.",
    alternatives: [{ what: "أيقونات صغيرة في كل سطر", why: "زحام لا يُستعمل إلا نادرًا" }],
  },
  "",
);
decision(
  Y,
  "bottom-bar",
  "شريط سفلي بخمسة أقسام في الجوال",
  "proposed",
  {
    ...offered("claude", "session-alerts"),
    code: "DD-007",
    reason: "يصل الإبهام إلى كل قسم.",
    alternatives: [{ what: "قائمة جانبية", why: "تحتاج إلى يدين" }],
  },
  "",
);
decision(
  Y,
  "no-streaks",
  "عدّاد الأيام المتتالية",
  "rejected",
  { ...said("لا أريد أن أشعر بالذنب", 19), decided: "{19}", reason: "يعاقب من نسي يومًا واحدًا." },
  "كان المقترح أن يعدّ التطبيق الأيام المتتالية لكل عادة.",
);
decision(
  D,
  "short-steps",
  "كل خطوة في سطر واحد",
  "applied",
  { ...said("أقرأ وأنا أطبخ", 48), decided: "{48}", reason: "تُقرأ الوصفة واليدان مشغولتان." },
  "",
);
question(Y, "yawmi-share", "هل تُشارك القائمة برابط أم بدعوة؟", {
  ...offered("claude", "idea-share-list"),
  priority: "high",
  why: "الرابط أسهل، والدعوة تمنع من لا تعرفه.",
  interim: "لا مشاركة في النسخة 1.8.",
  options: ["رابط", "دعوة"],
  links: ["idea-share-list"],
});
question(
  Y,
  "week-start",
  "ما أول يوم في الأسبوع؟",
  {
    ...offered("claude", "session-week-page"),
    certainty: "confirmed",
    status: "answered",
    answer: "الأحد",
    answered: "{2}",
    interim: "الأحد",
  },
  [[2, { status: "open", answer: "", answered: "", certainty: "proposed" }]],
);
question(D, "units", "هل تُكتب المقادير بالكوب أم بالغرام؟", {
  ...offered("chatgpt", "session-winter"),
  why: "الغرام أدق، والكوب أسرع.",
  interim: "الاثنان معًا.",
  options: ["بالكوب", "بالغرام", "الاثنان معًا"],
});
question(H, "roof-weight", "كم يتحمل السطح من وزن؟", {
  ...offered("claude"),
  priority: "high",
  why: "منه يُعرف حجم الأحواض ونوع التربة.",
  interim: "أحواض خفيفة لا تزيد على 60 كجم في المتر.",
});
idea(Y, "share-list", "مشاركة قائمة مع شخص آخر", "new", { ...said("لو أشارك قائمة المشتريات", 8) }, "قائمة واحدة، يراها اثنان ويعدّلانها.");
idea(
  Y,
  "one-hand",
  "وضع اليد الواحدة",
  "approved",
  { ...said("نعم، بعد هذه النسخة", 5), links: ["decision-bottom-bar"] },
  "كل الأزرار في النصف السفلي.",
);
idea(D, "bread", "فصل للخبز", "new", offered("chatgpt", "session-winter"));
idea(D, "servings", "مقادير حسب عدد الأشخاص", "approved", said("مفيدة عند الضيوف", 36));
idea(
  H,
  "rain",
  "جمع ماء المطر للري",
  "new",
  { ...said("المطر قليل، لكن لا نضيعه", 7), projects: ["project-marsa-2040"], links: ["note-shade"] },
  "خزان صغير عند أخفض نقطة في السطح.",
);
idea(
  M,
  "night-boats",
  "قوارب نقل ليلية بين المرسيين",
  "kept",
  { ...said("إذا وصلنا للحلول خلنا نسويها", 6), when: "مرحلة الحلول", then: "do" },
  "خط قصير بعد غروب الشمس، بدل طريق جديد.",
);
idea(H, "night-light", "إضاءة خافتة للممر", "kept", { ...said("ذكّرني بها عند اختيار الأحواض", 4), when: "اختيار الأحواض", then: "remind" });
idea(
  "knowledge/general",
  "walk-app",
  "تطبيق لمسارات المشي",
  "kept",
  said("تطبيق جديد أبدأ به بعد يومي", 3),
  "يقترح مسارًا مظللًا حسب الساعة والطقس.",
);
issue(
  Y,
  "double-alerts",
  "تتكرر التنبيهات بعد السفر",
  "solved",
  {
    ...read("agent-claude", "session-alerts"),
    cause: "حُفظت الساعة دون منطقتها الزمنية.",
    fix: "يُحفظ الوقت مع المنطقة، وتُحذف التنبيهات القديمة قبل إضافة الجديدة.",
    lesson: "lesson-timezone",
    agent: "agent-claude",
  },
  "",
  [[6, { status: "open", cause: "", fix: "", lesson: "" }]],
);
issue(Y, "slow-first-open", "أول فتح بطيء على الأجهزة القديمة", "open", {
  ...read("agent-codex", "session-night"),
  agent: "agent-codex",
  cause: "لم يُعرف بعد.",
});

/* ---- sessions, handoffs, and what the owner thought of the work ---- */
const /** the hours of today have to lie before now, and the source sees to that */ at = (back: number, hour: string) =>
    back ? `{${back}}T${hour}:00Z` : `{0@${Number(hour.slice(0, 2)) + 3}}`,
  session = (home: string, slug: string, title: string, who: string, back: number, hours: [string, string?], data: Data) =>
    rec(`${home}/sessions`, "session", slug, title, {
      agent: `agent-${who}`,
      status: hours[1] ? "closed" : "open",
      started: at(back, hours[0]),
      ...(hours[1] ? { ended: at(back, hours[1]) } : {}),
      ...data,
    });
session(Y, "phone", "تجربة صفحة الأسبوع على الجوال", "claude", 0, ["05:10"], {
  read: ["project-yawmi", "rule-yawmi-freeze", "rule-tests-first"],
  tasks: ["task-week-phone"],
});
session(Y, "week-page", "صفحة الأسبوع: التنقل بالسحب", "claude", 0, ["03:20", "04:00"], {
  read: ["rule-grid-eight", "rule-soft-motion", "identity-yawmi"],
  applied: ["rule-grid-eight", "rule-soft-motion", "rule-tests-first"],
  did: ["التنقل بين الأيام بالسحب", "212 اختبارًا، كلها ناجحة"],
  left: ["التجربة على جوال حقيقي"],
  next: ["نشر النسخة 1.8 بعد موافقتك"],
});
session(Y, "drag", "ترتيب المهام بالسحب", "claude", 1, ["15:00", "18:40"], {
  read: ["rule-one-headline", "rule-small-changes"],
  applied: ["rule-small-changes"],
  tasks: ["task-week-drag"],
  did: ["السحب باللمس وبالفأرة", "14 اختبارًا جديدًا"],
  next: ["صفحة الأسبوع"],
});
session(Y, "alerts", "إصلاح التنبيهات المتكررة", "claude", 6, ["12:00", "14:10"], {
  read: ["rule-tests-first"],
  applied: ["rule-tests-first", "rule-handoff"],
  did: ["لم تعد التنبيهات تتكرر", "كُتب الدرس"],
  next: ["صفحة الأسبوع"],
});
session(Y, "night", "الوضع الليلي", "codex", 37, ["11:00", "15:00"], {
  read: ["rule-contrast"],
  applied: ["rule-contrast"],
  tasks: ["task-night-mode"],
  did: ["الوضع الليلي في كل الصفحات"],
  left: ["أول فتح بطيء على الأجهزة القديمة"],
});
session(M, "waterfront", "الواجهة البحرية: خريطة الممشى", "claude", 1, ["17:00", "19:10"], {
  read: ["rule-legend-near", "rule-number-source", "identity-marsa"],
  applied: ["rule-legend-near", "rule-number-source"],
  did: ["خريطة الممشى في الشكل 4-3", "تصحيح الطول إلى 6.4 كم في ثلاثة أشكال"],
  left: ["الشكل 5-2"],
  next: ["رسم الشكل 5-2 بعد جواب Q-009"],
});
session(M, "tables", "مراجعة جداول الفصل 3", "chatgpt", 4, ["14:00", "15:30"], {
  read: ["rule-number-source", "rule-count-gaps"],
  applied: ["rule-number-source"],
  did: ["مقارنة ستة جداول بملفاتها", "تصحيح رقمين"],
  left: ["جداول الفصل 4"],
});
session(M, "chapters", "كتابة الفصل 3 وترتيب الفصول", "claude", 9, ["13:00", "17:00"], {
  read: ["rule-result-first", "rule-no-filler"],
  applied: ["rule-result-first"],
  tasks: ["task-chapter-3"],
  did: ["الفصل 3 كاملًا", "ترتيب الفصول حسب D-012"],
  next: ["كتابة الفصل 4"],
});
session(D, "winter", "وصفات الشتاء", "chatgpt", 33, ["17:00", "18:20"], {
  read: ["rule-plain-arabic"],
  did: ["أربع وصفات"],
  left: ["وحدة المقادير"],
});
rec(
  `${M}/handoffs`,
  "handoff",
  "tables-4",
  "جداول الفصل 4 تنتظر المراجعة",
  {
    from: "agent-claude",
    to: "agent-chatgpt",
    task: "task-tables-4",
    session: "session-waterfront",
    status: "waiting",
    did: ["الجداول الثلاثة مكتوبة"],
    left: ["مقارنتها بملفات data"],
    beware: ["طول الممشى 6.4 كم لا 7.1"],
  },
  "",
);
rec(
  `${Y}/handoffs`,
  "handoff",
  "slow-open",
  "بطء أول فتح",
  {
    from: "agent-codex",
    to: "agent-claude",
    session: "session-night",
    status: "accepted",
    accepted_by: "agent-claude",
    accepted_at: "{15@15}",
    did: ["قياس وقت الفتح"],
    left: ["معرفة السبب على الأجهزة القديمة"],
  },
  "",
);
rec(
  "agents/claude/reviews",
  "review",
  "week-page",
  "صفحة الأسبوع",
  { agent: "agent-claude", verdict: "good", rating: 5, about: "session-week-page", date: "{0}" },
  "هادئة وواضحة. لا تغيّر فيها شيئًا.",
);
rec(
  "agents/chatgpt/reviews",
  "review",
  "tables",
  "مراجعة الجداول",
  { agent: "agent-chatgpt", verdict: "changes", rating: 3, about: "session-tables", date: "{3}" },
  "التصحيح سليم، لكن مصدر الرقمين غير مكتوب.",
);
rec(
  "inbox",
  "inbox",
  "oven",
  "فرن أصغر لوصفات الخبز",
  { status: "new", source: [owner] },
  "الوصفات تفترض فرنًا كبيرًا. نضيف وقتًا للفرن الصغير؟",
);
rec(
  "inbox",
  "inbox",
  "legend",
  "خط أخف لأسماء الأحياء",
  { status: "new", source: [owner] },
  "أسماء الأحياء أثقل من أسماء الشوارع في الخرائط الأخيرة.",
);

const recipes: Record<string, string> = {
  "lentil-soup":
    "# شوربة العدس\n\nتكفي أربعة أشخاص، وتحتاج إلى 35 دقيقة.\n\n- كوب عدس أحمر (190 غ)\n- بصلة، وجزرة\n- ملعقة صغيرة كمون\n- 5 أكواب ماء\n\n1. حمّر البصلة حتى تصفر.\n2. أضف الجزرة والعدس والكمون.\n3. أضف الماء واتركه 25 دقيقة.\n4. اخلطه وقدّمه مع الليمون.",
  "date-cake":
    "# كعكة التمر\n\nتكفي ثمانية أشخاص، وتحتاج إلى 50 دقيقة.\n\n- كوب ونصف تمر منزوع النوى (225 غ)\n- كوبا طحين (240 غ)\n- 3 بيضات\n\n1. انقع التمر في ماء ساخن 10 دقائق.\n2. اخلطه مع البيض.\n3. أضف الطحين.\n4. اخبزه 35 دقيقة على حرارة 180.",
  "rice-vegetables":
    "# أرز بالخضار\n\nيكفي ثلاثة أشخاص.\n\n- كوب أرز (200 غ)\n- كوب خضار مقطعة\n- كوب وثلاثة أرباع ماء\n\n1. حمّر الخضار 5 دقائق.\n2. أضف الأرز والماء.\n3. غطّه 18 دقيقة على نار هادئة.",
  "mint-tea": "# شاي بالنعناع\n\n1. اغل الماء.\n2. أضف الشاي واتركه 3 دقائق.\n3. أضف النعناع بعد إطفاء النار.",
};
const bad = {
  rainbow: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 300" width="840" height="600"><rect width="420" height="300" fill="#fff"/>${Array.from(
    { length: 24 },
    (_, i) => {
      const h = 30 + 170 * Math.exp(-(((i - 7.5) / 2.6) ** 2)) + 190 * Math.exp(-(((i - 17) / 3.2) ** 2));
      return `<rect x="${22 + i * 16}" y="${Math.round(262 - h)}" width="13" height="${Math.round(h)}" fill="hsl(${i * 15} 90% 55%)" stroke="#222"/>`;
    },
  ).join("")}</svg>`,
  crowded: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 270" width="960" height="540"><rect width="480" height="270" fill="#F3F1EA"/>${Array.from(
    { length: 6 },
    (_, i) => {
      const x = 14 + (i % 3) * 154,
        y = 40 + Math.floor(i / 3) * 112;
      return `<rect x="${x}" y="${y}" width="144" height="102" fill="#fff" stroke="#B9B4A7"/>${Array.from({ length: 9 }, (_, k) => `<rect x="${x + 10 + k * 14}" y="${y + 74 - ((k * (i + 3)) % 7) * 8}" width="9" height="${8 + ((k * (i + 3)) % 7) * 8}" fill="${["#C2410C", "#0F766E", "#4338CA", "#B45309", "#BE185D", "#15803D"][(i + k) % 6]}"/>`).join("")}<rect x="${x + 10}" y="${y + 88}" width="118" height="3" fill="#8B877C"/><rect x="${x + 10}" y="${y + 94}" width="90" height="3" fill="#B9B4A7"/>`;
    },
  ).join("")}<rect x="14" y="14" width="300" height="12" fill="#3F3D37"/></svg>`,
};

/* ---- when it happened ---- */
const C = "Claude",
  G = "ChatGPT",
  X = "Codex",
  ME = "ضيف",
  /** the records of a folder, by the beginning of their path */ all = (at: string, not: string[] = []) =>
    [...recs].flatMap(([id, r]) => (r.path.startsWith(at) && !not.includes(id) ? [`@${id}`] : []));
const LOG: Row[] = [
  [0, 9, C, "بدء جلسة: تجربة صفحة الأسبوع على الجوال", "@session-phone", "@task-week-phone"],
  [0, 8, ME, "أعجبتني صفحة الأسبوع", "@showcase-week-page", "@review-week-page"],
  [
    0,
    7,
    C,
    "تسليم الجلسة: صفحة الأسبوع والخطوة التالية",
    "@session-week-page",
    "@project-yawmi",
    "@task-publish-18",
    "@task-week-phone",
    "@rule-dark-first",
  ],
  [
    1,
    22,
    C,
    "تسليم الجلسة: الواجهة البحرية والخطوة التالية",
    `${M}/report/HANDOFF.md`,
    "@session-waterfront",
    "@handoff-tables-4",
    "@task-tables-4",
    "@task-figure-5-2",
    "@exception-cover-digits",
    "@identity-marsa-print",
  ],
  [1, 21, C, "ترتيب المهام بالسحب", "@session-drag", "@task-week-drag"],
  [1, 20, C, "تصحيح طول الممشى إلى 6.4 كم في ثلاثة أشكال", `${M}/report/chapters/04-waterfront.md`, `${M}/report/CORRECTIONS.md`],
  [2, 21, ME, "الأسبوع يبدأ يوم الأحد", "@question-week-start"],
  [2, 19, ME, "فكرتان للوارد", "@inbox-oven", "@inbox-legend"],
  [2, 17, C, "صفحة الأسبوع: أول نسخة، وسؤال عن بدايته", "@question-week-start"],
  [3, 21, ME, "فكرة تطبيق لمسارات المشي", "@idea-walk-app"],
  [3, 20, ME, "لا مزايا جديدة قبل النسخة 1.8", "@rule-yawmi-freeze", "@review-tables"],
  [4, 20, ME, "فكرة إضاءة الممر", "@idea-night-light"],
  [
    4,
    18,
    G,
    "مراجعة جداول الفصل 3 وتصحيح رقمين",
    "@session-tables",
    `${M}/report/chapters/03-movement.md`,
    `${M}/report/CORRECTIONS.md`,
    "@note-median",
    "@lesson-two-sources",
  ],
  [5, 21, ME, "اعتماد فكرة وضع اليد الواحدة", "@idea-one-hand"],
  [6, 20, ME, "فكرة القوارب الليلية", "@idea-night-boats"],
  [
    6,
    17,
    C,
    "إصلاح تكرار التنبيهات",
    "@session-alerts",
    "@issue-double-alerts",
    "@lesson-timezone",
    "@decision-bottom-bar",
    "@project-yawmi",
  ],
  [7, 22, ME, "فكرة عن ماء المطر", "@idea-rain"],
  [7, 9, ME, "التنبيهات تتكرر بعد السفر", "@issue-double-alerts"],
  [8, 20, ME, "فكرة مشاركة القائمة", "@idea-share-list", "@question-yawmi-share"],
  [
    9,
    20,
    C,
    "كتابة الفصل 3 واعتماد ترتيب الفصول",
    "@session-chapters",
    "@task-chapter-3",
    "@project-marsa-2040",
    `${M}/decisions/DECISIONS.md`,
    `${M}/report/PLAN.md`,
    "@task-winter-shade",
  ],
  [10, 15, C, "خريطة الوصول من محطة السوق", "@showcase-reach-map", "@rule-name-on-line"],
  [12, 13, ME, "ترقية قاعدة العنوان الواحد وإيقاف ظل البطاقات", "@rule-one-headline", "@rule-card-shadow", "@decision-hidden-buttons"],
  [13, 19, ME, "أرقام الغلاف مشرقية", "@rule-cover-digits"],
  [14, 11, ME, "الظل قبل المقاعد", "@note-shade"],
  [15, 15, C, "استلام مشكلة بطء الفتح من Codex", "@handoff-slow-open"],
  [16, 14, C, "حي كامل بإسقاط متوازٍ", "@showcase-city-block", "@pattern-split-layers"],
  [18, 12, ME, "مشروع جديد: حديقة السطح", "@project-hadiqa", "@question-roof-weight"],
  [19, 11, C, "هوية جديدة ليومي: هدوء الصباح", "@identity-yawmi", "@identity-yawmi-1", "@pattern-quiet-list", "@decision-no-streaks"],
  [20, 9, ME, "هدف: إنهاء مشروع قبل فتح آخر", "@note-finish-one"],
  [21, 16, C, "درس عن السؤال المبكر", "@lesson-ask-early", "@rule-one-big-picture", "@showcase-cover-letter"],
  [
    24,
    18,
    G,
    "قواعد البيانات والطبقات",
    "@rule-layer-year",
    "@rule-count-gaps",
    "@resource-prompt-edit",
    "@resource-tidy-data",
    "@resource-gtfs",
  ],
  [
    26,
    16,
    C,
    "رسم الذروة بعمود واحد ملوّن",
    "@showcase-one-bar",
    "@note-two-weeks",
    "@rule-yawmi-short-buttons",
    "@task-search-days",
    "@task-backup",
  ],
  [27, 16, C, "توحيد مقياس الخرائط ومكان المفتاح", "@rule-map-scale", "@rule-legend-near", "@lesson-far-legend", "@showcase-rainbow-bars"],
  [
    30,
    18,
    ME,
    "تفضيلات الشكل والحركة",
    "@rule-one-headline",
    "@rule-color-means",
    "@rule-soft-motion",
    "@rule-one-question",
    "@pattern-one-color",
    "@decision-big-number",
  ],
  [31, 20, C, "درس الطبقة المزاحة", "@lesson-shifted-layer", "@rule-one-projection", "@resource-qgis"],
  [
    33,
    21,
    G,
    "إضافة وصفات الشتاء",
    "@session-winter",
    ...Object.keys(recipes).map((r) => `${D}/recipes/${r}.md`),
    "@question-units",
    "@idea-bread",
  ],
  [33, 13, C, "هوية المرسى", "@identity-marsa", "@note-near-station"],
  [
    36,
    19,
    ME,
    "قواعد الكتابة والعرض",
    "@rule-result-first",
    "@rule-plain-arabic",
    "@rule-one-idea",
    "@note-page-order",
    "@lesson-small-type",
    "@showcase-crowded-slide",
    "@idea-servings",
    "@resource-three-column",
  ],
  [
    37,
    18,
    X,
    "الوضع الليلي",
    "@session-night",
    "@task-night-mode",
    "@issue-slow-first-open",
    "@note-small-page",
    "@resource-mdn",
    "@rule-yawmi-tests",
  ],
  [38, 19, C, "تعريف زمن الوصول", "@rule-door-to-door", "@note-walk-speed", "@rule-number-source"],
  [
    40,
    12,
    C,
    "أسلوب الخطوط ذات الزوايا الثابتة",
    "@pattern-fixed-angles",
    "@rule-no-new-library",
    "@resource-preact",
    "@resource-contrast-check",
  ],
  [42, 10, C, "نقل ذاكرة مرسى الواحة", "@project-marsa-2040", `${M}/START_HERE.md`],
  [
    44,
    20,
    ME,
    "أول قواعد التصميم",
    "@rule-grid-eight",
    "@rule-contrast",
    "@rule-latin-digits",
    "@rule-card-shadow",
    "@rule-no-filler",
    "@rule-simple-first",
    "@decision-red-errors",
    "@resource-figma",
  ],
  [48, 13, C, "نقل دفتر الوصفات", "@project-daftar", "@decision-short-steps"],
  [50, 11, C, "نقل ذاكرة يومي", "@project-yawmi", "@identity-yawmi-1"],
  [
    52,
    14,
    ME,
    "قواعد العمل الأولى",
    "@rule-tests-first",
    "@rule-small-changes",
    "@rule-no-keys",
    "@rule-handoff",
    "@note-session-way",
    "@resource-release-steps",
    "@note-paper-sizes",
    "@resource-git",
  ],
  [53, 17, C, "نقل فهرس المكتبة بعد انتهائه", "@project-maktaba"],
  [54, 10, C, "تسجيل الوكلاء", ...all("agents/", ["review-week-page", "review-tables"]), "@profile-owner"],
];
/** The memory as files, on top of the files every memory begins with. */
export function memoryOf(starter: Record<string, string>): Made {
  const docs: Record<string, string> = { ...starter },
    past: NonNullable<Made["past"]> = {},
    // a date that stands alone needs no quotes
    written = (d: Data, body: string) => writeFront(d, body).replace(/"(\{-?\d+(?:@\d+)?\})"/g, "$1"),
    at = (f: string) => {
      const r = f.startsWith("@") ? recs.get(f.slice(1)) : undefined;
      if (f.startsWith("@") && !r) throw new Error(`the log names ${f}, and there is no such record`);
      return r?.path ?? f;
    },
    log = [...LOG.map(([back, hour, who, title, ...f]): Row => [back, hour, who, title, ...f.map(at)]), START],
    born: Record<string, number> = {},
    under = (root: string, m: Made) => Object.fromEntries(Object.entries(m.docs).map(([p, t]) => [`${root}/${p}`, t]));
  Object.assign(docs, under(M, marsa));
  for (const [r, text] of Object.entries(recipes)) docs[`${D}/recipes/${r}.md`] = text;
  // how the work on the code went, day by day
  const code = (slug: string, repo: string, days: [back: number, n: number][]) => {
    docs[`projects/${slug}/activity.json`] =
      `${JSON.stringify({ repos: { [repo]: Object.fromEntries(days.map(([d, n]) => [`{${d}}`, n])) } }, null, 2)}\n`;
  };
  code("yawmi", "yawmi-app", [
    [52, 3],
    [49, 2],
    [41, 1],
    [37, 6],
    [30, 2],
    [21, 9],
    [20, 14],
    [19, 17],
    [18, 12],
    [17, 8],
    [12, 2],
    [6, 5],
    [2, 4],
    [1, 3],
  ]);
  code("maktaba", "book-shelf", [
    [118, 6],
    [117, 11],
    [116, 13],
    [115, 7],
    [101, 2],
    [84, 3],
    [70, 4],
    [67, 2],
  ]);
  docs["system/memory.json"] =
    `${JSON.stringify({ ...JSON.parse(starter["system/memory.json"] ?? "{}"), name: "ذاكرة تجريبية", owners: [ME] }, null, 2)}\n`;
  docs[`${LOOKS}/yawmi/tokens.json`] = tokens(
    {
      ground: ["#101418"],
      lift: ["#1B2229"],
      ink: ["#F3F5F7"],
      soft: ["#A9B4BF"],
      today: ["#7BE0B8", "اليوم الحالي وحده"],
      alert: ["#FFB35C", "ما ينتظر"],
    },
    ["Vazirmatn Light", "Vazirmatn"],
    [15, 17, 28, 52],
    240,
  );
  docs[`${LOOKS}/yawmi-1/tokens.json`] = tokens(
    { ground: ["#FFFFFF"], ink: ["#20242A"], accent: ["#2F6FED"], alert: ["#E5484D"] },
    ["Cairo", "Cairo"],
    [13, 15, 22, 34],
    320,
  );
  docs[`${LOOKS}/marsa/tokens.json`] = tokens(
    { deep: ["#0B3C49"], sea: ["#16697A"], shallow: ["#489FB5"], foam: ["#82C0CC"], sand: ["#EDE7E3"], alert: ["#FFA62B", "التنبيه وحده"] },
    ["Reem Kufi", "Vazirmatn"],
    [11, 13, 24, 60],
    300,
  );
  docs[`${LOOKS}/marsa-print/tokens.json`] = tokens(
    { deep: ["#062B35"], sea: ["#0F5160"], paper: ["#FFFFFF"], alert: ["#D97706"] },
    ["Reem Kufi", "Vazirmatn"],
    [10, 12, 22, 54],
    300,
  );
  for (const r of recs.values()) {
    const when = log.filter((l) => l.includes(r.path)).map((l) => l[0]),
      first = Math.max(...when),
      last = Math.min(...when);
    if (!when.length) throw new Error(`the log does not say when ${r.path} was made`);
    const dates = { created: `{${first}}`, ...(last < first ? { updated: `{${last}}` } : {}) };
    docs[r.path] = written({ ...r.data, ...dates }, r.body);
    born[r.path] = first;
    // each earlier state is what came after it with some values as they were
    let now: Data = r.data;
    for (const [back, was] of [...(r.was ?? [])].sort((a, b) => a[0] - b[0])) {
      now = { ...now, ...was };
      (past[r.path] ??= []).push([back, written({ ...now, created: `{${first}}` }, r.body)]);
    }
  }
  return {
    full: "demo/memory",
    name: "ذاكرة تجريبية",
    about: "ذاكرة متخيَّلة للتجربة",
    secret: true,
    base: "main",
    branch: "main",
    color: "violet",
    docs,
    past,
    born,
    pictures: {
      [`${DESIGN}/patterns/img/metro.svg`]: drawn.metro,
      [`${DESIGN}/patterns/img/bars.svg`]: drawn.bars,
      [`${DESIGN}/patterns/img/screen.svg`]: drawn.screen,
      [`${DESIGN}/patterns/img/layers.svg`]: drawn.layers,
      [`${DESIGN}/showcase/img/week.svg`]: drawn.screen,
      [`${DESIGN}/showcase/img/reach.svg`]: drawn.reach,
      [`${DESIGN}/showcase/img/bars.svg`]: drawn.bars,
      [`${DESIGN}/showcase/img/letter.svg`]: drawn.letter,
      [`${DESIGN}/showcase/img/block.svg`]: drawn.block,
      [`${DESIGN}/showcase/img/rainbow.svg`]: bad.rainbow,
      [`${DESIGN}/showcase/img/crowded.svg`]: bad.crowded,
      [`${LOOKS}/yawmi/screen.svg`]: drawn.screen,
      [`${LOOKS}/marsa/swatch.svg`]: drawn.swatch,
      [`${LOOKS}/marsa/sheet.svg`]: drawn.sheet,
    },
    fill: marsa.fill.map(([dir, n, ext, kb]) => [`${M}/${dir}`, n, ext === "png" ? "svg" : ext, kb]),
    log,
  };
}
const START: Row = [56, 9, C, "إنشاء الذاكرة", "README.md", "AGENTS.md", "START_HERE.md", "system/memory.json"];
