import { describe, expect, it } from "vitest";
import { changeFront, readFront, writeFront } from "../../src/core/front";
import { above, all, below, inDomain, inProject, lookup, readRecord } from "../../src/core/memory";
import { draft, edited, newId, slugOf } from "../../src/core/make";
import { faultsOf, nameOf } from "../../src/core/schema";
import { app, file, memory, rule, SCHEMAS, starter, TODAY } from "./fix";

describe("the head of a file", () => {
  const src = `---\nid: note-a\ntype: note\n# ملاحظة لمن يقرأ\ntitle: "عنوان: فيه نقطتان"\ntags: [أ, ب]\n---\n\nالنص\n\n---\nبعد خط\n`;
  it("is read, and what is below it is left alone", () => {
    const f = readFront(src)!;
    expect(f.data).toEqual({ id: "note-a", type: "note", title: "عنوان: فيه نقطتان", tags: ["أ", "ب"] });
    expect(f.body).toBe("النص\n\n---\nبعد خط\n");
    expect(f.line).toBe(9);
  });
  it("is read with the line ends of Windows and a mark at the start", () => {
    expect(readFront("\uFEFF---\r\nid: note-a\r\ntype: note\r\n---\r\n\r\nنص\r\n")!.data).toEqual({ id: "note-a", type: "note" });
  });
  it("is missing in an ordinary document", () => {
    expect(readFront("# عنوان\n\n---\n\nنص")).toBeUndefined();
    expect(readRecord({ path: "a.md", sha: "", text: "# عنوان" }, SCHEMAS)).toBeUndefined();
  });
  it("says what is wrong instead of guessing", () => {
    expect(readFront("---\nid: [a\n  x\n---\nنص")!.errors.length).toBeGreaterThan(0);
    expect(readFront("---\n- a\n- b\n---\nنص")!.errors.length).toBeGreaterThan(0);
  });
  it("reads a value whose quotes were forgotten, and says so", () => {
    const f = readFront("---\nid: note-a\ntitle: الذاكرة: كيف تعمل # بسرعة\nurl: https://a.example/b\n---\n")!;
    expect(f).toMatchObject({
      mended: true,
      errors: [],
      data: { id: "note-a", title: "الذاكرة: كيف تعمل # بسرعة", url: "https://a.example/b" },
    });
    expect(changeFront("---\nid: note-a\ntitle: أ: ب\n---\n", { status: "old" })).toBe(
      '---\nid: note-a\ntitle: "أ: ب"\nstatus: old\n---\n',
    );
    expect(readFront("---\nid: note-a\ntitle: عادي\n---\n")!.mended).toBe(false);
  });
  it("changes one value and keeps the rest, remarks too", () => {
    const next = changeFront(src, { title: "جديد", tags: [] });
    expect(next).toContain("# ملاحظة لمن يقرأ");
    expect(next).toContain("title: جديد");
    expect(next).not.toContain("tags");
    expect(next.endsWith("النص\n\n---\nبعد خط\n")).toBe(true);
    expect(readFront(changeFront(src, {}, "نص آخر"))!.body).toBe("نص آخر\n");
  });
  it("writes what it can read again, whatever the words hold", () => {
    const data = {
      id: "note-b",
      title: "- يبدأ بشرطة: و#وسم",
      text: "سطر\nوسطر آخر\n\nوفقرة",
      n: 3,
      yes: true,
      no: "no",
      date: "2026-01-02",
      list: ["أ، ب", "ج: د"],
      group: [{ who: "owner", quote: "قال «نعم»\nثم سكت" }],
    };
    const back = readFront(writeFront(data, "النص"))!;
    expect(back.errors).toEqual([]);
    expect(back.data).toEqual(data);
  });
  it("does not run or expand anything hidden in it", () => {
    const bomb = `---\na: &a [x,x,x,x,x,x,x,x,x]\nb: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]\nc: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]\nd: [*c,*c,*c,*c,*c,*c,*c,*c,*c]\n---\n`;
    expect(readFront(bomb)!.errors.length).toBeGreaterThan(0);
  });
});

describe("the memory a new owner begins with", () => {
  const m = memory();
  it("has thirteen areas and nothing wrong", () => {
    expect(all(m, "domain")).toHaveLength(13);
    expect(m.troubles).toEqual([]);
    expect(m.lost).toEqual([]);
    for (const r of m.records.values()) expect(faultsOf(SCHEMAS.get(r.type)!, r.data)).toEqual([]);
  });
  it("describes every kind in words people read", () => {
    for (const [name, s] of SCHEMAS) {
      expect(s.title, name).toBeTruthy();
      expect(s["x-plural"], name).toBeTruthy();
      for (const [k, f] of Object.entries(s.properties ?? {})) {
        expect(f.title, `${name}.${k}`).toBeTruthy();
        if (f["x-names"]) expect(Object.keys(f["x-names"])).toEqual(f.enum);
        for (const t of f["x-to"] ?? []) expect(SCHEMAS.has(t), `${name}.${k} → ${t}`).toBe(true);
      }
      for (const k of [...(s["x-ask"] ?? []), ...(s["x-owner"] ?? []), ...(s.required ?? [])])
        expect(s.properties?.[k], `${name}.${k}`).toBeTruthy();
    }
    expect(nameOf(SCHEMAS.get("rule"), "kind", "mandatory")).toBe("إلزامية");
  });
  it("holds the examples of its own guide", () => {
    const doc = starter().find((f) => f.path === "system/STRUCTURE.md")!.text,
      example = /```markdown\n([\s\S]*?)```/.exec(doc)![1]!,
      r = readRecord({ path: "knowledge/design/rules/x.md", sha: "", text: example }, SCHEMAS)!;
    expect(r.id).toBe("rule-spacing-consistent");
    expect(faultsOf(SCHEMAS.get("rule")!, r.data)).toEqual([]);
  });
});

describe("putting files together", () => {
  it("a note left for an assistant is a document with a form of its own, not a broken record", () => {
    const m = memory(app(), file("projects/garden/notes-to-claude/N-001.md", { id: "N-001", type: "fix", status: "new" }, "# خط أصغر"));
    expect(m.troubles).toEqual([]);
    expect(m.docs.map((f) => f.path)).toContain("projects/garden/notes-to-claude/N-001.md");
  });
  it("finds a project, an area and their records by where they stand, without being told", () => {
    const before = memory();
    expect(all(before, "project")).toEqual([]);
    const m = memory(
      app(),
      rule("water", "projects/garden"),
      file("knowledge/photography/README.md", { id: "domain-photography", type: "domain", title: "التصوير", about: "الضوء" }),
      rule("light", "knowledge/photography"),
    );
    expect(all(m, "project").map((p) => p.title)).toEqual(["حديقتي"]);
    expect(m.records.get("rule-water")!.project).toBe("project-garden");
    expect(m.records.get("rule-light")!.domains).toEqual(["domain-photography"]);
    expect(inProject(m, "project-garden").map((r) => r.id)).toEqual(["rule-water"]);
    expect(inDomain(m, "domain-photography").map((r) => r.id)).toEqual(["rule-light"]);
  });
  it("knows a kind that did not exist yesterday", () => {
    const kind = {
      path: "system/schemas/plant.json",
      sha: "",
      text: JSON.stringify({
        $id: "plant",
        title: "نبتة",
        "x-plural": "النباتات",
        type: "object",
        required: ["water"],
        properties: { water: { type: "integer", title: "السقي" } },
        "x-folder": "plants",
        "x-place": "project",
      }),
    };
    const files = [...starter(), app(), kind];
    const schemas = new Map([...SCHEMAS]);
    // read the way the site and the tool read it
    return import("../../src/core/schema").then(async ({ readSchemas }) => {
      const { buildMemory } = await import("../../src/core/memory");
      const s = readSchemas(files.filter((f) => f.path.startsWith("system/schemas/"))),
        m = buildMemory(files, s),
        d = draft(
          m,
          "plant",
          { title: "ريحان", water: 2 },
          { today: TODAY, by: "owner", spot: { project: "project-garden" }, random: () => 0 },
        );
      expect(schemas.has("plant")).toBe(false);
      expect(d.path).toBe("projects/garden/plants/rihan.md");
      expect(d.faults).toEqual([]);
      expect(draft(m, "plant", { title: "ريحان" }, { today: TODAY, by: "owner" }).faults.map((f) => f.field)).toEqual(["water"]);
    });
  });
  it("puts an area inside another by its folder or by name", () => {
    const m = memory(
      file("knowledge/design/icons/README.md", { id: "domain-icons", type: "domain", title: "الأيقونات", about: "رموز" }),
      file("knowledge/maps/README.md", { id: "domain-maps", type: "domain", title: "الخرائط", about: "رسم", parent: "domain-gis" }),
    );
    expect(above(m, "domain-icons")).toEqual(["domain-design"]);
    expect(above(m, "domain-maps")).toEqual(["domain-gis"]);
    expect(below(m, "domain-design")).toEqual(["domain-icons"]);
  });
  it("ties records by their fields and by links in their words, and back again", () => {
    const m = memory(
      app({ identity: "identity-leaf" }),
      file(
        "knowledge/design/identities/leaf/README.md",
        { id: "identity-leaf", type: "identity", title: "ورقة", status: "current" },
        "تُقرأ مع [[rule-water|قاعدة الماء]]",
      ),
      rule("water", "projects/garden", { links: ["lesson-none"] }, "انظر [المشروع](../README.md) و`[[rule-code]]`"),
    );
    expect(m.out.get("project-garden")!.map((t) => [t.to, t.as])).toContainEqual(["identity-leaf", "identity"]);
    expect(m.back.get("rule-water")!.map((t) => t.from)).toEqual(["identity-leaf"]);
    expect(m.back.get("project-garden")!.map((t) => t.from)).toContain("rule-water");
    expect(m.lost).toEqual([{ from: "rule-water", to: "lesson-none", as: "links" }]);
  });
  it("reports what cannot be trusted and keeps the file readable", () => {
    const m = memory(
      app(),
      rule("a", "projects/garden"),
      {
        path: "projects/garden/rules/b.md",
        sha: "",
        text: "---\nid: rule-a\ntype: rule\ntitle: نسخة\nkind: default\nstatus: approved\n---\n",
      },
      { path: "projects/garden/rules/c.md", sha: "", text: "---\nid: rule-c\ntype: rule\ntitle: [غير مغلق\n---\nنص" },
      { path: "projects/lost/a.md", sha: "", text: "# وثيقة" },
    );
    expect(m.troubles.map((t) => t.what).sort()).toEqual(["folder", "head", "twice"]);
    expect(m.docs.some((d) => d.path === "projects/garden/rules/c.md")).toBe(true);
  });
  it("finds a record by an old name, by its folder and by its code", () => {
    const m = memory(
      app(),
      file("projects/garden/decisions/x.md", {
        id: "decision-x",
        type: "decision",
        title: "قرار",
        status: "approved",
        code: "D-004",
        aliases: ["decision-old"],
      }),
    );
    expect(lookup(m, "garden")!.id).toBe("project-garden");
    expect(lookup(m, "decision-old")!.id).toBe("decision-x");
    expect(lookup(m, "garden:D-004")!.id).toBe("decision-x");
    expect(lookup(m, "garden", "domain")).toBeUndefined();
  });
  it("leaves cards of other libraries as documents", () => {
    const m = memory({ path: "projects/garden/library/card.md", sha: "", text: "---\ntitle: بطاقة\nid: 12\n---\nنص" });
    expect(m.docs.some((d) => d.path.endsWith("card.md"))).toBe(true);
    expect(m.troubles.filter((t) => t.path.endsWith("card.md"))).toEqual([]);
  });
});

describe("writing a record", () => {
  const m = memory(app());
  it("gives it a lasting name, a place, and its words below its data", () => {
    const d = draft(
      m,
      "decision",
      { title: "نخزن على الجهاز", text: "لا خادم.", reason: "الخصوصية" },
      { today: TODAY, by: "owner", spot: { project: "project-garden" }, random: () => 0 },
    );
    expect(d.id).toBe("decision-nkhzn-ala-al-jhaz");
    expect(d.path).toBe("projects/garden/decisions/nkhzn-ala-al-jhaz.md");
    expect(d.faults).toEqual([]);
    const back = readFront(d.text)!;
    expect(back.body).toBe("لا خادم.\n");
    expect(Object.keys(back.data).slice(0, 4)).toEqual(["id", "type", "title", "status"]);
    expect(back.data).toMatchObject({ status: "proposed", by: "owner", created: TODAY });
  });
  it("puts each kind where it belongs", () => {
    const at = (type: string, spot: object, slug?: string) =>
      draft(
        m,
        type,
        { title: "x", kind: "default", verdict: "liked" },
        { today: TODAY, by: "owner", spot, random: () => 0, ...(slug ? { slug } : {}) },
      ).path;
    expect(at("rule", {})).toBe("profile/rules/260615-aaaa.md");
    expect(at("rule", { domain: "domain-design" })).toBe("knowledge/design/rules/260615-aaaa.md");
    expect(at("lesson", {})).toBe("knowledge/lessons/260615-aaaa.md");
    expect(at("resource", {})).toBe("resources/260615-aaaa.md");
    expect(at("inbox", {})).toBe("inbox/260615-aaaa.md");
    expect(at("project", {}, "bees")).toBe("projects/bees/README.md");
    expect(at("identity", {}, "leaf")).toBe("knowledge/design/identities/leaf/README.md");
    expect(at("showcase", { project: "project-garden" })).toBe("knowledge/design/showcase/260615-aaaa.md");
  });
  it("writes the name of a file from the title, in letters that every program can read", () => {
    for (const [title, slug] of [
      ["سوق الحي", "suq-al-hi"],
      ["يومي", "yumi"],
      ["مرسى الواحة 2040", "mrsa-al-waha-2040"],
      ["الشبكة والدماغ", "al-shbka-w-al-dmagh"],
      ["هوية Traffic Counter", "hwya-traffic-counter"],
      ["آخر تقريرٍ مُعتمَد", "akhr-tqrir-matmd"],
      ["خطة ١٤٤٧", "khta-1447"],
      ["Café, déjà vu!", "cafe-deja-vu"],
      ["…", ""],
    ])
      expect(slugOf(title!), title).toBe(slug);
    const long = slugOf("لا تُستعمل أيقونة واحدة لمعنيين مختلفين في صفحة واحدة ولا في صفحتين متجاورتين");
    expect(long.length).toBeLessThanOrEqual(48);
    expect(long).toMatch(/^la-tstaml-ayquna-wahda-[a-z-]*[a-z]$/);
    const x = draft(
      m,
      "rule",
      { title: "أيقونة واحدة لكل معنى", text: "لا تُستعمل لمعنيين.", kind: "default" },
      { today: TODAY, by: "owner" },
    );
    expect([x.id, x.path]).toEqual(["rule-ayquna-wahda-lkl-mana", "profile/rules/ayquna-wahda-lkl-mana.md"]);
    expect(x.faults).toEqual([]);
  });
  it("never gives a name twice", () => {
    let n = 0;
    expect(newId("rule", TODAY, () => n++ < 3)).toMatch(/^rule-260615-[a-z2-9]{4}$/);
    expect(n).toBe(4);
    expect(draft(m, "project", { title: "Garden" }, { today: TODAY, by: "owner", random: () => 0 }).id).toBe("project-garden-aaa");
  });
  it("changes a record by its words and by its data", () => {
    const d = draft(m, "rule", { title: "أ", text: "قديم", kind: "default" }, { today: TODAY, by: "owner" }),
      next = readFront(edited(SCHEMAS.get("rule"), d.text, { text: "جديد", status: "approved" }, "2026-06-16"))!;
    expect(next.body).toBe("جديد\n");
    expect(next.data).toMatchObject({ id: d.id, status: "approved", updated: "2026-06-16", created: TODAY });
  });
});
