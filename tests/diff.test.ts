import { describe, expect, test } from "vitest";
import { fieldsIn, rowsOf } from "../src/memory/diff";
import { patchOf } from "../src/sample/source";
import { rule, SCHEMAS } from "./core/fix";

const RULE = SCHEMAS.get("rule"),
  name = (id: string) => (id === "rule-other" ? "قاعدة أخرى" : id),
  told = (before: string, after: string) => {
    const { fields, rest } = fieldsIn(rowsOf(patchOf(before, after).patch), RULE, name);
    return {
      fields: Object.fromEntries(fields.map((f) => [f.title, [f.was, f.is]])),
      words: rest.filter((r) => r.kind !== "gap" && r.text.trim()).map((r) => `${r.kind} ${r.text}`),
    };
  },
  now = rule(
    "quiet",
    "knowledge/design",
    { outputs: ["app", "map"], links: ["rule-other"] },
    "كل صفحة لها عمل واحد.\n\nوالباقي خطوة بعدها.",
  ).text;

describe("what a change did to a record", () => {
  test("a new record is told by its fields, also those that take several lines, and then by its words", () => {
    const x = told("", now);
    expect(x.fields).toMatchObject({
      العنوان: ["", "قاعدة quiet"],
      النوع: ["", "افتراضية"],
      المصدر: ["", "أنت، «نعم»"],
      "نوع الناتج": ["", "تطبيق وخريطة"],
      "مرتبط بـ": ["", "قاعدة أخرى"],
    });
    // the id, the kind of file and the day it was made are for programs
    expect(Object.keys(x.fields)).not.toContain("المعرّف");
    expect(x.words).toEqual(["in كل صفحة لها عمل واحد.", "in والباقي خطوة بعدها."]);
  });
  test("a changed field shows what it said and what it says; the lines around it are not told", () => {
    const x = told(now, now.replace("kind: default", "kind: mandatory"));
    expect(x.fields).toEqual({ النوع: ["افتراضية", "إلزامية"] });
    expect(x.words).toEqual([]);
  });
  test("an item that went from a list is told under the name of the list", () => {
    const long = now.replace("outputs: [app, map]", "outputs:\n  - app\n  - map"),
      x = told(long, long.replace("\n  - map", ""));
    expect(x.fields).toEqual({ "نوع الناتج": ["خريطة", ""] });
    expect(x.words).toEqual([]);
  });
  test("a long sentence that was cut into lines stays one sentence", () => {
    const x = told(now, now.replace("created:", "reason: تعرف العين\n  من أين تبدأ\ncreated:"));
    expect(x.fields).toEqual({ السبب: ["", "تعرف العين من أين تبدأ"] });
  });
  test("a moment is told as people tell it, and not as programs write it", () => {
    const x = told(now, now.replace("created:", "until: 2026-12-31\ncreated:"));
    expect(x.fields["تنتهي في"]![1]).toMatch(/^31 ديسمبر/);
    const y = fieldsIn(
      rowsOf(patchOf("", "---\nid: session-a\ntype: session\nstarted: 2026-06-15T05:10:00Z\n---\n").patch),
      SCHEMAS.get("session"),
      name,
    );
    expect(y.fields[0]!.is).toMatch(/^15 يونيو.*، 08:10$/);
  });
  test("a piece from the middle of a file is not taken for its head", () => {
    const words = `${now}\n${Array.from({ length: 12 }, (_, i) => `سطر ${i}`).join("\n")}\nkind: كلمة في نص`,
      x = told(words, words.replace("كلمة في نص", "كلمات في نص"));
    expect(x.fields).toEqual({});
    expect(x.words.at(-1)).toBe("in kind: كلمات في نص");
  });
  test("changed words are told as words, whatever stands around them", () => {
    const x = told(now, now.replace("والباقي خطوة بعدها.", "والباقي صفحة وحدها."));
    expect(x.fields).toEqual({});
    expect(x.words.filter((w) => !w.startsWith("same"))).toEqual(["out والباقي خطوة بعدها.", "in والباقي صفحة وحدها."]);
  });
  test("a record that is gone is told the same way", () => {
    const x = told(now, "");
    expect(x.fields).toMatchObject({ العنوان: ["قاعدة quiet", ""] });
    expect(x.words).toEqual(["out كل صفحة لها عمل واحد.", "out والباقي خطوة بعدها."]);
  });
});
