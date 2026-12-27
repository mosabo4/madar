import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { FakeGitHub } from "./github.mjs";
import { openSite } from "./device";
import { around, search, speaksOf } from "../src/memory/search";
import type { Dossier } from "../src/memory/dossier";

let gh: FakeGitHub, d: Dossier;
beforeAll(async () => {
  gh = new FakeGitHub();
  gh.add("tester/marsa");
  gh.commit("tester/marsa", "بداية", {
    "README.md": "# مرسى الواحة\n\nمدينة على ساحل هادئ.\n",
    "report/one.md": "# الفصل الأول\n\nيمتد الممشى على طول الساحل.\n\n## المحطة\n\nتقع المحطة قرب السوق.\n",
    "OPEN_QUESTIONS.md":
      "# الأسئلة\n\n| ID | السؤال | القرار المؤقت | الحالة |\n|---|---|---|---|\n| Q-001 | كم طول الممشى؟ | 6 كم | مفتوح |\n",
  });
  d = (await openSite(gh)).d("marsa");
});
afterAll(() => gh.close());
const find = (q: string) => search([{ id: "marsa", d }], q);

describe("the search", () => {
  test("finds a word with and without its article", () => {
    expect(find("الممشى").map((h) => h.kind)).toEqual(find("ممشى").map((h) => h.kind));
    expect(find("المدينة")[0]).toMatchObject({ kind: "text", key: "README.md" });
    expect(find("المرسى").some((h) => h.key === "README.md")).toBe(true);
  });
  test("puts what is written just so before what is only close", () => {
    const hits = find("المحطة");
    expect(hits[0]!.text).toContain("المحطة");
    expect(hits.length).toBeGreaterThan(0);
  });
  test("wants every word", () => {
    expect(find("الممشى الساحل")).toHaveLength(1);
    expect(find("الممشى المريخ")).toEqual([]);
  });
  test("knows a short word that begins like an article", () => expect(find("الى")).toEqual([]));
  test("finds a project by a part of its name", () => {
    expect(speaksOf("مرسى الواحة 2040", "المرسى")).toBe(true);
    expect(speaksOf("مرسى الواحة 2040", "واحه 2040")).toBe(true);
    expect(speaksOf("مرسى الواحة 2040", "دفتر")).toBe(false);
    expect(speaksOf("مرسى الواحة 2040", "  ")).toBe(false);
  });
  test("marks what was found, also when the article is missing", () => {
    expect(around("يمتد الممشى على طول الساحل", "ممشى").filter((p) => p.hit)).toEqual([{ text: "ممشى", hit: true }]);
    expect(around("أنشأ ممشى طويلًا", "الممشى").filter((p) => p.hit)).toEqual([{ text: "ممشى", hit: true }]);
  });
});
