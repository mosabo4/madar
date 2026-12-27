import { textOf, type Parsed } from "./md";
import type { Tokens } from "marked";

/** A visual reference: a card from a library, or a link or picture the reader added. */
export interface Ref {
  id: string;
  title: string;
  source: string;
  url: string;
  preview: string;
  picture?: string;
  /** a file of this repository */ file?: string;
  place: string;
  kind: string;
  form: string;
  technique: string;
  group: string;
  weight: string;
  words: string[];
  rights: string;
  fit: string;
  date?: string;
  path?: string;
  parts: { head: string; text: string }[];
}
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join("، ") : (v ?? "")).trim();
const arr = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(/[،,]/).map((x) => x.trim()) : []).filter(Boolean);
export const isPicture = (u: string) => /^https:\/\/.+\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(u);
export const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : "");

/** Where a link leads, in a word people know. */
export function siteOf(u: string): string {
  try {
    const h = new URL(u).hostname.replace(/^www\./, "");
    return (
      (
        {
          "instagram.com": "Instagram",
          "pinterest.com": "Pinterest",
          "behance.net": "Behance",
          "dribbble.com": "Dribbble",
          "youtube.com": "YouTube",
          "youtu.be": "YouTube",
          "x.com": "X",
          "tiktok.com": "TikTok",
          "figma.com": "Figma",
          "github.com": "GitHub",
        } as Record<string, string>
      )[h] ?? h
    );
  } catch {
    return "";
  }
}

/** "../media/a.webp" is read from the card, "media/a.webp" from the top of the project. */
function inRepo(from: string, to: string): string {
  const at = to.startsWith(".") ? from.split("/").slice(0, -1) : [];
  for (const s of to.split("/")) {
    if (s === "..") at.pop();
    else if (s && s !== ".") at.push(s);
  }
  return at.join("/");
}

export function cardOf(path: string, p: Parsed): Ref | undefined {
  const m = p.meta,
    id = str(m.reference_id) || str(m.id);
  if (!id || /^P?0+-0+$/.test(id)) return undefined;
  const seen = str(m.visual_preview),
    file = !/^[a-z]+:/i.test(seen) && /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(seen) ? inRepo(path, seen) : undefined;
  const preview = safeUrl(seen),
    url = safeUrl(str(m.original_url)) || preview,
    parts: { head: string; text: string }[] = [];
  let head = "",
    text: string[] = [];
  const close = () => {
    if (head && text.length) parts.push({ head, text: text.join("\n").trim() });
    text = [];
  };
  for (const b of p.blocks) {
    if (b.t.type === "heading") {
      close();
      head = (b.t as Tokens.Heading).depth > 1 ? textOf(b.t).split("|")[0]!.trim() : "";
    } else if (head) text.push(textOf(b.t));
  }
  close();
  return {
    id,
    title: str(m.title) || p.title,
    source: str(m.source),
    url,
    preview,
    ...(isPicture(preview) ? { picture: preview } : {}),
    ...(file ? { file } : {}),
    place: str(m.city),
    kind: str(m.design_type),
    form: str(m.map_type),
    technique: str(m.display_technique),
    group: str(m.category),
    weight: str(m.priority),
    words: arr(m.keywords),
    rights: str(m.rights_license),
    fit: str(m.applicability),
    date: str(m.access_date) || undefined,
    path,
    parts,
  };
}
