import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect } from "preact/hooks";
import { route } from "../state/route";
import { covered } from "../state/space";
import { projectOf } from "../state/store";
import { dirOf } from "../words";
import { Free } from "./Space";

/** One page: what it is, and below it the one thing it is for. The scene keeps its place beside it. */
export function Screen({
  title,
  name,
  say,
  children,
  kind = "",
  wide,
  beside,
  mute,
}: {
  /** the heading */ title: ComponentChildren;
  /** what the window is called, when the heading is not plain text */ name?: string;
  say?: ComponentChildren;
  children?: ComponentChildren;
  kind?: string;
  /** pictures need the whole window */ wide?: boolean;
  /** what stands beside the words in the place of the scene */ beside?: ComponentChildren;
  /** the page says by itself what it is; only a reader that listens needs the heading */ mute?: boolean;
}) {
  const r = route.value,
    p = r.page === "project" ? projectOf(r.id)?.name : undefined,
    own = name ?? (typeof title === "string" ? title : "");
  useEffect(() => {
    document.title = [own, p, "مدار"].filter(Boolean).join(" | ");
  }, [own, p]);
  useLayoutEffect(() => {
    covered.value = !!(wide || beside);
    return () => {
      covered.value = false;
    };
  }, [!!(wide || beside)]);
  return (
    <main id="main" class={`screen ${wide ? "wide" : "aside"} ${kind}`}>
      {beside ? <div class="beside">{beside}</div> : !wide && <Free />}
      <div class="col">
        <h1 tabIndex={-1} class={mute ? "hide" : undefined} dir={typeof title === "string" ? dirOf(title) : undefined}>
          {title}
        </h1>
        {say && <p class="say">{say}</p>}
        {children}
      </div>
    </main>
  );
}
