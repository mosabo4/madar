import { describe, expect, test } from "vitest";
import { looksLikeLink, parcelOf, readLink } from "../src/memory/link";

describe("an address from outside", () => {
  test("loses only what follows people around", () => {
    expect(readLink("https://www.instagram.com/p/DAbC123xyz/?igsh=MzRlODBiNWFlZA==")!.url).toBe("https://www.instagram.com/p/DAbC123xyz/");
    expect(readLink("https://example.com/maps?city=riyadh&utm_source=x&fbclid=1#top")!.url).toBe(
      "https://example.com/maps?city=riyadh#top",
    );
    expect(readLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=abc&t=42")!.url).toBe(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42",
    );
  });
  test("takes its name from the address when that says something", () => {
    expect(readLink("behance.net/gallery/1234/Night-Metro-Map")!.title).toBe("Night Metro Map");
    for (const code of ["DAbC123xyz", "C8_x-Ab91kQ", "DAb-C1-xyz"])
      expect(readLink(`https://www.instagram.com/p/${code}/`)!.title).toBe("من Instagram");
    expect(readLink("https://example.com/posters")!.title).toBe("posters");
  });
  test("survives a stray percent sign", () => expect(readLink("https://example.com/100%-paper")!.title).toBe("100% paper"));
  test("finds the picture itself, or the still of a video", () => {
    expect(readLink("https://example.com/a/poster.webp")!.picture).toBe("https://example.com/a/poster.webp");
    expect(readLink("https://youtu.be/dQw4w9WgXcQ")!.picture).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  });
  test("is refused when it is none", () => {
    for (const x of ["", "خريطة", "javascript:alert(1)", "ftp://example.com/x", "localhost"]) expect(readLink(x)).toBeUndefined();
  });
  test("is told from a word that is searched for", () => {
    expect(["https://x.com/a/status/1", "www.are.na", "behance.net/gallery/12"].map(looksLikeLink)).toEqual([true, true, true]);
    expect(["report.md", "report/HANDOFF.md", "الفصل 3.2", "https://", "انظر https://x.com/a"].map(looksLikeLink)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("what another app hands over", () => {
  test("is an address with words around it", () => {
    expect(parcelOf({ text: "شاهد هذا الملصق https://www.instagram.com/p/DAbC123xyz/?igsh=1 جميل" })).toEqual({
      url: "https://www.instagram.com/p/DAbC123xyz/",
      title: "",
      text: "شاهد هذا الملصق جميل",
    });
    expect(parcelOf({ title: "Night Metro Map", url: "https://behance.net/gallery/1/x" })).toEqual({
      url: "https://behance.net/gallery/1/x",
      title: "Night Metro Map",
      text: "",
    });
  });
  test("may say the same thing three times", () =>
    expect(parcelOf({ title: "https://example.com/a", text: "https://example.com/a", url: "https://example.com/a" })).toEqual({
      url: "https://example.com/a",
      title: "",
      text: "",
    }));
  test("may be words alone", () =>
    expect(parcelOf({ title: "فكرة", text: "نجرب خريطة ليلية" })).toEqual({ url: "", title: "فكرة", text: "نجرب خريطة ليلية" }));
});
