/**
 * A save can end after the reader has left the page it was pressed on. Then no page is changed under them, and what they have to know
 * comes as a message that leads back to what they wrote.
 */
import { address, go, toWaiting } from "./route";
import { hush, say } from "./toast";

const LONG = 14000;
export function stay() {
  const at = address.peek(),
    here = () => address.peek() === at;
  return {
    here,
    go: (to: string, how?: "push" | "replace") => {
      if (here()) go(to, how);
    },
    /** nothing was saved: the page says so itself, a message only when nobody sees that page */
    failed: (why: string) => {
      if (!here()) say(`لم يُحفظ ما كتبته: ${why}`, "bad", { label: "ارجع إليه", run: () => go(at) }, LONG);
    },
    /** somebody else changed the same thing in the same moment */
    held: () => {
      hush();
      if (here()) go(toWaiting("clash"));
      else say("غيّر غيرك الشيء نفسه وأنت تحفظ", "bad", { label: "اختر ما يبقى", run: () => go(toWaiting("clash")) }, LONG);
    },
  };
}
