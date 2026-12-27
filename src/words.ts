/** Arabic counting, dates and spelling. One place, so every page says the same thing the same way. */

export interface Noun {
  one: string;
  two: string;
  few: string;
  many: string;
  other: string;
}

export const N = {
  edit: { one: "تعديل واحد", two: "تعديلان", few: "تعديلات", many: "تعديلًا", other: "تعديل" },
  question: { one: "سؤال واحد", two: "سؤالان", few: "أسئلة", many: "سؤالًا", other: "سؤال" },
  answer: { one: "جواب واحد", two: "جوابان", few: "أجوبة", many: "جوابًا", other: "جواب" },
  proposal: { one: "مقترح واحد", two: "مقترحان", few: "مقترحات", many: "مقترحًا", other: "مقترح" },
  decision: { one: "قرار واحد", two: "قراران", few: "قرارات", many: "قرارًا", other: "قرار" },
  note: { one: "ملاحظة واحدة", two: "ملاحظتان", few: "ملاحظات", many: "ملاحظة", other: "ملاحظة" },
  reply: { one: "رد واحد", two: "ردّان", few: "ردود", many: "ردًّا", other: "رد" },
  project: { one: "مشروع واحد", two: "مشروعان", few: "مشاريع", many: "مشروعًا", other: "مشروع" },
  file: { one: "ملف واحد", two: "ملفان", few: "ملفات", many: "ملفًا", other: "ملف" },
  reference: { one: "مرجع واحد", two: "مرجعان", few: "مراجع", many: "مرجعًا", other: "مرجع" },
  day: { one: "يوم واحد", two: "يومان", few: "أيام", many: "يومًا", other: "يوم" },
  link: { one: "رابط واحد", two: "رابطان", few: "روابط", many: "رابطًا", other: "رابط" },
  result: { one: "نتيجة واحدة", two: "نتيجتان", few: "نتائج", many: "نتيجة", other: "نتيجة" },
  picture: { one: "صورة واحدة", two: "صورتان", few: "صور", many: "صورة", other: "صورة" },
  item: { one: "بند واحد", two: "بندان", few: "بنود", many: "بندًا", other: "بند" },
  folder: { one: "مجلد واحد", two: "مجلدان", few: "مجلدات", many: "مجلدًا", other: "مجلد" },
  pick: { one: "اختيار واحد", two: "اختياران", few: "اختيارات", many: "اختيارًا", other: "اختيار" },
  line: { one: "سطر واحد", two: "سطران", few: "أسطر", many: "سطرًا", other: "سطر" },
  orbit: { one: "مدار واحد", two: "مداران", few: "مدارات", many: "مدارًا", other: "مدار" },
  minute: { one: "دقيقة واحدة", two: "دقيقتان", few: "دقائق", many: "دقيقة", other: "دقيقة" },
  area: { one: "مجال واحد", two: "مجالان", few: "مجالات", many: "مجالًا", other: "مجال" },
  agent: { one: "وكيل واحد", two: "وكيلان", few: "وكلاء", many: "وكيلًا", other: "وكيل" },
  task: { one: "مهمة واحدة", two: "مهمتان", few: "مهام", many: "مهمة", other: "مهمة" },
  rule: { one: "قاعدة واحدة", two: "قاعدتان", few: "قواعد", many: "قاعدة", other: "قاعدة" },
  session: { one: "جلسة واحدة", two: "جلستان", few: "جلسات", many: "جلسة", other: "جلسة" },
  record: { one: "سجل واحد", two: "سجلان", few: "سجلات", many: "سجلًا", other: "سجل" },
  thing: { one: "شيء واحد", two: "شيئان", few: "أشياء", many: "شيئًا", other: "شيء" },
  info: { one: "معلومة واحدة", two: "معلومتان", few: "معلومات", many: "معلومة", other: "معلومة" },
  work: { one: "عمل واحد", two: "عملان", few: "أعمال", many: "عملًا", other: "عمل" },
  field: { one: "حقل واحد", two: "حقلان", few: "حقول", many: "حقلًا", other: "حقل" },
  idea: { one: "فكرة واحدة", two: "فكرتان", few: "أفكار", many: "فكرة", other: "فكرة" },
  year: { one: "سنة واحدة", two: "سنتان", few: "سنوات", many: "سنة", other: "سنة" },
  month: { one: "شهر واحد", two: "شهران", few: "أشهر", many: "شهرًا", other: "شهر" },
} satisfies Record<string, Noun>;

/** 1 سؤال واحد، 2 سؤالان، 3 أسئلة، 11 سؤالًا، 100 سؤال */
export function count(n: number, w: Noun): string {
  if (n === 1) return w.one;
  if (n === 2) return w.two;
  const r = n % 100;
  const form = r >= 3 && r <= 10 ? w.few : r >= 11 ? w.many : w.other;
  return `${num(n)} ${form}`;
}
/** After a preposition (منذ، بعد، من): the dual takes ين. */
export const countOf = (n: number, w: Noun) => (n === 2 ? w.two.replace(/ان$/, "ين") : count(n, w));
/** What a verb acts on (راجع، احفظ، افتح): سؤالًا واحدًا، سؤالين. */
export const countObj = (n: number, w: Noun) => (n === 1 && !w.one.endsWith("ة") ? `${w.many} واحدًا` : countOf(n, w));

/** «أضف قرارًا»، «أضف نمطًا تصميميًا»، «أضف جلسة عمل»: the name of a kind after a verb. */
export function objOf(name: string): string {
  const words = name.split(" "),
    acc = (w: string) => (/^ال|[ةىاًٌٍ]$/.test(w) ? w : /(?:اء|أ)$/.test(w) ? `${w}ً` : `${w}ًا`);
  // a noun after a word that ends in ة belongs to it, and only an adjective would follow it in its form
  return /ة$/.test(words[0]!) ? name : words.map(acc).join(" ");
}
/** A number that waits for the reader, without the noun that stands beside it: «واحدة تنتظرك»، «12 تنتظرك». */
export const waitWord = (n: number, her: boolean) =>
  n === 1
    ? her
      ? "واحدة تنتظرك"
      : "واحد ينتظرك"
    : n === 2
      ? her
        ? "اثنتان تنتظرانك"
        : "اثنان ينتظرانك"
      : `${num(n)} ${her || (n % 100 >= 3 && n % 100 <= 10) ? "تنتظرك" : "ينتظرك"}`;

const nf = new Intl.NumberFormat("en-US");
export const num = (n: number) => nf.format(n);

const LOCALE = "ar-u-ca-gregory-nu-latn";
const dMonth = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long" });
const dYear = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric" });
const dWeek = new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
const dTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

const at0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** Whole calendar days between two moments in the reader's own time zone. */
export const daysBetween = (a: Date, b: Date) => Math.round((at0(b) - at0(a)) / 86_400_000);
/** A plain date (2026-12-25) is a local day, never midnight in London. */
export function toDate(v: string | number | Date): Date {
  if (v instanceof Date) return v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-").map(Number);
    return new Date(y!, m! - 1, d!);
  }
  return new Date(v);
}
export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const isoMinute = (d: Date) => `${isoDay(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function day(v: string | number | Date, now = new Date()): string {
  const d = toDate(v);
  return d.getFullYear() === now.getFullYear() ? dMonth.format(d) : dYear.format(d);
}
export const fullDay = (v: string | number | Date) => {
  const d = toDate(v);
  return `${dWeek.format(d)}، ${dYear.format(d)}`;
};
export const time = (v: string | number | Date) => dTime.format(toDate(v));

/** قبل 5 دقائق، أمس، الثلاثاء، 23 ديسمبر. A value without an hour never claims one. */
export function ago(v: string | number | Date, now = new Date()): string {
  const d = toDate(v),
    plain = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const days = daysBetween(d, now),
    min = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (!plain) {
    if (min < 1 && min > -5) return "الآن";
    if (min >= 1 && min < 60) return `قبل ${countOf(min, { one: "دقيقة", two: "دقيقتان", few: "دقائق", many: "دقيقة", other: "دقيقة" })}`;
    if (min >= 60 && days === 0) {
      const h = Math.floor(min / 60);
      return `قبل ${countOf(h, { one: "ساعة", two: "ساعتان", few: "ساعات", many: "ساعة", other: "ساعة" })}`;
    }
  }
  if (days === 0) return "اليوم";
  if (days === 1) return "أمس";
  if (days === 2) return "قبل يومين";
  if (days > 2 && days < 7) return dWeek.format(d);
  return day(d, now);
}

/** The shortest true answer for a narrow column: 14:05 today, أمس, 23 ديسمبر. */
export function short(v: string | number | Date, now = new Date()): string {
  const d = toDate(v),
    n = daysBetween(d, now);
  return n === 0
    ? typeof v === "string" && v.length > 10
      ? `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
      : "اليوم"
    : n === 1
      ? "أمس"
      : day(d, now);
}
/** منذ أمس، منذ ساعتين، منذ الثلاثاء */
export function since(v: string | number | Date, now = new Date()): string {
  const a = ago(v, now);
  return a === "الآن" || a === "اليوم" ? "منذ قليل" : `منذ ${a.replace(/^قبل /, "")}`;
}
/** 1 ينتظرك، 2 ينتظرانك، 5 تنتظرك، 40 ينتظرك */
export const waits = (n: number) => (n === 2 ? "ينتظرانك" : n % 100 >= 3 && n % 100 <= 10 ? "تنتظرك" : "ينتظرك");
/** مقترح واحد لم تراجعه بعد، 5 مقترحات لم تراجعها بعد. It does not wait: the work went on without it */
export const offersWait = (n: number) => `${count(n, N.proposal)} لم ${n === 1 ? "تراجعه" : n === 2 ? "تراجعهما" : "تراجعها"} بعد`;

/** Spelling without its accidents: hamza, taa marbuta, alef maqsura, marks and tatweel do not change what a word is. */
export function plain(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/٪/g, "%");
}

const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g,
  LA = /[A-Za-z\u00C0-\u024F]/g;
/** Direction of a passage by what it is mostly written in; an Arabic line that opens with PDF stays Arabic. */
export function dirOf(s: string, base: "rtl" | "ltr" = "rtl"): "rtl" | "ltr" {
  // what is quoted or is a name of code says nothing about the language around it
  const all = s.replace(/`[^`]*`|https?:\/\/\S+/g, ""),
    own = all.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/g, ""),
    t = /\p{L}{2}/u.test(own) ? own : all,
    a = t.match(AR)?.length ?? 0,
    l = t.match(LA)?.length ?? 0;
  if (!a && !l) return base;
  // «هوية Traffic Counter Studio» is an Arabic name, whatever stands in it
  return a >= l * 0.25 || /^[^\p{L}]*[\u0600-\u06FF]/u.test(t) ? "rtl" : "ltr";
}
/** Without the marks of markdown. The underscores of a name such as OPEN_QUESTIONS belong to the name. */
export const unmark = (s: string) =>
  s
    .replace(/[*`]/g, "")
    .replace(/(^|[^A-Za-z0-9_])_{1,3}(?=[^\s_])/g, "$1")
    .replace(/([^\s_])_{1,3}(?=$|[^A-Za-z0-9_])/g, "$1");
/** Joins with the Arabic comma and a final و. */
export const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join("، ")} و${xs.at(-1)}`);
export const clip = (s: string, n: number) => {
  const t = s.trim();
  if (t.length <= n) return t;
  const c = t.slice(0, n),
    i = c.lastIndexOf(" ");
  return `${(i > n * 0.6 ? c.slice(0, i) : c).replace(/[،,.:؛\s]+$/, "")}…`;
};
/** The title of a change without the mark that keeps builds from starting. */
export const clean = (t: string) => t.replace(/\s*\[skip ci\]/, "");
/** 14 بايت، 3 كيلوبايت */
export const size = (n: number) =>
  n < 1024 ? `${n} بايت` : n < 1_048_576 ? `${Math.round(n / 1024)} كيلوبايت` : `${(n / 1_048_576).toFixed(1)} ميغابايت`;
