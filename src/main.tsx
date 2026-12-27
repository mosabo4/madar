import { render } from "preact";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/scene.css";
import "./styles/page.css";
import "./styles/prose.css";
import "./styles/record.css";
import "./styles/times.css";
import { App } from "./App";
import { beQuiet, go } from "./state/route";

const solo = import.meta.env.MODE === "solo";
// inside a preview the address bar belongs to somebody else
if (solo) beQuiet();
// every link inside the site is a plain link; one that was already on the way leads back to it
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.button || ((e.metaKey || e.ctrlKey || e.shiftKey) && !solo)) return;
  e.preventDefault();
  go(a.getAttribute("href")!);
});
render(<App {...(solo ? { solo } : {})} />, document.getElementById("app")!);
if (!solo && import.meta.env.PROD && "serviceWorker" in navigator)
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
