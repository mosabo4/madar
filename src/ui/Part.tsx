import type { ComponentChildren, VNode } from "preact";
import { Btn, Rows, useKept } from "./bits";
import { Wall } from "./Wall";

const FEW = 30;
/** One part of a long list: its name, the first lines, and the others behind a word. What is over stands folded until somebody asks. */
export function Part<T>({
  name,
  title,
  list,
  note,
  fold,
  open,
  bare,
  wall,
  children,
}: {
  /** what the page keeps it by */ name: string;
  title: string;
  /** what the name means, in a few words */ note?: string | undefined;
  list: readonly T[];
  fold?: boolean;
  /** something was looked for, so nothing hides */ open?: boolean;
  /** the only part, without a name worth saying */ bare?: boolean;
  /** pictures side by side instead of lines */ wall?: boolean;
  children(x: T): VNode;
}) {
  const [shown, setShown] = useKept(`open:${name}`, !fold),
    [most, setMost] = useKept(`most:${name}`, FEW);
  if (!shown && !open)
    return (
      <p class="fold">
        <Btn onClick={() => setShown(true)}>{`${title}، ${list.length}`}</Btn>
      </p>
    );
  const seen = list.slice(0, most);
  return (
    <section class="group">
      {title && (
        <div class={bare ? "hide" : "head"}>
          <h2>{title}</h2>
          <span class="head-n">{list.length}</span>
          {note && <p>{note}</p>}
        </div>
      )}
      {wall ? (
        <Wall list={seen} least={1} width={390}>
          {children}
        </Wall>
      ) : (
        <Rows>{seen.map(children) as ComponentChildren}</Rows>
      )}
      {list.length > most && (
        <div class="act">
          <Btn onClick={() => setMost(most + 60)}>{`اعرض الباقي، ${list.length - most}`}</Btn>
        </div>
      )}
    </section>
  );
}
