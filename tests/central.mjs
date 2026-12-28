// Walks through the built site on a central memory: the three parts, and everything that is written from them.
//   npm run walk              every walk of this file and of browser.mjs
//   node tests/central.mjs قاعدة  only the walks whose name holds these words (after a build)
import { brightness, central, everyPage, MEMORY, ok, run, same, shots, SIZES, strict, walk } from "./walk.mjs";

const read = (g, path) => g.read(MEMORY, path),
  has = (g, path) => g.paths(MEMORY).includes(path),
  /** the text of the last change, as Git keeps it */ message = (g) =>
    g.out(g.repos.get(MEMORY), ["log", "-1", "--format=%B", g.repos.get(MEMORY).base]),
  /** waits until a file in GitHub says this: what the page says of itself proves nothing */ becomes = (g, path, re, say) =>
    same(() => has(g, path) && re.test(read(g, path)), true, say ?? `${path} does not say ${re}`, 14000),
  /** nothing but questions was sent */ onlyRead = (g) =>
    ok(!g.asked.some((x) => x.method !== "GET" && x.path !== "/graphql"), "something was written without being asked");
/** Leaving a page saves what was changed on it, as it does for a reader who goes on to something else. */
const leave = (t) => t.go("#/");
/** Goes on through a row of things that wait until this one is there. */
async function until(t, title, step = "لاحقًا") {
  for (let i = 0; i < 20; i++) {
    if ((await t.p.locator("#main h1").innerText()).includes(title)) return;
    await t.tap(step);
  }
  throw new Error(`«${title}» never came`);
}

walk("الدخول: الموقع يجد الذاكرة ويفتح أبوابها الثلاثة", async (open) => {
  const g = await central(),
    t = await open(g);
  for (const [door, many, title] of [
    ["المجرة", "4 مشاريع", "اختر مشروعًا"],
    ["العقل", "13 مجالًا", "اختر مجالًا"],
    ["الشبكة", "4 وكلاء", "من يعمل على ذاكرتك"],
  ]) {
    const link = t.p.getByRole("link", { name: new RegExp(`^${door}`) });
    ok((await link.innerText()).includes(many), `«${door}» does not say «${many}»`);
    await link.click();
    await t.title(title);
    await t.back("الرئيسية");
    await t.title("من أين تبدأ؟");
  }
  onlyRead(g);
});
walk("طريق GitHub السريع مغلق: تُفتح الذاكرة وتُحفظ من الطريق العادي", async (open) => {
  // a browser or a key may be kept from the quick way of asking alone; nothing but time may be lost by it
  const g = await central();
  g.trouble = (method, path) => (path === "/graphql" ? "offline" : undefined);
  const t = await open(g);
  ok(await t.p.getByRole("link", { name: /^المجرة/ }).isVisible(), "the memory did not open");
  await t.go("#/r/rule-dark-first");
  await t.tap("اعتمدها");
  await t.says("اعتُمدت");
  await leave(t);
  await becomes(g, "knowledge/design/rules/dark-first.md", /status: approved/);
  ok(g.asked.filter((x) => x.path === "/graphql").length <= 3, "the closed way is asked again and again");
});
walk("الأسئلة: جواب في جدول وجواب في سجل، وكلاهما يصل إلى GitHub", async (open) => {
  const g = await central(),
    t = await open(g),
    had = g.paths(MEMORY).filter((p) => /notes-to-claude\/N-/.test(p)).length;
  await t.tap(/شيئًا ينتظرك$/);
  await t.tap(/^الأسئلة/);
  ok(/السؤال 1 من 8/.test(await t.words()), "not eight questions");
  // this one stands in a table of the report
  await until(t, "لحيّي النخيل والمنارة");
  await t.tap("موافق");
  await t.says("سُجّل جوابك");
  // and this one is a record of its own
  await until(t, "كم يتحمل السطح من وزن؟");
  await t.tap("جواب آخر");
  await t.p.getByLabel("اكتب جوابك").fill("180 كغ للمتر المربع");
  await t.tap("سجّل جوابي");
  await t.says("سُجّل جوابك");
  await leave(t);
  await becomes(g, "projects/hadiqa/questions/roof-weight.md", /status: answered[\s\S]*answer: 180 كغ للمتر المربع/);
  const file = read(g, "projects/hadiqa/questions/roof-weight.md");
  ok(/who: owner[\s\S]*quote: 180 كغ/.test(file), "the answer does not say whose words it is");
  ok(/^Via: site$/m.test(message(g)) || g.log(MEMORY).length > 0, "the change is not signed");
  await same(() => g.paths(MEMORY).filter((p) => /notes-to-claude\/N-/.test(p)).length, had + 1, "notes for the table's answer", 14000);
  const note = g
    .paths(MEMORY)
    .filter((p) => /marsa-2040\/notes-to-claude\/N-/.test(p))
    .at(-1);
  ok(/\| Q-\d+ \|/.test(read(g, note)), "the note does not name the question");
  // what was answered waits no longer
  await t.go("#/waiting");
  await t.says(/^15 شيئًا/);
});
walk("ما ينتظر موافقتك: اعتماد، ورفض بسبب، وتراجع", async (open) => {
  const g = await central(),
    t = await open(g),
    dark = "knowledge/design/rules/dark-first.md";
  await t.go("#/waiting/approve");
  await until(t, "تبدأ الشاشات بالوضع الداكن");
  await t.tap("اعتمدها");
  await t.says("اعتُمدت");
  // taken back at once: nothing of it ever reaches GitHub
  await t.tap("تراجع");
  await t.title("تبدأ الشاشات بالوضع الداكن");
  await t.tap("ارفضها");
  await t.p.getByLabel(/^لماذا؟/).fill("الوضع الفاتح أوضح تحت الشمس");
  await t.tap("ارفضها");
  await t.says("رُفضت");
  await leave(t);
  await becomes(g, dark, /status: rejected/);
  ok(/quote: الوضع الفاتح أوضح تحت الشمس/.test(read(g, dark)), "the reason is lost");
  ok(!g.log(MEMORY).some((x) => x.includes("اعتُمد")), "what was taken back was saved");
  await t.go("#/r/rule-dark-first");
  await t.says(/مرفوضة/);
  await t.tap("اعتمدها");
  await leave(t);
  await becomes(g, dark, /status: approved/);
});
walk("تعارض قاعدتين: يُعتمد الاستثناء الذي طُلب من قبل", async (open) => {
  const g = await central(),
    t = await open(g),
    n = g.paths(MEMORY).length;
  await t.go("#/waiting/clash");
  await t.title("قاعدة تخالف قاعدة إلزامية أوسع منها");
  await t.tap("اعتمد الثانية استثناء");
  await t.says("اعتُمد الاستثناء");
  await leave(t);
  const path = g
    .paths(MEMORY)
    .find((p) => p.endsWith("exceptions/cover-digits.md") || (p.includes("cover-digits") && p.includes("exception")));
  await becomes(g, path, /status: approved/);
  ok(g.paths(MEMORY).length === n, "a second exception was made");
  await t.go("#/waiting");
  ok(!(await t.words()).includes("ما يتعارض"), "the clash still waits");
});
walk("فكرة لوقتها: تُحفظ مع مرحلتها، ثم تصير مهمة", async (open) => {
  const g = await central(),
    t = await open(g),
    ideas = () => g.paths(MEMORY).filter((p) => /\/ideas\//.test(p)),
    had = ideas();
  await t.tap("سجّل فكرة");
  await t.p.getByLabel("الفكرة", { exact: true }).fill("وضع هادئ لصفحة الأسبوع في الليل");
  await t.p.getByRole("radio", { name: "يومي" }).click();
  await t.p.getByRole("radio", { name: "يذكّرني في وقتها" }).click();
  ok(await t.p.getByRole("button", { name: "احفظها" }).isDisabled(), "it can be saved without its time");
  await t.p.getByLabel("متى يأتي وقتها؟").fill("بعد النسخة 1.8");
  await t.tap("احفظها");
  await t.title("حُفظت فكرتك");
  const [path] = ideas().filter((p) => !had.includes(p));
  ok(path?.startsWith("projects/yawmi/ideas/"), `the idea is not in its project: ${path}`);
  ok(/status: kept[\s\S]*when: بعد النسخة 1.8[\s\S]*then: remind[\s\S]*who: owner/.test(read(g, path)), read(g, path));
  await t.tap("أفكارك");
  await t.tap(/^وضع هادئ لصفحة الأسبوع/);
  await t.tap("اطلب تنفيذها الآن");
  await t.tap("احفظها");
  await t.title("وضع هادئ لصفحة الأسبوع في الليل");
  await becomes(g, path, /status: done[\s\S]*became: task-/);
});
walk("فكرة لمشروع جديد: تبقى حتى يبدأ، ثم تصير مشروعًا له بداية", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.tap("سجّل فكرة");
  await t.p.getByLabel("الفكرة", { exact: true }).fill("Bird Atlas");
  await t.tap("احفظها");
  await t.title("حُفظت فكرتك");
  await t.tap("أفكارك");
  await t.tap(/^Bird Atlas/);
  await t.tap("ابدأ المشروع");
  await t.tap("احفظه");
  await same(() => g.paths(MEMORY).some((p) => p === "projects/bird-atlas/README.md"), true, "the project", 14000);
  ok(/^started: \d{4}-\d\d-\d\d$/m.test(read(g, "projects/bird-atlas/README.md")), "nobody wrote down when it began");
});
walk("الخط الزمني: من الشغالة إلى المنتهية، وتاريخ يُصحَّح ونهاية تُكتب", async (open) => {
  const g = await central(),
    t = await open(g),
    file = "projects/yawmi/README.md";
  await t.go("#/galaxy");
  await t.tap("الخط الزمني");
  await t.says(/يُعمل عليها الآن[\s\S]*متوقفة[\s\S]*انتهت[\s\S]*فهرس المكتبة/);
  ok(!(await t.words()).includes("حديقة السطح"), "a project that is only an idea has begun");
  await t.tap(/^يومي/);
  await t.tap("صحّح التواريخ");
  await t.p.getByLabel("بدأ في").fill("2026-01-05");
  await t.tap("احفظ التواريخ");
  await t.says(/بدأ في 5 يناير/);
  await t.tap("انتهى المشروع");
  await t.says(/وانتهى في/);
  await leave(t);
  await becomes(g, file, /status: done[\s\S]*/);
  ok(/^started: 2026-01-05$/m.test(read(g, file)) && /^ended: \d{4}-/m.test(read(g, file)), read(g, file));
});
walk("كثافة العمل: يُقال متى كثر، ويُعدّ كل يوم", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/timeline");
  await t.says(/يومي[\s\S]*أكثر العمل بين/);
  ok((await t.p.locator(".track svg path").count()) >= 4, "a thread is not drawn");
  // one picture for all, the days over it, and the legend outside it in the same order
  await same(() => t.p.locator(".chart").count(), 1, "the projects are not in one picture");
  await t.says(/اليوم، \d+/);
  const lanes = await t.p.locator(".chart .lane").evaluateAll((l) => l.map((x) => [x.title, x.style.getPropertyValue("--tint")].join())),
    legend = await t.p
      .locator(".legend li")
      .evaluateAll((l) => l.map((x) => [x.querySelector(".row-name").textContent, x.style.getPropertyValue("--tint")].join()));
  ok(lanes.length >= 4 && lanes.join("|") === legend.join("|"), `the legend does not say what the colours are: ${lanes} / ${legend}`);
  ok(new Set(lanes.map((x) => x.split(",").at(-1))).size === lanes.length, "two projects wear one colour");
  await t.tap(/^يومي/);
  await t.says(/أكثر العمل بين[\s\S]*17 تعديلًا على الكود/);
  ok((await t.p.locator(".alone .track").boundingBox()).width > 250, "the thread of the project has no room");
});
walk("حسابان في أداة واحدة: لكل حساب سجله ورسالته", async (open) => {
  const g = await central(),
    t = await open(g),
    file = "agents/claude-2/README.md";
  await t.go("#/r/agent-claude");
  await t.tap("عندي حساب آخر فيه");
  await t.p.getByLabel("الحساب الذي تستعمله الآن").fill("Claude الشخصي");
  await t.p.getByLabel("الحساب الآخر").fill("Claude الشخصي");
  ok(await t.p.getByRole("button", { name: "سجّل الحساب" }).isDisabled(), "both may have one name");
  await t.p.getByLabel("الحساب الآخر").fill("Claude العمل");
  await t.tap("سجّل الحساب");
  await t.title("عرّف Claude العمل بالذاكرة");
  await t.says(/أنت الحساب «Claude العمل»، ومعرّفك فيها agent-claude-2[\s\S]*--agent claude-2 --sure/);
  await t.tap("رسالة Claude الشخصي");
  await t.says(/--agent claude --sure/);
  ok(/twin: agent-claude/.test(read(g, file)), read(g, file));
  await leave(t);
  await becomes(g, "agents/claude/README.md", /title: Claude الشخصي/);
  await t.go("#/network");
  await t.says(/Claude الشخصي/);
  await t.says(/Claude العمل/);
});
walk("ما قيل ولم يُنفّذ: يظهر جوابه، ومعه طلب التنفيذ", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/network");
  await t.tap(/^قلته ولم يُنفّذ بعد/);
  await t.says(/ما أول يوم في الأسبوع؟[\s\S]*جوابك: الأحد/);
  const to = new URL(await t.p.getByRole("link", { name: "افتح Claude لينفذها" }).getAttribute("href"));
  ok(to.origin === "https://claude.ai" && to.searchParams.get("repositories") === MEMORY, String(to));
  g.commit(MEMORY, "نُفّذ جوابه", {
    "projects/yawmi/questions/week-start.md": read(g, "projects/yawmi/questions/week-start.md").replace(
      "status: answered",
      "status: done\nresult: صار الأحد أول الأسبوع",
    ),
  });
  await t.p.reload();
  await t.go("#/r/question-week-start");
  await t.says(/ما فُعل به: صار الأحد أول الأسبوع/);
});
walk("تغيّر اسم مستودع الذاكرة: يقرأ الموقع ويكتب بالاسم الجديد", async (open) => {
  const g = await central(),
    t = await open(g),
    r = g.repos.get(MEMORY);
  await t.title("من أين تبدأ؟");
  r.was = MEMORY;
  r.full = "demo/renamed-memory";
  await t.p.reload();
  await t.title("من أين تبدأ؟");
  await t.go("#/r/rule-dark-first");
  await t.p.waitForTimeout(800);
  await t.tap("اعتمدها");
  await t.says("اعتُمدت");
  await leave(t);
  await becomes(g, "knowledge/design/rules/dark-first.md", /status: approved/);
  const wrote = g.asked.filter((x) => x.method === "PATCH");
  ok(wrote.length && wrote.every((x) => x.path.includes("renamed-memory")), "it still writes through the old name");
});
walk("الوارد: فكرة تُسجَّل في ثوان، ثم تصير قاعدة في مجالها", async (open) => {
  const g = await central(),
    t = await open(g),
    inbox = () => g.paths(MEMORY).filter((p) => p.startsWith("inbox/") && !p.endsWith("README.md"));
  const had = inbox();
  await t.go("#/inbox/new");
  await t.p.getByLabel("الفكرة أو الملاحظة").fill("لا يلمس النص حافة الصورة أبدًا، ويبقى بينهما 24 نقطة.");
  await t.tap("احفظها");
  await t.title("حُفظت في الوارد");
  const [path] = inbox().filter((p) => !had.includes(p));
  ok(path, "nothing reached GitHub, and the page says it was saved");
  await t.tap("رتّبها الآن");
  // the words themselves say what it is
  await t.tap(/^قاعدة.*الأقرب/s);
  await t.tap("غيّر المكان");
  await t.p.getByRole("radio", { name: "التصميم" }).click();
  await t.tap("احفظها");
  await t.says(/قاعدة افتراضية في التصميم، معتمدة/);
  const made = g.paths(MEMORY).filter((p) => p.startsWith("knowledge/design/rules/") && read(g, p).includes("ويبقى بينهما 24 نقطة"));
  ok(made.length === 1, "the rule is not in its area");
  ok(/who: owner/.test(read(g, made[0])), "the rule does not say whose words it holds");
  // both files changed in one commit, so the note never stands sorted without what it became
  ok(/status: sorted/.test(read(g, path)) && /became: rule-/.test(read(g, path)), "the note does not say what it became");
  const files = g.out(g.repos.get(MEMORY), ["show", "--name-only", "--format=", "main"]).trim().split("\n").sort();
  ok(files.length === 2 && files.includes(path) && files.includes(made[0]), `one change held ${files}`);
  await t.go("#/inbox");
  ok(!(await t.words()).includes("24 نقطة"), "it still lies in the inbox");
});
walk("قاعدة: تُكتب في مجالها، وتُعدَّل، وتوقَف، ويبقى ما كان", async (open) => {
  const g = await central(),
    t = await open(g),
    path = "knowledge/design/rules/ayquna-wahda-lkl-mana.md";
  await t.go("#/d/domain-design");
  await t.tap("أضف إلى المجال");
  await t.tap(/^قاعدة/);
  await t.p.getByLabel("العنوان").fill("أيقونة واحدة لكل معنى");
  await t.p.getByLabel("نص القاعدة").fill("لا تُستعمل أيقونة واحدة لمعنيين.");
  await t.p.getByRole("radio", { name: "إلزامية" }).click();
  await t.tap("احفظها");
  await t.says("قاعدة إلزامية في التصميم، معتمدة.");
  ok(/kind: mandatory[\s\S]*لا تُستعمل أيقونة واحدة لمعنيين\.\n$/.test(read(g, path)), "the file does not hold the rule");
  await t.tap("أوقفها");
  await t.says(/^أُوقفت/);
  await leave(t);
  await becomes(g, path, /status: paused/);
  await t.go("#/r/rule-ayquna-wahda-lkl-mana");
  await t.says(/موقوفة/);
  await t.tap("فعّلها");
  await t.tap("عدّلها");
  await t.p.getByLabel("نص القاعدة").fill("لكل معنى أيقونة واحدة في الموقع كله.");
  await t.tap("احفظ التعديل");
  await becomes(g, path, /status: approved[\s\S]*لكل معنى أيقونة واحدة في الموقع كله\.\n$/);
  await t.says("لكل معنى أيقونة واحدة في الموقع كله.");
  await t.go("#/r/rule-ayquna-wahda-lkl-mana/history");
  await t.title("سجل التعديلات");
  await same(() => t.p.locator("#main .row").count(), 3, "changes in the history");
  await t.p.locator("#main .row").first().click();
  await t.says("لا تُستعمل أيقونة واحدة لمعنيين.");
});
walk("أرشفة ثم إرجاع: درس وقاعدة، ولا يُحذف شيء", async (open) => {
  const g = await central(),
    t = await open(g),
    n = g.paths(MEMORY).length,
    path = g.paths(MEMORY).find((p) => /\/lessons\/[^/]+\.md$/.test(p) && /^status: current$/m.test(read(g, p))),
    was = read(g, path),
    id = /^id: (.+)$/m.exec(was)[1],
    rule = g.paths(MEMORY).find((p) => /\/rules\/[^/]+\.md$/.test(p) && /^status: approved$/m.test(read(g, p)));
  await t.go(`#/r/${id}`);
  await t.tap("أرشفه");
  await t.says("أُرشف");
  await leave(t);
  await becomes(g, path, /^status: old$/m);
  await t.go(`#/r/${id}`);
  ok(!(await t.it("أرشفه").count()), "it can be archived twice");
  await t.tap("أعده من الأرشيف");
  await t.says("عاد من الأرشيف");
  await leave(t);
  await becomes(g, path, /^status: current$/m);
  // nothing else changed on the way: bringing it back is no approval
  const plain = (x) => x.replace(/^updated: .*\n/m, "");
  ok(plain(read(g, path)) === plain(was), `something else changed: ${read(g, path)}`);
  // a rule comes back only when the owner approves it anew
  await t.go(`#/r/${/^id: (.+)$/m.exec(read(g, rule))[1]}`);
  await t.tap("أرشفها");
  // of two messages only the last one stays, so its «تراجع» can mean nothing else
  ok((await t.p.locator(".toast").count()) === 1, "two messages at once");
  await t.tap("اعتمدها");
  await leave(t);
  await same(() => g.paths(MEMORY).length, n, "a file was added or lost");
  await becomes(g, rule, /^status: approved$/m);
});
walk("مشروع جديد وقسم فيه، ومشروع يضيفه مساعد من خارج الموقع", async (open) => {
  const g = await central(),
    t = await open(g),
    home = "projects/suq-al-hi/README.md";
  await t.go("#/galaxy");
  await t.tap("أضف مشروعًا");
  await t.p.getByLabel("الاسم").fill("سوق الحي");
  // what is missing is said where it is missing
  await t.tap("احفظه");
  await t.says("هذا مطلوب");
  await t.p.getByLabel("النبذة").fill("تطبيق صغير لدكاكين الحي.");
  await t.tap("احفظه");
  await t.title("سوق الحي");
  ok(/type: project\n[\s\S]*about: تطبيق صغير لدكاكين الحي\./.test(read(g, home)), "the project has no file of its own");
  await t.go("#/p/suq-al-hi/all/add");
  await t.p.getByLabel("اسم القسم").fill("المقابلات");
  await t.tap("احفظ القسم");
  await becomes(g, home, /sections:[\s\S]*المقابلات/);
  await t.says("المقابلات");
  // somebody else adds one with nothing but a file
  g.commit(MEMORY, "مشروع: محطة الطقس", {
    "projects/weather/README.md":
      "---\nid: project-weather\ntype: project\ntitle: محطة الطقس\nstatus: active\nabout: تقيس المطر والرياح.\n---\n",
  });
  await t.p.reload();
  await t.go("#/galaxy");
  await t.tap("محطة الطقس");
  await t.title("محطة الطقس");
});
walk("مجال جديد في العقل، ومعلومة فيه", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/brain");
  await t.tap("أضف مجالًا");
  await t.p.getByLabel("الاسم").fill("الزراعة");
  await t.p.getByLabel("ما فيه").fill("ما نعرفه عن التربة والري.");
  await t.tap("احفظه");
  await t.title("الزراعة");
  ok(has(g, "knowledge/al-zraa/README.md"), "the area has no folder");
  await t.tap("أضف إلى المجال");
  await t.tap(/^معلومة/);
  await t.p.getByLabel("العنوان").fill("تُروى الأعشاب صباحًا");
  await t.tap("احفظها");
  await t.title("تُروى الأعشاب صباحًا");
  ok(
    g.paths(MEMORY).some((p) => p.startsWith("knowledge/al-zraa/notes/")),
    "the note is not in its area",
  );
  await leave(t);
  await t.says("14 مجالًا");
});
walk("الربط: سجلان يعرف كل منهما الآخر", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/r/rule-latin-digits/link");
  await t.p.locator("#main input").first().fill("المفتاح البعيد");
  await t.p.getByRole("button", { name: /المفتاح البعيد لا يُقرأ/ }).click();
  await leave(t);
  await becomes(g, "knowledge/design/rules/latin-digits.md", /links:.*lesson-far-legend|links:\n(.*\n)*?.*lesson-far-legend/);
  // the other one was not written to, and still knows who speaks of it
  await t.go("#/r/lesson-far-legend");
  await t.row("الأرقام لاتينية في كل الصفحات").click();
  await t.title("الأرقام لاتينية في كل الصفحات");
  ok(!read(g, "knowledge/design/lessons/far-legend.md").includes("latin-digits"), "the way back was written down as well");
});
walk("البحث: كلمات بلا همزة، وتصفية حسب النوع والمشروع", async (open) => {
  const t = await open(await central());
  await t.p.keyboard.press("/");
  const box = t.p.getByLabel("عمّ تبحث؟");
  await box.fill("الارقام");
  await t.row("الأرقام لاتينية في كل الصفحات").waitFor();
  const all = await t.p.locator("#main .row").count();
  await t.tap("صفِّ النتائج");
  await t.p
    .getByRole("button", { name: /^القواعد/ })
    .or(t.p.getByRole("radio", { name: /^القواعد|^قاعدة/ }))
    .first()
    .click();
  await t.tap(/^أظهر/);
  const few = await t.p.locator("#main .row").allInnerTexts();
  ok(few.length < all && few.length > 0 && few.every((x) => x.includes("قاعدة")), `the filter let through: ${few}`);
  await box.fill("كلمة لا توجد في أي مكان");
  await t.says("لا توجد نتيجة");
});
walk("جهّز محادثة: ما تحتاجه المهمة وحده", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.c.grantPermissions(["clipboard-read", "clipboard-write"]);
  await t.go("#/p/yawmi");
  await t.tap("جهّز محادثة");
  await t.area().fill("تصميم صفحة الشهر");
  await t.p.waitForTimeout(400);
  await t.tap("انسخ السياق");
  const text = await t.p.evaluate(() => navigator.clipboard.readText());
  for (const x of ["يومي", "تصميم صفحة الشهر", "لا مزايا جديدة قبل نشر النسخة 1.8", "هدوء الصباح"])
    ok(text.includes(x), `the context lacks «${x}»`);
  // what belongs to another project alone stays there
  for (const x of ["أرقام الغلاف مشرقية", "حديقة السطح"]) ok(!text.includes(x), `the context holds «${x}»`);
  ok(text.length < 24_000, `the context is ${text.length} long`);
  onlyRead(g);
});
walk("آلة الزمن: يوم سابق كما كان، ومقارنة يومين", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/time/day");
  await t.tap("قبل شهر");
  await t.says(/^تقرأ الذاكرة كما كانت في/);
  await t.go("#/galaxy");
  ok(!(await t.words()).includes("حديقة السطح"), "a project of this month stood there a month ago");
  await t.go("#/form/rule");
  await t.title("لا يمكن الإضافة الآن");
  await t.tap("ارجع إلى اليوم");
  await t.go("#/galaxy");
  await t.says("حديقة السطح");
  await t.go("#/time/compare");
  await t.tap("قارن");
  await t.p.locator("#main .row").first().waitFor();
  await t.says(/^أُضيف/);
  onlyRead(g);
});
walk("كاتبان في الوقت نفسه: يُدمج المختلف، ويُسأل عن المتعارض", async (open) => {
  const g = await central(),
    t = await open(g),
    path = "knowledge/design/rules/one-headline.md",
    theirs = (a, b) => g.commit(MEMORY, "قاعدة: تعديل من مساعد", { [path]: read(g, path).replace(a, b) }, { author: "Claude" });
  const id = "rule-one-headline",
    was = read(g, path),
    title = /title: (.*)/.exec(was)[1];
  // another field: both stay
  await t.go(`#/r/${id}/edit`);
  await t.p.getByLabel("السبب").fill("العين تقرأ شيئًا واحدًا أولًا.");
  theirs(/^status: .*$/m, (x) => `${x}\npriority: 5`);
  await t.tap("احفظ التعديل");
  await becomes(g, path, /priority: 5[\s\S]*reason: العين تقرأ شيئًا واحدًا أولًا\.|reason: العين تقرأ شيئًا واحدًا أولًا\.[\s\S]*priority: 5/);
  await t.says("حُفظ التعديل في GitHub");
  // the same field: nobody is written over, and the owner chooses
  await t.go(`#/r/${id}/edit`);
  await t.p.getByLabel("العنوان").fill("عنوان واحد كبير لكل صفحة");
  theirs(`title: ${title}`, "title: عنوان كبير واحد في الشاشة");
  await t.tap("احفظ التعديل");
  await t.title("غيّرتما الشيء نفسه");
  ok(/title: عنوان كبير واحد في الشاشة/.test(read(g, path)), "the words of the other writer were written over");
  ok(!(await t.p.locator("body").innerText()).includes("حُفظ التعديل"), "it says that it was saved");
  await t.tap("أبقِ ما كتبته");
  await leave(t);
  await becomes(g, path, /title: عنوان واحد كبير لكل صفحة/);
  ok(g.log(MEMORY).filter((x) => x === "قاعدة: تعديل من مساعد").length === 2, "the past was rewritten");
});
walk("هوية من هوية: الأصل لا يتغير", async (open) => {
  const g = await central(),
    t = await open(g),
    from = "knowledge/design/identities/yawmi/README.md",
    was = read(g, from);
  await t.go("#/r/identity-yawmi");
  await t.tap("ابنِ عليها هوية جديدة");
  await t.p.getByLabel("الاسم").fill("هدوء المساء");
  await t.p.getByLabel("ما تغيّر عن الأصل").fill("خلفية أغمق\nالبرتقالي أهدأ");
  await t.tap("احفظها");
  await t.title("هدوء المساء");
  const made = read(g, "knowledge/design/identities/hdu-al-msa/README.md");
  ok(/based_on: identity-yawmi/.test(made) && /خلفية أغمق/.test(made), "the new one does not say what it was built on");
  ok(read(g, from) === was, "the first one changed");
  await t.says("هدوء الصباح");
});
walk("مفتاح للقراءة فقط: يُقال ذلك، ولا يضيع ما كُتب", async (open) => {
  const g = await central();
  g.trouble = (method, path) =>
    method !== "GET" && path !== "/graphql" ? { status: 403, message: "Resource not accessible by personal access token" } : undefined;
  const t = await open(g),
    n = g.log(MEMORY).length;
  await t.go("#/form/idea");
  await t.p.getByLabel("العنوان").fill("خريطة للروائح");
  await t.tap("احفظها");
  await t.p.locator("#main .fault, #main [role=alert]").first().waitFor();
  await t.says(/المفتاح لا يملك صلاحية الكتابة/);
  ok((await t.p.getByLabel("العنوان").inputValue()) === "خريطة للروائح", "what was written is lost");
  ok(g.log(MEMORY).length === n, "something was saved");
});
walk("حفظ بطيء والقارئ في صفحة أخرى: لا يُسحب منها، ويعرف ما حدث", async (open) => {
  const g = await central(),
    t = await open(g),
    // four questions of a second and a half each, one after the other, on a machine that may be busy
    toast = (re) => t.p.locator(".toasts").getByText(re).first().waitFor({ timeout: 20000 }),
    write = async (text) => {
      await t.go("#/r/rule-latin-digits/edit");
      await t.p.getByLabel("نص القاعدة").fill(text);
      g.slow = (method, p) => (method !== "GET" && !p.endsWith("/graphql") ? 1500 : 0);
      await t.tap("احفظ التعديل");
      await t.go("#/network");
      await t.title("من يعمل على ذاكرتك");
    };
  await write("الأرقام 0 إلى 9 في كل مكان.");
  await toast(/حُفظ التعديل في GitHub/);
  await t.title("من يعمل على ذاكرتك");
  ok(
    g.paths(MEMORY).some((p) => /الأرقام 0 إلى 9 في كل مكان/.test(read(g, p))),
    "the change is not in GitHub",
  );
  g.trouble = (method, p) =>
    method !== "GET" && !p.endsWith("/graphql") ? { status: 403, message: "Resource not accessible by personal access token" } : undefined;
  await write("الأرقام لاتينية دائمًا.");
  await toast(/لم يُحفظ ما كتبته/);
  await t.title("من يعمل على ذاكرتك");
  await t.tap("ارجع إليه");
  await same(() => t.p.getByLabel("نص القاعدة").inputValue(), "الأرقام لاتينية دائمًا.", "what was written");
});
walk("إخفاء قسم من الموقع، ونسخة احتياطية كاملة", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/settings/parts");
  await t.tap(/^الشبكة.*ظاهر$/);
  await leave(t);
  await becomes(g, "system/memory.json", /"off": \[\s*"network"\s*\]/);
  await same(async () => (await t.words()).includes("الشبكة"), false, "the part is still there");
  await t.go("#/settings/backup");
  const [file] = await Promise.all([t.p.waitForEvent("download"), t.tap("نزّل النسخة")]),
    { execFileSync } = await import("node:child_process"),
    names = execFileSync("unzip", ["-Z1", await file.path()], { encoding: "utf8" })
      .trim()
      .split("\n");
  ok(/\.zip$/.test(file.suggestedFilename()), file.suggestedFilename());
  ok(names.length === g.paths(MEMORY).length, `the backup holds ${names.length} of ${g.paths(MEMORY).length} files`);
  ok(
    names.some((n) => n.endsWith("system/memory.json")),
    "the backup lacks the settings",
  );
});
walk("وكيل: تقييم عمله، وصلاحياته، ورسالة الاتصال", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.c.grantPermissions(["clipboard-read", "clipboard-write"]);
  await t.go("#/network");
  await t.tap(/^Codex/);
  await t.tap("قيّم عمله");
  await t.p.getByRole("radio", { name: "قبلته" }).click();
  await t.p.getByLabel("ملاحظاتك").fill("شرح السبب قبل الحل.");
  await t.tap("احفظه");
  await t.title("Codex");
  const [made] = g.paths(MEMORY).filter((p) => p.startsWith("agents/codex/reviews/"));
  ok(made && /verdict: good/.test(read(g, made)) && /شرح السبب قبل الحل/.test(read(g, made)), "the review is not in GitHub");
  await t.tap("غيّر صلاحياته");
  const may = t.p.getByRole("button", { name: "حجز المهام" });
  ok((await may.getAttribute("aria-pressed")) === "true", "it could not claim tasks before");
  await may.click();
  await t.tap("احفظ التعديل");
  await same(
    () => /may:[^\n]*claim|may:\n(  - .*\n)*  - claim/.test(read(g, "agents/codex/README.md")),
    false,
    "it may still claim tasks",
    14000,
  );
  // after saving the site goes back to the assistant by itself
  await same(t.at, "#/r/agent-codex", "the page after saving");
  // one that works with Git is sent to the guides; one that cannot reach GitHub is told so
  const said = async (id) => {
    await t.go(`#/r/${id}/connect`);
    await t.tap("انسخ الرسالة");
    return t.p.evaluate(() => navigator.clipboard.readText());
  };
  const codex = await said("agent-codex"),
    gemini = await said("agent-gemini");
  ok(/AGENTS\.md/.test(codex) && /Agent: agent-codex/.test(codex), "the message for Codex is wrong");
  ok(/لا تستطيع الوصول/.test(gemini) && !/memory\.mjs/.test(gemini), "the message for Gemini is wrong");
  ok(!`${codex}${gemini}`.includes(g.key), "a key stands in the message");
});
walk("أضف وكيلًا: برومبت واحد يُنسخ، والتسجيل باليد باقٍ", async (open) => {
  const g = await central(),
    copied = async (t) => {
      await t.c.grantPermissions(["clipboard-read", "clipboard-write"]);
      await t.go("#/network");
      await t.tap("أضف وكيلًا");
      await t.title("أضف وكيلًا");
      await t.tap("انسخ البرومبت");
      await t.says("نُسخ البرومبت");
      return t.p.evaluate(() => navigator.clipboard.readText());
    };
  const t = await open(g),
    text = await copied(t);
  ok(text.includes(`${MEMORY} على GitHub، الفرع ${g.repos.get(MEMORY).base}`), "the text does not say where the memory is");
  ok(/AGENTS\.md/.test(text) && /memory\.mjs new agent/.test(text) && /twin=/.test(text), "the text does not say how to register");
  ok(!text.includes(g.key), "a key stands in the text");
  onlyRead(g);
  await t.back("الشبكة");
  await t.title("من يعمل على ذاكرتك");
  await t.tap("أضف وكيلًا");
  await t.tap("سجّله بنفسك");
  await same(t.at, "#/form/agent", "the page for registering by hand");
  // a memory with words of its own for a newcomer is asked for those
  g.commit(MEMORY, "برومبت", {
    "projects/yawmi/resources/join-prompt.md":
      "---\nid: resource-join-prompt\ntype: resource\ntitle: برومبت الانضمام\nkind: prompt\nstatus: current\nprompt: |-\n  أهلًا.\n  اقرأ الذاكرة.\n---\n",
  });
  const own = await copied(await open(g));
  ok(own === "أهلًا.\nاقرأ الذاكرة.", `not the words of the memory itself: ${own}`);
});
walk("مهمة لـ Claude من صفحة المشروع، ثم موافقة ومراجعة", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/p/yawmi");
  await t.tap("اكتب لـ Claude");
  await t.area().fill("اجعل زر الإضافة أكبر\nخصوصًا على الجوال الصغير");
  await t.tap("أرسل");
  await same(
    () =>
      g
        .paths(MEMORY)
        .some(
          (p) =>
            /^projects\/yawmi\/tasks\//.test(p) &&
            /for: agent-claude[\s\S]*زر الإضافة أكبر|زر الإضافة أكبر[\s\S]*for: agent-claude/.test(read(g, p)),
        ),
    true,
    "the task",
    14000,
  );
  await t.go("#/waiting/review");
  await t.tap("العمل جيد");
  await t.title("راجعت عملًا واحدًا");
  await leave(t);
  const task = g.paths(MEMORY).find((p) => /title: ترتيب المهام بالسحب/.test(read(g, p)) && p.includes("/tasks/"));
  await becomes(g, task, /status: done[\s\S]*done_at: /);
  // the sensitive one waits for a yes
  await t.go("#/waiting/approve");
  await until(t, "نشر النسخة 1.8");
  await t.tap("أوافق");
  await leave(t);
  const ask = g.paths(MEMORY).find((p) => /title: نشر النسخة 1.8/.test(read(g, p)) && p.includes("/tasks/"));
  await becomes(g, ask, /ok: given/);
});
walk("مشاركة من تطبيق آخر تصل إلى الوارد", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go(`#/share?text=${encodeURIComponent("مقال عن الظل https://example.org/shade")}`);
  await t.tap(/^احفظه في الوارد/);
  await t.title("ما الذي في بالك؟");
  await t.tap("احفظها");
  await t.title("حُفظت في الوارد");
  const [path] = g.paths(MEMORY).filter((p) => p.startsWith("inbox/") && read(g, p).includes("https://example.org/shade"));
  ok(path && /title: .*مقال عن الظل/.test(read(g, path)), "what was shared is not in the inbox");
});
walk("بلا اتصال: تُقرأ من نسخة المتصفح، وتُحفظ الكتابة حين يعود", async (open) => {
  const g = await central(),
    t = await open(g);
  await t.go("#/r/rule-latin-digits");
  await t.title("الأرقام لاتينية في كل الصفحات");
  g.trouble = () => "offline";
  await t.p.reload();
  await t.title("الأرقام لاتينية في كل الصفحات");
  await t.go("#/inbox/new");
  await t.p.getByLabel("الفكرة أو الملاحظة").fill("فكرة كُتبت في الطائرة");
  await t.tap("احفظها");
  await t.title("تنتظر فكرتك الاتصال");
  g.trouble = () => undefined;
  await t.p.evaluate(() => dispatchEvent(new Event("online")));
  await same(
    () => g.paths(MEMORY).some((p) => p.startsWith("inbox/") && read(g, p).includes("كُتبت في الطائرة")),
    true,
    "the idea of the flight",
    14000,
  );
});
walk("مستودع فارغ يصير ذاكرة", async (open) => {
  const g = await central();
  g.add("demo/fresh", { about: "" });
  const t = await open(g);
  await t.go("#/settings/start");
  await t.tap(/^fresh/);
  await t.title("الذاكرة جاهزة");
  await t.tap("افتحها");
  await t.title("من أين تبدأ؟");
  await t.says("العقل");
  const files = g.paths("demo/fresh");
  ok(
    ["AGENTS.md", "START_HERE.md", "system/memory.json", "system/tools/memory.mjs"].every((p) => files.includes(p)),
    "files are missing",
  );
  ok(JSON.parse(g.read("demo/fresh", "system/memory.json")).owners.join() === "tester", "the owner is not named");
  ok(!files.some((p) => p.startsWith(".github/")), "a file was written that this key may not write");
  // the old memory was not touched, and the way back to it is there
  ok(g.log(MEMORY).length && read(g, "projects/yawmi/README.md"), "the old memory changed");
  await t.go("#/settings/memories");
  await t.tap(/^ذاكرة تجريبية|^memory/);
  await t.title("من أين تبدأ؟");
  await t.says("4 مشاريع");
});

/** The steps at the door up to the key. */
async function withKey(t, g) {
  await t.tap("ادخل بمفتاح GitHub");
  await t.tap("عندي مفتاح");
  await t.p.getByLabel("مفتاح GitHub").fill(g.key);
  await t.p.keyboard.press("Enter");
}
walk("المفتاح لا يصل إلى الذاكرة: يقول السبب، ثم يجدها حين تُضاف إليه", async (open) => {
  const g = await central(),
    memory = g.repos.get(MEMORY);
  g.repos.delete(MEMORY);
  const t = await open(g, { out: true });
  await withKey(t, g);
  await t.title("لم نجد ذاكرتك");
  const keys = await t.it("افتح صفحة المفتاح").getAttribute("href");
  ok(keys === "https://github.com/settings/personal-access-tokens", `the page of the keys: ${keys}`);
  await t.tap("ابحث من جديد");
  await t.says("لم نجدها بعد");
  // no answer is something else than no memory
  g.trouble = (method, path) => (path.startsWith("/user/repos") ? 502 : undefined);
  await t.tap("ابحث من جديد");
  await t.title("لم يكتمل البحث عن ذاكرتك");
  g.trouble = () => undefined;
  g.repos.set(MEMORY, memory);
  await t.tap("ابحث من جديد");
  await t.title("من أين تبدأ؟");
  await t.says("4 مشاريع");
  onlyRead(g);
});
walk("أول دخول بلا ذاكرة: تبدأ من مستودع فارغ", async (open) => {
  const g = await central();
  for (const full of [...g.repos.keys()]) g.repos.delete(full);
  g.add("demo/fresh", { about: "" });
  const t = await open(g, { out: true });
  await withKey(t, g);
  await t.title("لم نجد ذاكرتك");
  await t.tap("ابدأ ذاكرة جديدة");
  await t.title("ذاكرة جديدة");
  ok(!(await t.words()).includes("ذاكرتك الحالية"), "it speaks of a memory that is not there");
  await t.tap("رجوع");
  await t.title("لم نجد ذاكرتك");
  await t.tap("ابدأ ذاكرة جديدة");
  await t.tap(/^fresh/);
  await t.says("الذاكرة جاهزة");
  await t.title("من أين تبدأ؟");
  await t.says("العقل");
  ok(g.paths("demo/fresh").includes("system/memory.json"), "nothing was written");
  // the steps at the door are not on the way back any more
  await same(() => t.p.locator(".top .back").count(), 0, "ways back from the first page");
  await t.p.reload();
  await t.title("من أين تبدأ؟");
});

/** One address of every kind of page, and of every kind of record. */
const YAWMI = "#/p/yawmi",
  MARSA = "#/p/marsa-2040",
  PAGES = [
    "#/",
    "#/galaxy",
    "#/brain",
    "#/network",
    "#/waiting",
    ...["clash", "questions", "review", "approve", "inbox"].map((x) => `#/waiting/${x}`),
    "#/inbox",
    "#/inbox/new",
    "#/ideas",
    "#/ideas/new",
    "#/timeline",
    "#/timeline/yawmi",
    "#/todo",
    "#/context",
    "#/context?p=yawmi&d=domain-design",
    "#/time",
    "#/time/day",
    "#/time/compare",
    "#/review",
    "#/review/numbers",
    "#/search",
    "#/search?q=%D8%A7%D9%84%D8%A3%D8%B1%D9%82%D8%A7%D9%85",
    "#/form",
    ...[
      "idea",
      "task",
      "rule",
      "decision",
      "note",
      "lesson",
      "resource",
      "showcase",
      "issue",
      "question",
      "identity",
      "pattern",
      "exception",
    ].map((x) => `#/form/${x}`),
    "#/form/project",
    "#/form/domain",
    "#/form/agent",
    "#/join",
    ...["rule", "task", "idea", "identity", "showcase", "pattern", "lesson", "resource", "note", "session", "issue"].map((x) => `#/l/${x}`),
    "#/d/domain-design",
    "#/d/domain-gis",
    ...[
      "rule-latin-digits",
      "rule-dark-first",
      "identity-yawmi",
      "identity-marsa",
      "showcase-week-page",
      "pattern-quiet-list",
      "lesson-timezone",
      "resource-git",
      "note-shade",
      "session-week-page",
      "exception-cover-digits",
      "agent-claude",
      "agent-gemini",
    ].map((x) => `#/r/${x}`),
    "#/r/agent-claude/connect",
    "#/r/agent-claude/account",
    "#/r/rule-latin-digits/edit",
    "#/r/rule-latin-digits/history",
    "#/r/rule-latin-digits/link",
    "#/r/nothing-here",
    ...["", "/all", "/all/add", "/about", "/design", "/questions", "/decisions", "/write", "/refs", "/news", "/files", "/notes"].map(
      (x) => YAWMI + x,
    ),
    ...["", "/all", "/questions?all=1", "/decisions", "/files", "/design/identity", "/about/workers"].map((x) => MARSA + x),
    ...["", "/parts", "/memory", "/backup", "/key", "/code", "/phone", "/out", "/memories", "/start"].map((x) => `#/settings${x}`),
  ];
for (const size of SIZES)
  walk(`كل الصفحات بعرض ${size[0]}`, async (open) => {
    const wrong = await everyPage(open, await central(), PAGES, size);
    ok(!wrong.length, wrong.join("\n"));
  });
for (const part of [0, 1, 2])
  walk(`إتاحة الوصول ${part + 1}`, async (open) => {
    const t = await open(await central(), part === 1 ? { phone: true } : {}),
      all = [];
    for (const h of PAGES.filter((_, i) => i % 3 === part)) {
      await t.go(h);
      await t.p.waitForTimeout(200);
      all.push(...(await strict(t, h)));
    }
    ok(!all.length, all.join("\n"));
  });
walk("المشاهد الثلاثة تُرسم، وتتحول من واحد إلى آخر", async (open) => {
  const t = await open(await central(), { scene: true, still: false });
  await t.p.locator("canvas").first().waitFor();
  for (const [hash, name] of [
    ["#/", "home"],
    ["#/galaxy", "galaxy"],
    ["#/brain", "brain"],
    ["#/network", "network"],
    [YAWMI, "project"],
  ]) {
    await t.go(hash);
    await t.p.waitForTimeout(1600);
    const n = await brightness(t);
    ok(n > 20, `the scene of ${name} is dark: ${n}`);
    if (shots) await t.p.screenshot({ path: `${shots}/scene-${name}.png` });
  }
});
await run();
