import type { Source } from "../github/types";
import { memoryOf } from "./memory";
import { Sample } from "./source";
import { raff, yawmi } from "./world";

/** What every memory begins with. The program and the workflow that work beside it are of no use here. */
const FILES = import.meta.glob<string>(
  ["../../starter/**/*.md", "../../starter/system/memory.json", "../../starter/system/schemas/*.json"],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);
/** The invented memory, and the two repositories it speaks of: the code of an application, and a library of references. */
export const trial = (now = new Date(), slow = 0): Source =>
  new Sample(
    [memoryOf(Object.fromEntries(Object.entries(FILES).map(([p, t]) => [p.replace("../../starter/", ""), t]))), yawmi, raff],
    now,
    slow,
  );
