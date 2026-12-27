import { ChevronRight } from "lucide-preact";
import { useEffect, useState } from "preact/hooks";
import { pluralOf, titleOf } from "../core/schema";
import { inLine } from "../memory/tell";
import { saving } from "../state/auto";
import { isOn, memory } from "../state/central";
import { recordOf } from "../state/links";
import { pushing } from "../state/records";
import { PARTS, back, behind, inOne, read, route, toSearch, toTime, type Route } from "../state/route";
import { files, projectOf } from "../state/store";
import { clip, objOf } from "../words";

/** What the page is called that the way back leads to. */
export function nameOf(address: string): string {
  const r = read(address),
    m = memory.value;
  if (r.page === "home") return inOne.value ? "الرئيسية" : "المشاريع";
  if (r.page === "search") return "البحث";
  if (r.page === "settings") return r.id || r.part === "projects" ? "إدارة المشاريع" : "الإعدادات";
  if (r.page === "new") return "أضف مشروعًا";
  if (r.page === "area" || r.page === "record") return clip(inLine(m, recordOf(r.id)?.title ?? "رجوع"), 34);
  if (r.page === "list") return m.schemas.has(r.type) ? pluralOf(m.schemas.get(r.type)) : "رجوع";
  if (r.page === "timeline") return r.id ? (projectOf(r.id)?.name ?? "الخط الزمني") : "الخط الزمني";
  if (r.page === "form") return r.type && m.schemas.has(r.type) ? `أضف ${objOf(titleOf(m.schemas.get(r.type)))}` : "أضف";
  if (r.page !== "project") return NAMES[r.page] ?? "رجوع";
  if (!r.part) return projectOf(r.id)?.name ?? "المشروع";
  if (r.part === "file") {
    const d = files.value[r.id]?.d;
    return clip(d?.docs.get(r.rest)?.title ?? r.rest.split("/").at(-1)!, 34);
  }
  return PARTS[r.part];
}

const NAMES: Partial<Record<Route["page"], string>> = {
  galaxy: "المجرة",
  brain: "العقل",
  network: "الشبكة",
  waiting: "ما ينتظرك",
  inbox: "الوارد",
  ideas: "أفكارك",
  todo: "قلته ولم يُنفّذ بعد",
  context: "جهّز محادثة",
  time: "ما الجديد",
  review: "مراجعة الذاكرة",
};

/** Always the same line: the way back at its beginning, and it says where it goes. On the first page the name of the site stands there. */
export function Top() {
  const to = behind.value,
    r = route.value,
    [past, setPast] = useState(false);
  useEffect(() => {
    const look = () => setPast(scrollY > 6);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  return (
    <header class={`top${past ? " past" : ""}`}>
      {to ? (
        <a
          class="back"
          href={to}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            back();
          }}
        >
          <ChevronRight size={22} strokeWidth={1.6} aria-hidden />
          <span class="hide">ارجع إلى </span>
          <span class="cut">{nameOf(to)}</span>
        </a>
      ) : (
        <span class="brand">مدار</span>
      )}
      <nav aria-label="الموقع">
        {(saving.value || pushing.value) && (
          <span class="soft" role="status">
            يُحفظ
          </span>
        )}
        {r.page !== "search" && <a href={toSearch("", r.page === "project" ? r.id : "")}>بحث</a>}
        {r.page === "home" && inOne.value && isOn("time") && <a href={toTime()}>ما الجديد</a>}
        {r.page === "home" && <a href="#/settings">الإعدادات</a>}
      </nav>
    </header>
  );
}
