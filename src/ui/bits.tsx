import type { ComponentChildren, TextareaHTMLAttributes } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CircleDashed, Search, X, type LucideIcon } from "lucide-preact";
import type { ApiError } from "../github/types";
import { around } from "../memory/search";
import { stop } from "../state/route";
import { cure } from "../state/save";
import { pointAt } from "../state/space";
import { dirOf } from "../words";
import { whole } from "./Live";

/** The few parts every page is made of. A page has one button that is a button; every other action is a word. */
type BtnProps = {
  children?: ComponentChildren;
  icon?: LucideIcon;
  /** the one thing to do on this page */ main?: boolean;
  bad?: boolean;
  busy?: boolean;
  label?: string;
  href?: string;
  out?: boolean;
  class?: string;
  pressed?: boolean;
  onClick?: (e: MouseEvent) => void;
  disabled?: boolean;
  type?: "button" | "submit";
  id?: string;
  expanded?: boolean;
};
export function Btn({
  children,
  icon: Icon,
  main,
  bad,
  busy,
  label,
  href,
  out,
  class: more,
  pressed,
  disabled,
  type = "button",
  expanded,
  id,
  onClick,
}: BtnProps) {
  const cls = [main ? "main" : children ? "word" : "sign", bad && "bad", more].filter(Boolean).join(" "),
    inner = (
      <>
        {busy ? (
          <CircleDashed size={19} class="turn" aria-hidden />
        ) : (
          Icon && <Icon size={children ? 19 : 22} strokeWidth={1.6} aria-hidden />
        )}
        {children}
      </>
    ),
    title = children ? undefined : label;
  if (href)
    return (
      <a
        class={cls}
        href={href}
        aria-label={label}
        title={title}
        onClick={onClick}
        {...(out ? { target: "_blank", rel: "noreferrer noopener" } : {})}
      >
        {inner}
      </a>
    );
  return (
    <button
      class={cls}
      type={type}
      aria-label={label}
      title={title}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      onClick={onClick}
      id={id}
    >
      {inner}
    </button>
  );
}

/** The name of a project as a heading, as large as its length allows. */
export const Name = ({ children }: { children: string }) => (
  <h1 tabIndex={-1} dir="auto" class={children.length > 15 ? "long" : undefined} style={{ "--long": String(children.length) }}>
    {children}
  </h1>
);

/** Every list of the site is the same list: a name to choose, and at the end of its line what is worth knowing about it. */
export const Rows = ({ children, label, class: c = "" }: { children: ComponentChildren; label?: string; class?: string }) => (
  <ul class={`rows ${c}`} aria-label={label}>
    {children}
  </ul>
);
export function Row({
  href,
  onClick,
  children,
  say,
  value,
  hot,
  star,
  out,
  label,
  side,
  pressed,
}: {
  href?: string;
  onClick?(): void;
  children: ComponentChildren;
  /** a second, quiet line */ say?: ComponentChildren;
  /** a small picture at the end of the line */ side?: ComponentChildren;
  value?: ComponentChildren;
  /** the value waits for the reader */ hot?: boolean;
  /** the star that lights up while this line is pointed at */ star?: string | undefined;
  out?: boolean;
  /** what is said aloud instead of the words; it must hold them */ label?: string;
  /** a line that is switched on and off */ pressed?: boolean;
}) {
  const told = value !== undefined && value !== "",
    look = told && side ? "row sided" : "row",
    inner = (
      <>
        <span class="row-in">
          <span class="row-name" dir={typeof children === "string" ? dirOf(children) : undefined}>
            {typeof children === "string" ? whole(children) : children}
          </span>
          {say && (
            <span class="row-say" dir={typeof say === "string" ? dirOf(say) : undefined}>
              {say}
            </span>
          )}
        </span>
        {told && <span class={`row-value${hot ? " hot" : ""}`}>{value}</span>}
        {side}
      </>
    ),
    light = star
      ? {
          onPointerEnter: () => pointAt(star),
          onPointerLeave: () => pointAt(null),
          onFocus: () => pointAt(star),
          onBlur: () => pointAt(null),
        }
      : {};
  return (
    <li>
      {href ? (
        <a class={look} href={href} aria-label={label} {...light} {...(out ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
          {inner}
        </a>
      ) : (
        <button type="button" class={look} onClick={onClick} aria-label={label} aria-pressed={pressed} {...light}>
          {inner}
        </button>
      )}
    </li>
  );
}

/** Words that were looked for. */
export const Found = ({ text, q, size }: { text: string; q: string; size?: number }) => (
  <>{q.trim() ? around(text, q, size).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : whole(p.text))) : whole(text)}</>
);

/** An empty field reads from the right, as its hint does; what is written in it finds its own way. */
export const wayOf = (written: string) => (written ? "auto" : "rtl");
/** A text field as tall as what is written in it, also where the browser cannot do that by itself. */
export function Area({
  value,
  onInput,
  focus,
  class: c = "",
  ...p
}: { value: string; onInput(v: string): void; focus?: boolean; class?: string } & Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "onInput" | "value" | "class"
>) {
  const r = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const e = r.current;
    if (!e || CSS.supports("field-sizing", "content")) return;
    e.style.height = "auto";
    e.style.height = `${e.scrollHeight + 3}px`;
  }, [value]);
  useEffect(() => {
    if (focus) {
      const e = r.current;
      e?.focus({ preventScroll: true });
      e?.setSelectionRange(e.value.length, e.value.length);
    }
  }, [focus]);
  return <textarea ref={r} class={`field ${c}`} dir={wayOf(value)} value={value} onInput={(e) => onInput(e.currentTarget.value)} {...p} />;
}
export function Find({
  value,
  onInput,
  label,
  focus,
  big,
}: {
  value: string;
  onInput(v: string): void;
  label: string;
  focus?: boolean;
  big?: boolean;
}) {
  const r = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focus) r.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <div class={`find${big ? " big" : ""}`}>
      <Search size={big ? 28 : 21} strokeWidth={1.6} aria-hidden />
      <input
        ref={r}
        type="search"
        value={value}
        dir={wayOf(value)}
        placeholder={label}
        aria-label={label}
        enterkeyhint="search"
        spellcheck={false}
        autocomplete="off"
        onInput={(e) => onInput(e.currentTarget.value)}
      />
      {value && (
        <Btn
          icon={X}
          label="امسح البحث"
          onClick={() => {
            onInput("");
            r.current?.focus();
          }}
        />
      )}
    </div>
  );
}

/** Nothing is here: why, and what helps. */
export const Empty = ({ title, children, act }: { title: string; children?: ComponentChildren; act?: ComponentChildren }) => (
  <div class="empty">
    <p class="say">{title}</p>
    {children && <p class="soft">{children}</p>}
    {act && <div class="act">{act}</div>}
  </div>
);
/** A thin line that grows while something is read. */
export const Line = ({ part, children }: { /** from 0 to 1 */ part: number; children: ComponentChildren }) => (
  <div class="reading">
    <p class="soft" role="status">
      {children}
    </p>
    <span class="thread" aria-hidden="true">
      <i style={{ transform: `scaleX(${Math.max(0.03, Math.min(1, part))})` }} />
    </span>
  </div>
);

/** Like useState, but the page still knows it when the reader comes back to it. */
export function useKept<T>(name: string, or: T | (() => T)): [T, (v: T) => void] {
  const bag = useRef(stop().bag).current,
    [v, set] = useState<T>(() => {
      if (!bag.has(name)) bag.set(name, typeof or === "function" ? (or as () => T)() : or);
      return bag.get(name) as T;
    });
  return [
    v,
    (x) => {
      bag.set(name, x);
      set(() => x);
    },
  ];
}
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Why something was not saved, and the one thing that helps. */
export function Fault({ e, project, children }: { e: ApiError | null; project: string; children?: ComponentChildren }) {
  const help = e && cure(e, project);
  return (
    e && (
      <p class="err" role="alert">
        {`${e.message}. `}
        {children}
        {help && <Btn href={help.href}>{help.label}</Btn>}
      </p>
    )
  );
}
