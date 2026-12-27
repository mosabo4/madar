import { describe, expect, it } from "vitest";
import { crc32, tidyPaths, unzip, zip } from "../../src/core/zip";

const text = (b: Uint8Array) => new TextDecoder().decode(b),
  bytes = (s: string) => new TextEncoder().encode(s),
  whole = async (parts: Uint8Array<ArrayBuffer>[]) => new Uint8Array(await new Blob(parts).arrayBuffer());
/** made with another program, which put the files into a folder and pressed one of them together */
const MADE =
  "UEsDBAoAAAAAAHS1ml0AAAAAAAAAAAAAAAAHAAAAbWVtb3J5L1BLAwQKAAAAAAB0tZpdAAAAAAAAAAAAAAAAEAAAAG1lbW9yeS9wcm9qZWN0cy9QSwMEFAAAAAgAdLWaXV+UZqUiAAAAbAAAABQAAABtZW1vcnkvcHJvamVjdHMvYS5tZLux+cb2GxsVbnbcWH5j7Y31Cje7bqy62XxjI1DsBpWluABQSwMECgAAAAAAdLWaXTnDHq8MAAAADAAAAA0AAABtZW1vcnkveC5qc29ueyJmb3JtYXQiOjF9UEsBAh4DCgAAAAAAdLWaXQAAAAAAAAAAAAAAAAcAAAAAAAAAAAAQAO1BAAAAAG1lbW9yeS9QSwECHgMKAAAAAAB0tZpdAAAAAAAAAAAAAAAAEAAAAAAAAAAAABAA7UElAAAAbWVtb3J5L3Byb2plY3RzL1BLAQIeAxQAAAAIAHS1ml1flGalIgAAAGwAAAAUAAAAAAAAAAEAAACkgVMAAABtZW1vcnkvcHJvamVjdHMvYS5tZFBLAQIeAwoAAAAAAHS1ml05wx6vDAAAAAwAAAANAAAAAAAAAAEAAACkgacAAABtZW1vcnkveC5qc29uUEsFBgAAAAAEAAQA8AAAAN4AAAAAAA==";
const made = () => Uint8Array.from(atob(MADE), (c) => c.charCodeAt(0));

describe("the backup file", () => {
  it("counts the check number as every zip program does", () => {
    expect(crc32(bytes("123456789")).toString(16)).toBe("cbf43926");
    expect(crc32(new Uint8Array())).toBe(0);
  });
  it("gives back every byte, whatever the file holds and however it is called", async () => {
    const files = [
      { path: "README.md", bytes: bytes("# ذاكرتي\n") },
      { path: "projects/حديقتي/صورة.png", bytes: Uint8Array.from({ length: 700 }, (_, i) => (i * 7) & 255) },
      { path: "empty.md", bytes: new Uint8Array() },
    ];
    const back = await unzip(await whole(zip(files)));
    expect(back.map((f) => f.path)).toEqual(files.map((f) => f.path));
    back.forEach((f, i) => expect(Array.from(f.bytes)).toEqual(Array.from(files[i]!.bytes)));
  });
  it("opens one that another program packed again", async () => {
    const back = await unzip(made());
    expect(back.map((f) => f.path)).toEqual(["memory/projects/a.md", "memory/x.json"]);
    expect(text(back[0]!.bytes)).toMatch(/^(سطر واحد يتكرر ?){4}\n$/);
    expect(text(back[1]!.bytes)).toBe('{"format":1}');
  });
  it("says that a damaged one is damaged", async () => {
    const good = await whole(zip([{ path: "a.md", bytes: bytes("كلام") }])),
      bad = good.slice();
    bad[36]! ^= 1;
    await expect(unzip(bad)).rejects.toThrow("ليس zip سليمًا");
    await expect(unzip(good.slice(0, 40))).rejects.toThrow("ليس zip سليمًا");
    await expect(unzip(bytes("ليس ملفًا مضغوطًا"))).rejects.toThrow("ليس zip سليمًا");
  });
  it("takes away the folder around everything, and whatever would leave the repository", () => {
    const of = (...paths: string[]) => tidyPaths(paths.map((path) => ({ path, bytes: new Uint8Array() }))).map((f) => f.path);
    expect(of("memory/system/memory.json", "memory/README.md")).toEqual(["system/memory.json", "README.md"]);
    expect(of("system/memory.json", "system/RULES.md")).toEqual(["system/memory.json", "system/RULES.md"]);
    expect(of("a/../../x", "/README.md", "__MACOSX/a", ".git/config", "b/.DS_Store", "b\\c.md")).toEqual(["README.md", "b/c.md"]);
  });
});
