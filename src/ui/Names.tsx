import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { pointAt } from "../state/space";
import { Free } from "./Space";

/** One of the few large names on a first page: a door, a project, an area, an assistant. */
export interface NameLine {
  key: string;
  name: string;
  href: string;
  /** a quiet word beside it */ note?: string | undefined;
  /** the word waits for the reader */ hot?: boolean;
}
/** The pages that lead further all look alike: a quiet sentence, the names, and below them the few words that belong to the page. */
export function Names({
  title,
  name,
  list,
  most = 5,
  first,
  onLook,
  children,
}: {
  title: string;
  /** what the window is called, when it is not the heading */ name?: string;
  list: readonly NameLine[];
  /** the type is as large as this many names allow, also when there are fewer */ most?: number;
  /** the names arrive one after the other */ first?: boolean;
  /** which name is pointed at, "" for none; by itself the star of that name lights up */ onLook?: (key: string) => void;
  children?: ComponentChildren;
}) {
  const [on, setOn] = useState(""),
    look = (key: string) => {
      setOn(key);
      if (onLook) onLook(key);
      else pointAt(key || null);
    };
  useEffect(() => {
    document.title = name || title ? `${name ?? title} | مدار` : "مدار";
  }, [name, title]);
  useEffect(
    () => () => {
      onLook?.("");
      pointAt(null);
    },
    [],
  );
  return (
    <main class={`front home${first ? " first" : ""}`} id="main">
      <Free />
      <div class="col">
        <h1 tabIndex={-1}>{title}</h1>
        <ul
          class={`names${on ? " one" : ""}${list.length > 8 ? " many" : ""}`}
          style={{ "--n": String(Math.max(most, list.length)), "--long": String(Math.max(12, ...list.map((x) => x.name.length))) }}
        >
          {list.map((x, i) => (
            <li key={x.key} class={on === x.key ? "on" : undefined} style={{ "--i": String(i) }}>
              <a
                href={x.href}
                onPointerEnter={(e) => e.pointerType === "mouse" && look(x.key)}
                onPointerLeave={() => look("")}
                onFocus={() => look(x.key)}
                onBlur={() => look("")}
              >
                <span class="name" dir="auto">
                  {x.name}
                </span>
                {x.note && <small class={x.hot ? "hot" : undefined}>{x.note}</small>}
              </a>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </main>
  );
}
