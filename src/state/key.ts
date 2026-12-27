import { fromBase64, toBase64 } from "../github/live";
import { forget, keep, recall } from "./local";

/**
 * The GitHub key stays in this browser. With a passcode it is stored encrypted, and the page asks for the code on each visit:
 * other pages of the same GitHub account share this browser's storage, so a plain key could be read by them.
 */
type Stored = { v: 1; key: string } | { v: 2; salt: string; iv: string; box: string };
const text = new TextEncoder(),
  ROUNDS = 310_000;
export const kept = (): "none" | "open" | "locked" => {
  const s = recall<Stored | null>("key", null);
  return !s ? "none" : s.v === 2 ? "locked" : "open";
};
export const openKey = (): string => {
  const s = recall<Stored | null>("key", null);
  return s?.v === 1 ? s.key : "";
};
export const keepKey = (key: string) => keep("key", { v: 1, key } satisfies Stored);
export const dropKey = () => forget("key");

async function lockOf(code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", text.encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function lockKey(key: string, code: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    box = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await lockOf(code, salt), text.encode(key));
  keep("key", { v: 2, salt: toBase64(salt), iv: toBase64(iv), box: toBase64(new Uint8Array(box)) } satisfies Stored);
}
/** Empty when the code is wrong. */
export async function unlockKey(code: string): Promise<string> {
  const s = recall<Stored | null>("key", null);
  if (s?.v !== 2) return openKey();
  const b = (x: string) => new Uint8Array(fromBase64(x));
  try {
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b(s.iv) }, await lockOf(code, b(s.salt)), b(s.box)));
  } catch {
    return "";
  }
}
