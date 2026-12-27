import { describe, expect, test } from "vitest";
import { N, ago, clip, count, countObj, countOf, dirOf, listed, num, offersWait, plain, short, since, toDate, waits } from "../src/words";

describe("counting", () => {
  test("follows the Arabic number", () => {
    expect([1, 2, 3, 10, 11, 99, 100, 101, 103, 111, 200].map((n) => count(n, N.question))).toEqual([
      "سؤال واحد",
      "سؤالان",
      "3 أسئلة",
      "10 أسئلة",
      "11 سؤالًا",
      "99 سؤالًا",
      "100 سؤال",
      "101 سؤال",
      "103 أسئلة",
      "111 سؤالًا",
      "200 سؤال",
    ]);
  });
  test("bends after a preposition and after a verb", () => {
    expect(countOf(2, N.day)).toBe("يومين");
    expect(countObj(1, N.question)).toBe("سؤالًا واحدًا");
    expect(countObj(1, N.note)).toBe("ملاحظة واحدة");
    expect(countObj(2, N.note)).toBe("ملاحظتين");
    expect(countObj(5, N.file)).toBe("5 ملفات");
  });
  test("agrees with its verb", () =>
    expect([1, 2, 3, 10, 11, 103].map(waits)).toEqual(["ينتظرك", "ينتظرانك", "تنتظرك", "تنتظرك", "ينتظرك", "تنتظرك"]));
  test("speaks of proposals that wait", () =>
    expect([1, 2, 5, 12].map(offersWait)).toEqual([
      "مقترح واحد لم تراجعه بعد",
      "مقترحان لم تراجعهما بعد",
      "5 مقترحات لم تراجعها بعد",
      "12 مقترحًا لم تراجعها بعد",
    ]));
  test("uses Latin digits", () => expect(num(1220)).toBe("1,220"));
});

describe("time", () => {
  const now = new Date(2026, 0, 15, 14, 30);
  test("is told in the words of the reader's own day", () => {
    expect(ago(new Date(2026, 0, 15, 14, 29, 50), now)).toBe("الآن");
    expect(ago(new Date(2026, 0, 15, 14, 25), now)).toBe("قبل 5 دقائق");
    expect(ago(new Date(2026, 0, 15, 12, 20), now)).toBe("قبل ساعتين");
    expect(ago(new Date(2026, 0, 14, 23, 59), now)).toBe("أمس");
    expect(ago(new Date(2026, 0, 13, 8), now)).toBe("قبل يومين");
    expect(ago(new Date(2026, 0, 11), now)).toBe("الأحد");
    expect(ago(new Date(2026, 0, 1), now)).toBe("1 يناير");
    expect(ago(new Date(2025, 11, 23), now)).toBe("23 ديسمبر 2025");
  });
  test("never invents an hour for a plain date", () => {
    expect(ago("2026-01-15", now)).toBe("اليوم");
    expect(short("2026-01-15", now)).toBe("اليوم");
    expect(short("2026-01-15T09:05:00+03:00", now)).toBe("09:05");
  });
  test("reads a plain date as a local day", () => expect(toDate("2026-01-15").getHours()).toBe(0));
  test("joins with منذ", () => {
    expect(since(new Date(2026, 0, 15, 12, 20), now)).toBe("منذ ساعتين");
    expect(since("2026-01-14", now)).toBe("منذ أمس");
  });
});

describe("spelling and direction", () => {
  test("a search finds a word however it is written", () => {
    expect(plain("الأسئلة المُؤجَّلة")).toBe(plain("الاسئله الموجله"));
    expect(plain("١٢٪")).toBe("12%");
    expect(plain("مستشفى")).toBe(plain("مستشفي"));
  });
  test("an Arabic line that opens with a name stays Arabic", () => {
    expect(dirOf("PDF جاهز للمراجعة")).toBe("rtl");
    expect(dirOf("Update the report")).toBe("ltr");
    expect(dirOf("شغّل `npm run build --mode solo` ثم افتح الصفحة")).toBe("rtl");
    expect(dirOf("2040")).toBe("rtl");
  });
  test("lists end with و", () => {
    expect(listed(["أ"])).toBe("أ");
    expect(listed(["أ", "ب", "ج"])).toBe("أ، ب وج");
  });
  test("a cut ends at a word", () => {
    expect(clip("خريطة الممشى البحري الجديدة", 16)).toBe("خريطة الممشى…");
    expect(clip("قصير", 16)).toBe("قصير");
  });
});
