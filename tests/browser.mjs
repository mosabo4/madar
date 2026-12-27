// Walks through the built site the way a person does, with several repositories and no central memory.
//   npm run walk              every walk of this file and of central.mjs
//   node tests/browser.mjs حفظ  only the walks whose name holds these words (after a build)
import { brightness, everyPage, HOME, ok, PNG, run, same, shots, SIZES, strict, walk, world } from "./walk.mjs";

/** the notes of a project, and the number the next one gets */
const notes = (g) =>
    g
      .paths(M, B)
      .filter((p) => /notes-to-claude\/N-\d+\.md$/.test(p))
      .map((p) => g.read(M, p, B)),
  next = (g, by = 1) => `N-${String(notes(g).length + by).padStart(3, "0")}`,
  /** GitHub reads for this key, and writes nothing */ readOnly = (m) =>
    m === "GET" ? undefined : { status: 403, message: "Resource not accessible by personal access token" },
  M = "demo/marsa-2040",
  B = "claude/plan-report",
  at = "#/p/marsa-2040",
  /** what the project is called here: its repository's name */ MARSA = /marsa 2040/;

walk("الدخول واختيار المشاريع", async (open) => {
  const g = world(),
    t = await open(g, { out: true }),
    field = t.p.getByLabel("مفتاح GitHub"),
    kept = () => t.p.evaluate(() => localStorage.getItem("madar:key"));
  await t.title("مدار");
  await t.tap("ادخل بمفتاح GitHub");
  await t.title("أنشئ مفتاحك في GitHub");
  const make = new URL(await t.it("افتح صفحة GitHub").getAttribute("href"));
  ok(make.host === "github.com" && make.searchParams.get("contents") === "write", `the page for a key: ${make}`);
  await t.tap("عندي مفتاح");
  await field.fill("كلمة");
  await t.p.keyboard.press("Enter");
  await t.says("هذا ليس مفتاح GitHub");
  await field.fill("github_pat_wrong");
  await t.p.keyboard.press("Enter");
  await t.says("لم يقبل GitHub هذا المفتاح");
  ok(!(await kept()), "a wrong key was kept");
  await t.tap("رجوع");
  await t.title("أنشئ مفتاحك في GitHub");
  await t.p.goBack();
  await t.title("مدار");
  await t.tap("ادخل بمفتاح GitHub");
  await t.tap("عندي مفتاح");
  await field.fill(g.key);
  await t.p.keyboard.press("Enter");
  await t.title("لم نجد ذاكرتك");
  await t.tap("افتح مستودعاتك كما هي");
  await t.title("اختر مشاريعك");
  await t.tap("رجوع");
  await t.title("لم نجد ذاكرتك");
  await t.tap("افتح مستودعاتك كما هي");
  await t.p.locator("label.row").first().click();
  await t.it("افتح 3 مشاريع").waitFor();
  await t.p.locator("label.row").first().click();
  await t.tap("افتح 4 مشاريع");
  const names = () => t.p.locator(".names li").count();
  await same(names, 4, "projects");
  ok((await kept())?.includes(g.key), "the key was not kept");
  await t.p.reload();
  await same(names, 4, "projects after a reload");
  // the steps at the door are not on the way back any more
  await same(() => t.p.locator(".top .back").count(), 0, "ways back from the first page");
});
walk("كتابة ملاحظة وتعديلها وسحبها وإرجاعها", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    n = notes(g).length;
  await t.tap(MARSA);
  await t.tap("اكتب لـ Claude");
  await t.title("ماذا تريد من Claude؟");
  await t.area().fill("اجعل عنوان الفصل الثالث أقصر.\n\nيكفي سطر واحد.");
  await t.tap("أرسل");
  await t.title("حُفظت ملاحظتك");
  ok(notes(g).at(-1).includes("# اجعل عنوان الفصل الثالث أقصر\n\nيكفي سطر واحد."), "the note is not on its branch");
  ok(g.log(M, B)[0].endsWith("[skip ci]"), "a save may start a build");
  await t.p.locator(".back").click();
  await t.tap(/^ملاحظاتك/);
  await t.row("اجعل عنوان الفصل الثالث أقصر").click();
  await t.tap("عدّلها");
  await t.area().fill("اجعل عنوان الفصل الرابع أقصر.");
  await t.tap("احفظ التعديل");
  await t.title("اجعل عنوان الفصل الرابع أقصر");
  ok(notes(g).length === n + 1 && notes(g).at(-1).includes("الفصل الرابع"), "the change is not in the file");
  await t.tap("اسحبها");
  await t.says("سُحبت الملاحظة");
  await t.title("ملاحظاتك");
  await same(() => notes(g).length, n, "notes after taking it back");
  await t.tap("تراجع");
  await same(() => notes(g).length, n + 1, "notes after the undo");
  await t.row("اجعل عنوان الفصل الرابع أقصر").waitFor();
});
walk("كتابة ومساعد يكتب في اللحظة نفسها", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    id = next(g),
    n = notes(g).length;
  let once = true;
  g.trouble = (m) => {
    if (m === "PATCH" && once) {
      once = false;
      g.commit(
        M,
        "مساعد",
        { [`notes-to-claude/${id}.md`]: `---\nid: ${id}\nstatus: new\ncreated: 2026-01-01 10:00\n---\n\n# من مكان آخر\n` },
        { branch: B },
      );
    }
    return undefined;
  };
  await t.write("ملاحظة من هنا");
  await t.title("حُفظت ملاحظتك");
  ok(notes(g).length === n + 2 && notes(g).some((x) => x.includes("من مكان آخر")), "one of the two was lost");
  await t.go(`${at}/notes`);
  await t.row("من مكان آخر").waitFor();
  await t.row("ملاحظة من هنا").waitFor();
});
walk("كتابة بلا اتصال", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    n = notes(g).length;
  g.trouble = () => "offline";
  await t.write("كُتبت بلا اتصال");
  await t.title("تنتظر ملاحظتك الاتصال");
  await t.p.reload();
  await t.go(`${at}/notes`);
  await t.row("كُتبت بلا اتصال").filter({ hasText: "تنتظر الاتصال" }).waitFor();
  g.trouble = () => undefined;
  await t.p.evaluate(() => dispatchEvent(new Event("online")));
  await same(() => notes(g).length, n + 1, "notes after the connection came back");
  await t.settled();
  ok(notes(g).length === n + 1, "the note was sent twice");
  await same(() => t.p.getByText("تنتظر الاتصال").count(), 0, "notes that wait");
});
walk("ما كُتب ولم يُرسل يبقى", async (open) => {
  const g = world(["marsa"]),
    t = await open(g);
  await t.go(`${at}/write`);
  await t.area().fill("فكرة لم تكتمل");
  await t.p.waitForTimeout(500);
  await t.p.reload();
  await t.title("ماذا تريد من Claude؟");
  await same(() => t.area().inputValue(), "فكرة لم تكتمل", "the words");
});
walk("الأسئلة واحدًا واحدًا، والأجوبة تُحفظ بنفسها", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    had = g.log(M, B).length,
    head = () => t.p.locator("#main h1").innerText(),
    count = async () => Number(/من (\d+)/.exec(await t.p.locator(".count").first().innerText())[1]);
  await t.tap(MARSA);
  await t.tap(/^الأسئلة/);
  await t.says(/^السؤال 1 من/);
  const n = await count(),
    first = await head();
  await t.tap("موافق");
  await t.says("السؤال 2 من");
  // a slip is taken back where it happened
  await t.tap("تراجع");
  await same(head, first, "the question after the undo");
  await t.tap("موافق");
  await t.says("السؤال 2 من");
  if (await t.it("جواب آخر").count()) await t.tap("جواب آخر");
  await t.area().fill("الممشى في الجهة الغربية");
  await t.tap("سجّل جوابي");
  await t.p.reload();
  await t.says(/^السؤال 1 من/);
  await same(count, n - 2, "questions that are left after a reload");
  for (let i = 0; i < n - 3; i++) await t.tap("لاحقًا");
  if (await t.it("موافق").count()) await t.tap("موافق");
  else {
    await t.area().fill("نعم");
    await t.tap("سجّل جوابي");
  }
  await t.title("أجبت عن سؤال واحد");
  await t.says("حُفظ جوابك في المشروع");
  await same(() => g.log(M, B).length, had + 1, "commits");
  const src = notes(g).at(-1);
  ok(
    /type: answer/.test(src) && src.includes("الممشى في الجهة الغربية") && src.includes("يُعتمد"),
    `the answers are not in the note: ${src}`,
  );
  await t.tap("ارجع إلى المشروع");
  await t
    .row("الأسئلة")
    .filter({ hasText: n - 3 > 2 ? `${n - 3} تنتظرك` : /ينتظر/ })
    .waitFor();
});
walk("مقترح يُفتح من سجل القرارات", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    n = notes(g).length;
  await t.tap(MARSA);
  await t.tap(/^الملفات/);
  await t.tap(/^القرارات/);
  const offer = t.p.locator("a.row").filter({ hasText: "مقترح" }).first(),
    text = await offer.locator(".row-name").innerText();
  await offer.click();
  await t.title(text);
  await t.tap("موافق");
  await t.says(/^جوابك: معتمد/);
  await same(() => notes(g).length, n + 1, "notes after the answer", 12000);
  ok(/\| D-\d+ \| معتمد \|/.test(notes(g).at(-1)), "the answer is not in the note");
  // the page stays what it was when the answer has reached the project
  await t.settled();
  await t.says(/^جوابك: معتمد/);
  await t.p.locator(".back").click();
  await t.title("القرارات");
});
walk("المراجع: اختيار من المكتبة وصورة جديدة", async (open) => {
  const g = world(["marsa", "raff"]),
    t = await open(g),
    board = () => (g.paths(M, B).includes("notes-to-claude/references.md") ? g.read(M, "notes-to-claude/references.md", B) : "");
  await t.go(at);
  await t.tap(/^المراجع البصرية/);
  await t.tap("اختر من المكتبة");
  await t.p.locator(".tile .tick").nth(0).click();
  await t.p.locator(".tile > a").nth(1).click();
  await t.tap("اختره");
  await t.p.getByRole("radio", { name: "يتجنبه" }).click();
  await t.p.locator(".take textarea").fill("الخلفية المزدحمة");
  // nothing has to be pressed: going on is enough
  await t.go("#/");
  await same(() => (board().match(/V-0\d\d/g) ?? []).length > 1, true, "the choices on the board");
  ok(board().includes("الخلفية المزدحمة"), "the words are not on the board");
  await t.go(`${at}/refs`);
  await same(() => t.p.locator(".wall .tile").count(), (board().match(/^## /gm) ?? []).length || 2, "pictures on the page");
  await t.tap(/^أضف (من عندك|مرجعًا)$/);
  await t.title("مرجع جديد");
  await t.p.locator("input[type=file]").setInputFiles({ name: "ملصق.png", mimeType: "image/png", buffer: PNG });
  await t.p.locator(".beside img").waitFor();
  await t.p.getByLabel("اسمه").fill("ملصق أزرق");
  await t.tap("أضفه");
  await t.says("أُضيف المرجع");
  await t.title("المراجع البصرية");
  ok(
    board().includes("ملصق أزرق") && g.paths(M, B).some((p) => /notes-to-claude\/pictures\/R-\d+\.(webp|jpg)$/.test(p)),
    "the picture did not arrive",
  );
  await t.p.locator(".wall").getByText("ملصق أزرق").waitFor();
});
walk("ما يصل من تطبيق آخر", async (open) => {
  const g = world(["marsa", "raff"]),
    t = await open(g),
    had = g.log(M, B).length;
  await t.p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 });
  // the share menu of a phone sends a form; a page of this site without the rules of the site can send the same
  const send = async (words, files) => {
    await t.p.goto(`${HOME}icon.svg`);
    await t.p.evaluate(
      ([w, list]) => {
        const h = (n, a = {}) => Object.assign(document.createElementNS("http://www.w3.org/1999/xhtml", n), a),
          f = h("form", { method: "post", action: "./share", enctype: "multipart/form-data" });
        for (const [k, v] of Object.entries(w)) f.append(h("input", { name: k, value: v }));
        const i = h("input", { type: "file", name: "pictures", multiple: true }),
          d = new DataTransfer();
        for (const [name, b64] of list)
          d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name, { type: "image/png" }));
        i.files = d.files;
        f.append(i);
        document.documentElement.append(f);
        f.submit();
      },
      [words, files.map((n) => [n, PNG.toString("base64")])],
    );
  };
  await send({ title: "", text: "شاهد هذا https://www.instagram.com/p/DAbC123xyz/?igsh=1" }, ["ملصق.png", "خريطة.png"]);
  await t.title("إلى أي مشروع؟");
  await t.row(MARSA).click();
  await t.row("مرجع بصري").click();
  await t.says("الصورة 1 من 2");
  await t.p.locator(".beside img").waitFor();
  ok((await t.area().inputValue()) === "شاهد هذا", "the words were not read");
  await t.tap("أضفه");
  await t.says("الصورة 2 من 2");
  await t.p.locator(".beside img").waitFor();
  await t.tap("أضفه");
  await t.title("المراجع البصرية");
  await same(() => g.log(M, B).length, had + 2, "commits");
  ok(g.read(M, "notes-to-claude/references.md", B).includes("https://www.instagram.com/p/DAbC123xyz/"), "the address was not kept");
  ok(g.paths(M, B).filter((x) => /notes-to-claude\/pictures\/R-\d+\.(webp|jpg)$/.test(x)).length >= 2, "the pictures did not arrive");
  await t.p.reload();
  await t.title("المراجع البصرية");
  ok(!(await t.p.evaluate(() => caches.has("madar-parcel"))), "the parcel stayed behind");
  // the same thing can become a note, and a plain address can hand something over as well
  await t.p.goto("about:blank");
  await t.p.goto(`${HOME}#/share?text=${encodeURIComponent("جرّب هذا https://example.com/maps")}`);
  await t.row(MARSA).click();
  await t.row("ملاحظة لـ Claude").click();
  await same(() => t.area().inputValue(), "جرّب هذا\nhttps://example.com/maps", "the words of the note");
  // the search takes an address too
  await t.go("#/search");
  await t.p.locator("input[type=search]").fill("https://example.com/night-map");
  await t.tap("أضفه إلى المراجع البصرية");
  await t.row(MARSA).click();
  await t.row("مرجع بصري").click();
  await same(() => t.p.getByLabel("اسمه").inputValue(), "night map", "the name");
});
walk("تعريف Claude بالملاحظات", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    rules = g.read(M, "AGENTS.md", B).trim();
  await t.write("ملاحظة");
  await t.title("حُفظت ملاحظتك");
  await t.tap("عرّف Claude بها");
  await t.title("عرّف Claude بملاحظاتك");
  await t.tap("أضف الفقرة");
  await t.title("يعرف Claude مكان ملاحظاتك");
  const now = g.read(M, "AGENTS.md", B);
  ok(now.startsWith(rules) && now.includes("notes-to-claude/"), "the rules changed in another way");
  await t.go(`${at}/notes`);
  await same(() => t.p.locator(".join").count(), 0, "the offer");
});
walk("مفتاح للقراءة فقط", async (open) => {
  const g = world(["marsa"]);
  g.repos.get(M).canWrite = false;
  const t = await open(g),
    copied = () => t.p.evaluate(() => navigator.clipboard.readText());
  await t.c.grantPermissions(["clipboard-read", "clipboard-write"]);
  await t.go(`${at}/write`);
  await t.area().fill("انقل الجدول");
  await t.tap("انسخها رسالة");
  await t.says("نُسخت الرسالة");
  ok((await copied()).includes("انقل الجدول"), "nothing was copied");
  await t.go(`${at}/questions`);
  const n = Number(/من (\d+)/.exec(await t.p.locator(".count").first().innerText())[1]);
  await t.tap("موافق");
  for (let i = 1; i < n; i++) await t.tap("لاحقًا");
  await t.tap("انسخ الأجوبة");
  await t.says("نُسخت الأجوبة");
  ok(/Q-0\d\d/.test(await copied()), "the answers were not copied");
  await t.go("#/");
  await t.settled();
  // many texts are asked for in one question, and a question is no change
  ok(!g.asked.some((x) => x.method !== "GET" && x.path !== "/graphql"), "something was sent all the same");
});
walk("مفتاح لا يملك الكتابة: سبب واحد وحل واحد", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    had = g.log(M, B).length;
  g.trouble = readOnly;
  await t.write("انقل الجدول");
  await t.p.locator(".err").filter({ hasText: "صلاحية الكتابة" }).waitFor();
  ok((await t.area().inputValue()) === "انقل الجدول", "the words are gone");
  await t.it("غيّر المفتاح").waitFor();
  await t.go(`${at}/questions`);
  await t.tap("موافق");
  await t.go(at);
  await t.says("لم يُحفظ اختيارك في المشروع");
  await t.p.locator(".toast").getByRole("button", { name: "غيّر المفتاح" }).click();
  await t.title("مفتاح GitHub");
  g.trouble = () => undefined;
  await t.tap("غيّر المفتاح");
  await t.tap("ادخل بمفتاح GitHub");
  await t.tap("عندي مفتاح");
  await t.p.getByLabel("مفتاح GitHub").fill(g.key);
  await t.p.keyboard.press("Enter");
  await t.title("اختر مشروعًا");
  await t.settled();
  // what was chosen is still here, and is saved now
  await same(() => g.log(M, B).length, had + 1, "commits", 14000);
});
walk("حد GitHub والمفتاح المنتهي", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    band = t.p.locator(".behind"),
    look = () => t.p.evaluate(() => dispatchEvent(new Event("online")));
  g.trouble = () => ({
    status: 403,
    headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 900) },
    message: "API rate limit exceeded",
  });
  await look();
  await band.filter({ hasText: "حد GitHub" }).waitFor();
  g.trouble = () => 401;
  await t.tap("أعد المحاولة");
  await band.filter({ hasText: "انتهى مفتاح GitHub" }).waitFor();
  ok(await t.p.locator(".names li").count(), "the page lost what it had");
  g.trouble = () => undefined;
  await look();
  await same(() => band.count(), 0, "the line that says why");
  // the key ends for good: a new one takes its place, and the name given here is still there
  await t.go("#/settings/project/marsa-2040");
  await t.p.getByLabel("الاسم", { exact: true }).fill("مرساي");
  await t.go("#/");
  g.key = "github_pat_second";
  await look();
  await t.tap("أدخل مفتاحًا جديدًا");
  await t.says("تجد مشروعك كما تركته");
  await t.tap("ادخل بمفتاح GitHub");
  await t.tap("عندي مفتاح");
  await t.p.getByLabel("مفتاح GitHub").fill(g.key);
  await t.p.keyboard.press("Enter");
  await t.p.locator(".names").getByText("مرساي").waitFor();
});
walk("رمز الدخول", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    has = () => t.p.evaluate((k) => JSON.stringify({ ...localStorage }).includes(k), g.key),
    field = t.p.getByLabel("رمز الدخول", { exact: true });
  await t.tap("الإعدادات");
  await t.row("رمز الدخول").click();
  await t.p.getByLabel("رمز الدخول الجديد").fill("واحة");
  await t.tap("احفظ الرمز");
  await t.says("6 خانات أو أكثر.");
  await t.p.getByLabel("رمز الدخول الجديد").fill("واحة-2040");
  await t.tap("احفظ الرمز");
  await t.says("حُفظ الرمز");
  ok(!(await has()), "the key is still there in plain words");
  await t.p.reload();
  await t.title("اكتب رمز الدخول");
  await field.fill("خطأ خطأ");
  await t.p.keyboard.press("Enter");
  await t.says("الرمز غير صحيح");
  await field.fill("واحة-2040");
  await t.p.keyboard.press("Enter");
  await t.title("رمز الدخول");
  await t.go("#/");
  await t.p.locator(".names li").first().waitFor();
});
walk("تسجيل الخروج يمسح كل شيء", async (open) => {
  const g = world(["marsa"]),
    t = await open(g);
  g.trouble = readOnly;
  await t.go(`${at}/questions`);
  await t.tap("موافق");
  await t.go("#/settings");
  await t.row("سجّل الخروج").click();
  await t.says("لم يصل إلى GitHub بعد: جواب واحد");
  await t.tap("سجّل الخروج");
  await t.title("مدار");
  const left = () =>
    t.p.evaluate(async () => ({
      keys: Object.keys(localStorage),
      bases: (await indexedDB.databases()).map((d) => d.name),
    }));
  await same(left, { keys: [], bases: [] }, "what is left");
});
walk("ذاكرة جديدة من الصفر", async (open) => {
  const g = world(["marsa"]),
    t = await open(g);
  await t.go("#/new/fresh");
  await t.p.getByLabel("اسم المشروع", { exact: true }).fill("معرض الربيع");
  await t.p.getByLabel("واسمه في GitHub بحروف إنجليزية").fill("spring-expo");
  await t.tap("التالي");
  await t.title("أنشئ مستودعه في GitHub");
  ok(
    (await t.it("افتح صفحة GitHub").getAttribute("href")).includes("name=spring-expo&visibility=private"),
    "the address for a new repository",
  );
  await t.tap("أنشأته");
  await t.tap("جهّز الملفات");
  await t.says("لم يظهر المستودع بعد");
  g.add("tester/spring-expo");
  await t.tap("جهّز الملفات");
  await t.says("جُهزت ذاكرة معرض الربيع");
  await t.title("معرض الربيع");
  ok(g.paths("tester/spring-expo").includes("START_HERE.md"), "the first files");
  await t.go("#/");
  await same(() => t.p.locator(".names li").count(), 2, "projects");
});
walk("إضافة مشروع وترتيبه وإزالته", async (open) => {
  const g = world(["marsa", "raff"]),
    t = await open(g),
    names = () => t.p.locator(".names .name").allInnerTexts();
  g.add("tester/garden", { about: "حديقة البيت" });
  g.commit("tester/garden", "بداية", { "README.md": "# حديقة البيت\n" });
  await t.tap("الإعدادات");
  await t.row("أضف مشروعًا").click();
  await t.tap(/^garden/);
  await t.says(/^أُضيف /);
  await t.go("#/settings/project/garden");
  await t.p.getByLabel("الاسم", { exact: true }).fill("الحديقة");
  await t.p.getByRole("radio").nth(2).click();
  await t.tap("ارفعه");
  await t.tap("ارفعه");
  await t.go("#/");
  await same(async () => (await names())[0], "الحديقة", "the first name");
  await same(async () => (await names()).length, 3, "names");
  await t.go("#/settings/project/garden");
  await t.tap("انتهى هذا المشروع");
  await t.go("#/");
  await same(async () => (await names()).length, 2, "names that go on");
  await t.tap("المشاريع المنتهية، 1");
  await same(async () => (await names()).at(-1), "الحديقة", "the ended one");
  await t.go("#/settings/project/garden");
  await t.tap("أزله من الموقع");
  await t.says("أُزيل الحديقة من الموقع");
  await t.tap("تراجع");
  await t.go("#/settings/projects");
  await t.row("الحديقة").waitFor();
  ok(g.paths("tester/garden").length === 1, "a repository was changed");
});
walk("يفتح بلا اتصال بعد أول زيارة", async (open) => {
  const g = world(["marsa"]),
    t = await open(g);
  await t.p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 });
  g.trouble = () => "offline";
  await t.c.setOffline(true);
  await t.p.reload();
  await t.p.locator(".names li").first().waitFor();
  await t.says("لا يوجد اتصال. تقرأ الآن نسخة محفوظة.");
  await t.go(`${at}/file/AGENTS.md`);
  await t.p.locator("main.read [data-line]").first().waitFor();
  await t.c.setOffline(false);
});
walk("البحث بلوحة المفاتيح، ثم الرجوع إليه", async (open) => {
  const g = world(["marsa"]),
    t = await open(g),
    field = t.p.locator("input[type=search]");
  await t.p.keyboard.press("Slash");
  await same(() => field.evaluate((e) => e === document.activeElement), true, "the field is ready to be written in");
  await field.fill("الممشى");
  await t.p.locator(".row").first().waitFor();
  await t.p.keyboard.press("ArrowDown");
  await t.p.keyboard.press("ArrowDown");
  const took = await t.p.evaluate(() => document.activeElement.getAttribute("href"));
  ok(took?.startsWith("#/"), "the arrows do not reach the list");
  await t.p.keyboard.press("Enter");
  await same(t.at, took, "the page");
  await t.p.keyboard.press("Escape");
  await same(() => field.inputValue(), "الممشى", "the words that were searched for");
  await same(() => t.p.evaluate(() => document.activeElement.getAttribute("href")), took, "the line that was taken");
  await t.p.keyboard.press("Escape");
  await t.title("اختر مشروعًا");
});
walk("الرجوع يعيد القارئ إلى مكانه", async (open) => {
  const g = world(["marsa"]),
    t = await open(g, { height: 560 }),
    back = t.p.locator(".top .back"),
    place = async () => {
      const b = await back.boundingBox();
      return [Math.round(b.x + b.width), Math.round(b.y)];
    };
  await t.tap(MARSA);
  const at0 = await place();
  await back.filter({ hasText: "المشاريع" }).waitFor();
  await t.tap(/^ما الجديد/);
  await t.title("ما الجديد");
  const row = t.p.locator(".row").nth(9);
  await row.scrollIntoViewIfNeeded();
  const top = await t.p.evaluate(() => scrollY);
  ok(top > 100, "the page is too short for this walk");
  const to = await row.getAttribute("href");
  await row.click();
  await same(t.at, to, "the change");
  await same(() => t.p.evaluate(() => scrollY), 0, "a new page begins at its top");
  await back.filter({ hasText: "ما الجديد" }).waitFor();
  ok(JSON.stringify(await place()) === JSON.stringify(at0), "the way back moved");
  await back.click();
  await same(() => t.p.evaluate((x) => Math.abs(scrollY - x) < 3, top), true, "the place on the page");
  await same(() => t.p.evaluate(() => document.activeElement.getAttribute("href")), to, "the line that was taken");
  await t.p.goBack();
  await t.title(MARSA);
  await t.p.goForward();
  await t.title("ما الجديد");
  // an address that is opened by itself leads up
  await t.p.goto("about:blank");
  await t.p.goto(`${HOME}${at}/decisions`);
  await back.filter({ hasText: "الملفات" }).click();
  await t.title("الملفات");
  await back.click();
  await t.title(MARSA);
  await back.click();
  await t.title("اختر مشروعًا");
  await same(() => back.count(), 0, "ways back from the first page");
});
walk("قراءة ملف والكتابة عن جملة فيه", async (open) => {
  const g = world(["marsa"]),
    t = await open(g);
  await t.go(`${at}/file/project/CURRENT_STATUS.md`);
  await t.p.locator("main.read .page p").first().waitFor();
  const words = await t.p.evaluate(() => {
    const e = document.querySelector("main.read .page p"),
      r = document.createRange();
    r.selectNodeContents(e);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    return e.innerText.trim();
  });
  await t.tap("اكتب لـ Claude عن هذا");
  await t.title("ماذا تريد من Claude؟");
  ok((await t.p.locator("blockquote").innerText()).trim().slice(0, 40) === words.slice(0, 40), "the words did not come along");
  await t.area().fill("وضّح هذه الجملة");
  await t.tap("أرسل");
  await t.title("حُفظت ملاحظتك");
  ok(/project\/CURRENT_STATUS\.md#L\d+/.test(notes(g).at(-1)), "the note does not name the place");
  await t.p.locator(".back").click();
  await t.p.locator("main.read .page").waitFor();
});
const PAGES = [
  "#/",
  "#/search",
  "#/search?q=%D8%A7%D9%84%D9%85%D9%85%D8%B4%D9%89",
  "#/settings",
  "#/settings/projects",
  "#/settings/project/marsa-2040",
  "#/settings/key",
  "#/settings/code",
  "#/settings/phone",
  "#/settings/out",
  "#/new",
  "#/new/fresh",
  "#/share?text=%D8%AC%D8%B1%D9%91%D8%A8%20https%3A%2F%2Fexample.com%2Fmaps",
  "#/nowhere",
  at,
  `${at}/write`,
  `${at}/questions`,
  `${at}/questions?all=1`,
  `${at}/questions?offers=1`,
  `${at}/questions?id=Q-001`,
  `${at}/notes`,
  `${at}/notes?id=N-001`,
  `${at}/notes/connect`,
  `${at}/notes/start`,
  `${at}/refs`,
  `${at}/refs/library`,
  `${at}/refs?id=V-001&in=library`,
  `${at}/refs/add`,
  `${at}/news`,
  `${at}/files`,
  `${at}/files?dir=.`,
  `${at}/files/check`,
  `${at}/decisions`,
  `${at}/decisions?id=D-001`,
  `${at}/work`,
  `${at}/file/AGENTS.md`,
  `${at}/file/nothing.md`,
];
for (const size of SIZES)
  walk(`كل الصفحات بعرض ${size[0]}`, async (open) => {
    const wrong = await everyPage(open, world(), PAGES, size);
    ok(!wrong.length, wrong.join("\n"));
  });
walk("أسماء إنجليزية طويلة", async (open) => {
  const g = world(["marsa"]),
    full = "demo/harbour-district-visual-library",
    name = "Harbour District Visual Library",
    wrong = [];
  g.add(full);
  g.commit(full, "start", {
    "README.md": `# ${name}\n\nA shelf of maps and posters for the plan of the harbour. It holds nothing else.\n`,
    "ORDER_OF_WORK.md": "# LATEST_ORDER_OF_WORK\n\nFirst the maps, then the posters.\n",
  });
  const t = await open(g);
  /** where the words of these elements begin and end, and on how many lines they stand */
  const lines = (of) =>
    t.p.evaluate(
      (of) =>
        [...document.querySelectorAll(of)].map((e) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          const all = [...r.getClientRects()];
          return {
            says: e.textContent,
            left: Math.round(Math.min(...all.map((x) => x.left))),
            right: Math.round(Math.max(...all.map((x) => x.right))),
            lines: new Set(all.map((x) => Math.round(x.top))).size,
          };
        }),
      of,
    );
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [820, 1180],
    [390, 844],
    [360, 640],
  ]) {
    await t.p.setViewportSize({ width, height });
    await t.go("#/");
    const names = await lines(".name"),
      edge = Math.max(...names.map((x) => x.right));
    if (!names.some((x) => x.says === name)) wrong.push(`${width}: ${name} is not on the first page`);
    for (const x of names) {
      // on the smallest phone a second line is better than small letters
      if (x.lines > (width < 380 ? 2 : 1)) wrong.push(`${width}: ${x.says} stands on ${x.lines} lines`);
      if (edge - x.right > 2) wrong.push(`${width}: ${x.says} begins ${edge - x.right}px from the edge`);
      if (x.left < 12) wrong.push(`${width}: ${x.says} runs out of the page`);
    }
    await t.p.locator(".names a").filter({ hasText: name }).click();
    await t.title(name);
    const [head] = await lines("#main h1"),
      say = (await lines("#main .say"))[0];
    if (head.lines > (width < 1000 ? 2 : 1)) wrong.push(`${width}: the heading stands on ${head.lines} lines`);
    if (say?.says.trim() !== "A shelf of maps and posters for the plan of the harbour.") wrong.push(`${width}: it says ${say?.says}`);
    if (width > 1000 && head.left < width * 0.42) wrong.push(`${width}: the heading runs into the scene`);
  }
  await t.go("#/p/harbour-district-visual-library/files?dir=.");
  await t.row("LATEST_ORDER_OF_WORK").waitFor();
  ok(!wrong.length, wrong.join("\n"));
});
for (const part of [0, 1, 2])
  walk(`إتاحة الوصول ${part + 1}`, async (open) => {
    const g = world(),
      t = await open(g, part === 1 ? { phone: true } : {}),
      all = [];
    for (const h of PAGES.filter((_, i) => i % 3 === part)) {
      await t.go(h);
      await t.p.waitForTimeout(220);
      all.push(...(await strict(t, h)));
    }
    ok(!all.length, all.join("\n"));
  });
walk("إتاحة الوصول: قبل الدخول", async (open) => {
  const g = world(["marsa"]),
    t = await open(g, { out: true, phone: true }),
    all = [...(await strict(t, "door"))];
  await t.tap("ادخل بمفتاح GitHub");
  all.push(...(await strict(t, "make")));
  await t.tap("عندي مفتاح");
  all.push(...(await strict(t, "paste")));
  await t.p.getByLabel("مفتاح GitHub").fill(g.key);
  await t.p.keyboard.press("Enter");
  await t.title("لم نجد ذاكرتك");
  all.push(...(await strict(t, "none")));
  await t.tap("ابدأ ذاكرة جديدة");
  await t.title("ذاكرة جديدة");
  all.push(...(await strict(t, "start")));
  await t.tap("رجوع");
  await t.tap("افتح مستودعاتك كما هي");
  await t.title("اختر مشاريعك");
  all.push(...(await strict(t, "choose")));
  ok(!all.length, all.join("\n"));
});
walk("المشهد: المجرة والدماغ ونجمة الملف", async (open) => {
  const g = world(),
    t = await open(g, { scene: true, still: false });
  await t.p.locator("canvas").first().waitFor();
  await t.p.waitForTimeout(1500);
  const lit = () => brightness(t);
  ok((await lit()) > 20, "the sky is dark");
  await t.tap(MARSA);
  await t.p.waitForTimeout(2500);
  ok((await lit()) > 20, "the brain is dark");
  await t.go(`${at}/file/AGENTS.md`);
  await t.p.waitForTimeout(800);
  if (shots) await t.p.screenshot({ path: `${shots}/brain.png` });
});

await run();
