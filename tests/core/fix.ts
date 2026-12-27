import { buildMemory, type File, type Memory } from "../../src/core/memory";
import { readSchemas } from "../../src/core/schema";
import { writeFront, type Data } from "../../src/core/front";

const RAW = import.meta.glob<string>(["../../starter/**/*.md", "../../starter/**/*.json", "../../starter/**/*.yml"], {
  query: "?raw",
  import: "default",
  eager: true,
  exhaustive: true,
});
/** The memory a new owner begins with, as it lies in starter/. */
export const starter = (): File[] => Object.entries(RAW).map(([p, text]) => ({ path: p.replace("../../starter/", ""), sha: p, text }));
export const SCHEMAS = readSchemas(starter().filter((f) => f.path.startsWith("system/schemas/")));
export const file = (path: string, data: Data, body = ""): File => ({
  path,
  sha: `${path}:${JSON.stringify(data)}:${body}`,
  text: writeFront(data, body),
});
export const memory = (...more: File[]): Memory => buildMemory([...starter(), ...more], SCHEMAS);

export const TODAY = "2026-06-15";
export const app = (more: Data = {}): File =>
  file("projects/garden/README.md", {
    id: "project-garden",
    type: "project",
    title: "حديقتي",
    about: "تطبيق يتابع سقي النباتات",
    goals: ["ألا ينسى أحد سقي نبتة"],
    status: "active",
    stage: "نسخة أولى",
    next: "شاشة التنبيهات",
    domain: ["domain-programming", "domain-design"],
    created: "2026-05-01",
    ...more,
  });
export const rule = (slug: string, at: string, more: Data = {}, body = "نص القاعدة"): File =>
  file(
    `${at}/rules/${slug}.md`,
    {
      id: `rule-${slug}`,
      type: "rule",
      title: `قاعدة ${slug}`,
      kind: "default",
      status: "approved",
      source: [{ who: "owner", quote: "نعم" }],
      created: "2026-05-02",
      ...more,
    },
    body,
  );
export const agent = (slug: string, more: Data = {}): File =>
  file(`agents/${slug}/README.md`, {
    id: `agent-${slug}`,
    type: "agent",
    title: slug,
    tool: "أداة",
    status: "registered",
    may: ["read", "write", "propose", "claim"],
    created: "2026-05-01",
    ...more,
  });
export const task = (slug: string, more: Data = {}): File =>
  file(`projects/garden/tasks/${slug}.md`, {
    id: `task-${slug}`,
    type: "task",
    title: `مهمة ${slug}`,
    status: "open",
    created: "2026-05-03",
    ...more,
  });
