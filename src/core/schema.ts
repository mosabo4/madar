/**
 * What a kind of record holds. The descriptions are files of the memory itself (system/schemas/*.json, JSON Schema 2020-12), so a new
 * kind or a new field is a change to the memory and not to this program. Only the part of the standard that they use is checked here.
 */
export interface Field {
  type?: "string" | "number" | "integer" | "boolean" | "array" | "object";
  title?: string;
  description?: string;
  enum?: string[];
  default?: unknown;
  format?: string;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  items?: Field;
  properties?: Record<string, Field>;
  required?: string[];
  /** what the values of a list are called */ "x-names"?: Record<string, string>;
  "x-tones"?: Record<string, Tone>;
  /** the kinds of records an id may stand for; empty: any */ "x-to"?: string[];
  /** the words of this field are the body of the file */ "x-body"?: boolean;
  /** asked for only when this other field holds something */ "x-with"?: string;
}
export type Tone = "wait" | "busy" | "good" | "off";
export type Place = "root" | "any" | "project" | "agent";
export interface Schema extends Field {
  $id: string;
  "x-plural"?: string;
  /** what a form asks for first, in this order */ "x-ask"?: string[];
  "x-folder"?: string;
  "x-file"?: string;
  /** root: one folder for all; any: in profile, in an area of knowledge or in a project; project; agent */ "x-place"?: Place;
  /** what only the owner of the memory decides */ "x-owner"?: string[];
}
export type Schemas = ReadonlyMap<string, Schema>;
export interface Fault {
  field: string;
  /** what is wrong, as a word a program can use */ what: "missing" | "type" | "choice" | "format" | "range" | "unknown";
  text: string;
}

/** Every kind also has what all records have. */
export function readSchemas(files: Iterable<{ path: string; text: string }>): Schemas {
  const all = new Map<string, Schema>();
  for (const f of files) {
    const name = /(?:^|\/)([a-z][a-z-]*)\.json$/.exec(f.path)?.[1];
    if (!name) continue;
    try {
      const s = JSON.parse(f.text) as Schema;
      all.set(s.$id ?? name, { ...s, $id: s.$id ?? name });
    } catch {
      /* a description that cannot be read describes nothing; the check of the memory says so */
    }
  }
  const base = all.get("record");
  if (base)
    for (const [k, s] of all)
      if (k !== "record")
        all.set(k, {
          ...s,
          properties: { ...base.properties, ...s.properties },
          required: [...new Set([...(base.required ?? []), ...(s.required ?? [])])],
        });
  return all;
}
export const titleOf = (s: Schema | undefined, fallback = "سجل") => s?.title ?? fallback;
export const pluralOf = (s: Schema | undefined, fallback = "السجلات") => s?.["x-plural"] ?? s?.title ?? fallback;
/** What a kind is, in one sentence. What its description says after that is for those who write the files by hand. */
export const leadOf = (s: Schema | undefined): string => {
  const all = s?.description ?? "";
  return /^.*?[.؟](?=\s|$)/.exec(all)?.[0] ?? all;
};
/** The word for a value: «معتمد» for approved. */
export const nameOf = (s: Schema | undefined, field: string, value: unknown): string => {
  const v = String(value ?? "");
  return s?.properties?.[field]?.["x-names"]?.[v] ?? v;
};
export const toneOf = (s: Schema | undefined, field: string, value: unknown): Tone | "" =>
  s?.properties?.[field]?.["x-tones"]?.[String(value ?? "")] ?? "";
export const bodyField = (s: Schema | undefined): string | undefined =>
  Object.entries(s?.properties ?? {}).find(([, f]) => f["x-body"])?.[0];

const DAY = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/,
  MOMENT = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const FORMATS: Record<string, [RegExp, string]> = {
  date: [DAY, "تاريخ مثل 2026-12-26"],
  "date-time": [MOMENT, "وقت مثل 2026-12-26T14:30:00Z"],
  uri: [/^(?:https?|mailto):\S+$/i, "رابط يبدأ بـ https"],
  id: [/^[a-z]+(?:-[a-z0-9]+)+$/, "معرّف سجل"],
};
const KIND: Record<string, string> = {
  string: "نص",
  number: "رقم",
  integer: "رقم صحيح",
  boolean: "true أو false",
  array: "قائمة",
  object: "مجموعة حقول",
};
const fits = (type: string, v: unknown) =>
  type === "array"
    ? Array.isArray(v)
    : type === "object"
      ? !!v && typeof v === "object" && !Array.isArray(v)
      : type === "integer"
        ? Number.isInteger(v)
        : typeof v === type;

function look(f: Field, v: unknown, at: string, out: Fault[]) {
  if (f.type && !fits(f.type, v)) {
    // a number where words are asked for is still readable: 2026 or 1.0
    if (f.type === "string" && typeof v === "number") return;
    out.push({ field: at, what: "type", text: `${f.title ?? at}: المتوقع ${KIND[f.type]}` });
    return;
  }
  if (f.enum && !f.enum.includes(String(v)))
    out.push({ field: at, what: "choice", text: `${f.title ?? at}: «${String(v)}» ليست من القيم المعروفة (${f.enum.join("، ")})` });
  if (typeof v === "string") {
    const rule = f.format ? FORMATS[f.format] : undefined;
    if (rule && !rule[0].test(v)) out.push({ field: at, what: "format", text: `${f.title ?? at}: المتوقع ${rule[1]}` });
    if (f.pattern && !new RegExp(f.pattern).test(v))
      out.push({ field: at, what: "format", text: `${f.title ?? at}: «${v}» لا يوافق الشكل المطلوب` });
  }
  if (typeof v === "number" && ((f.minimum !== undefined && v < f.minimum) || (f.maximum !== undefined && v > f.maximum)))
    out.push({ field: at, what: "range", text: `${f.title ?? at}: من ${f.minimum} إلى ${f.maximum}` });
  if (Array.isArray(v) && f.items) v.forEach((x, i) => look(f.items!, x, `${at}.${i}`, out));
  if (f.properties && v && typeof v === "object" && !Array.isArray(v)) check(f, v as Record<string, unknown>, out, `${at}.`);
}
function check(f: Field, data: Record<string, unknown>, out: Fault[], at = "") {
  for (const k of f.required ?? [])
    if (data[k] === undefined || data[k] === null || data[k] === "")
      out.push({ field: at + k, what: "missing", text: `ينقصه: ${f.properties?.[k]?.title ?? k} (${k})` });
  for (const [k, v] of Object.entries(data)) {
    const p = f.properties?.[k];
    if (v === null || v === undefined) continue;
    if (p) look(p, v, at + k, out);
    else if (!at) out.push({ field: k, what: "unknown", text: `حقل غير معروف: ${k}` });
  }
}
export function faultsOf(s: Schema, data: Record<string, unknown>): Fault[] {
  const out: Fault[] = [];
  check(s, data, out);
  return out;
}
