import { isPicture, siteOf } from "./refs";

/** What an address says by itself: the site, a name, and sometimes the picture. Nothing is asked of that site. */
export interface Link {
  url: string;
  title: string;
  picture?: string;
  hint?: string;
}

/** Marks that sites add to know who passed an address on. */
const TAIL = /^(?:utm_\w+|igsh(?:id)?|fbclid|gclid|mc_eid|si|feature|_r|_t|is_from_webapp|sender_device)$/;
const safe = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

export function readLink(raw: string): Link | undefined {
  const s = raw.trim();
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : `https://${s}`);
  } catch {
    return undefined;
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return undefined;
  for (const k of [...u.searchParams.keys()]) if (TAIL.test(k)) u.searchParams.delete(k);
  const site = siteOf(u.href),
    tail = safe(u.pathname.split("/").filter(Boolean).at(-1) ?? "")
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[-_+]+/g, " ")
      .trim();
  // words that a person wrote, not a code that the site gave: DAbC123xyz has capitals and digits in the middle
  const parts = tail.split(" "),
    words = parts.filter((w) => /^(?:[a-z]+|[A-Z][a-z]+|[A-Z]+|\d+%?|[\u0600-\u06ff]+)$/.test(w)),
    told = tail.length < 70 && words.length * 2 > parts.length && words.some((w) => /[a-z\u0600-\u06ff]{3}/i.test(w));
  const tube = /^(?:www\.|m\.)?youtube\.com$/.test(u.hostname)
    ? (u.searchParams.get("v") ?? /^\/shorts\/([\w-]+)/.exec(u.pathname)?.[1])
    : u.hostname === "youtu.be"
      ? u.pathname.slice(1)
      : undefined;
  return {
    url: u.href,
    title: told ? tail : `من ${site}`,
    ...(isPicture(u.href)
      ? { picture: u.href }
      : tube && /^[\w-]{6,}$/.test(tube)
        ? { picture: `https://i.ytimg.com/vi/${tube}/hqdefault.jpg` }
        : {}),
    ...(/^(?:Instagram|Pinterest|TikTok|Behance|Dribbble|X)$/.test(site)
      ? { hint: `لا يسمح ${site} بعرض صوره هنا. ألصق لقطة شاشة مع الرابط، ليراها Claude أيضًا.` }
      : {}),
  };
}

/** An address on its own, and not the name of a file or a word that is searched for. */
export const looksLikeLink = (s: string): boolean => {
  const t = s.trim();
  return (
    !/\s/.test(t) &&
    (/^https?:\/\/[^/]/i.test(t) ||
      /^www\./i.test(t) ||
      /^(?:[a-z\d-]+\.)+(?:com|net|org|io|co|app|dev|me|tv|sa|ae|art|design|studio)(?:\/|$)/i.test(t)) &&
    !!readLink(t)
  );
};

/** What another app hands over is an address, a title and words, in any of the three places. */
export interface Parcel {
  url: string;
  title: string;
  text: string;
}
export function parcelOf(p: Partial<Parcel>): Parcel {
  const find = (s = "") => /https?:\/\/[^\s<>"]+/i.exec(s)?.[0],
    raw = find(p.url) ?? find(p.text) ?? find(p.title) ?? "",
    bare = (s = "") => (raw ? s.replaceAll(raw, " ") : s).replace(/[ \t]{2,}/g, " ").trim();
  const title = bare(p.title),
    text = bare(p.text);
  return { url: raw ? (readLink(raw)?.url ?? raw) : "", title, text: text === title ? "" : text };
}
