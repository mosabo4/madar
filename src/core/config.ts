/** system/memory.json: the file by which a repository is known to be a central memory, and the few numbers that everything else shares. */
export interface Config {
  /** the version of the way records are written; system/tools/memory.mjs migrate brings an older memory up to it */ format: number;
  name: string;
  language: string;
  /** accounts whose changes count as the owner's */ owners: string[];
  /** the branch everybody shares: tasks are claimed there */ branch: string;
  active_days: number;
  claim_hours: number;
  stale_days: number;
  /** kinds and parts that are switched off */ off: string[];
}
export const MARKER = "system/memory.json";
export const SCHEMAS = "system/schemas/";
export const FORMAT = 1;
export const DEFAULTS: Config = {
  format: FORMAT,
  name: "الذاكرة المشتركة",
  language: "ar",
  owners: [],
  branch: "main",
  active_days: 14,
  claim_hours: 4,
  stale_days: 30,
  off: [],
};
const n = (v: unknown, or: number) => (typeof v === "number" && v > 0 ? v : or);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
export function readConfig(text: string | undefined): Config {
  let j: Record<string, unknown> = {};
  try {
    const v: unknown = JSON.parse(text ?? "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) j = v as Record<string, unknown>;
  } catch {
    /* an unreadable file leaves the usual numbers; the check of the memory reports it */
  }
  return {
    format: n(j.format, DEFAULTS.format),
    name: typeof j.name === "string" && j.name ? j.name : DEFAULTS.name,
    language: typeof j.language === "string" && j.language ? j.language : DEFAULTS.language,
    owners: list(j.owners),
    branch: typeof j.branch === "string" && j.branch ? j.branch : DEFAULTS.branch,
    active_days: n(j.active_days, DEFAULTS.active_days),
    claim_hours: n(j.claim_hours, DEFAULTS.claim_hours),
    stale_days: n(j.stale_days, DEFAULTS.stale_days),
    off: list(j.off),
  };
}
