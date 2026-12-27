# Working on Madar

A static site over one shared memory: a private GitHub repository of plain files that the owner and several assistants work on. The browser reads it with the owner's key and writes back into it. There is no server.
The owner writes Arabic and does not read code: answer in short, plain Arabic, and say what changed for them. Ask in the conversation, one question at a time.

## Never

- Never put anything from a real memory into this repository: it is public. No names, no quotes, no pictures, no keys, not even in a comment, a test or a commit message. `src/sample/` holds invented projects; use those.
- Never say that something was saved before GitHub has answered. A page waits for the `Fate` that `src/state/records.ts` gives back, and an error says what happened and what helps.
- Never force a branch, and never save without `Source.save(full, branch, make)`: `make` builds the files from the branch as it is now and is asked again when somebody else was faster. That is what keeps two writers from erasing each other. When both changed the same thing, nothing is written and the owner chooses.
- Never delete a record and never change its `id`. It is archived or superseded, by the rules of the memory itself (`starter/system/PROTOCOL.md`).
- Never write an approval or an answer that the owner did not give. What the site saves counts as their word.
- Never draw text from a memory with `innerHTML`. `src/ui/Prose.tsx` turns Markdown tokens into elements.
- Never edit `starter/system/tools/memory.mjs`: it is built from `tool/` and `src/core/`. After a change there run `npm run tool`, and tell the owner that the copy in their memory has to follow.
- Never change the format of `notes-to-claude/` without reading old notes too. Assistants in other repositories rely on it (`GUIDE` in `src/memory/notes.ts`).

## Where things are

| Folder | What it does |
|---|---|
| `src/core/` | the memory itself: records, schemas, rules and which one wins, search, context, health, permissions. No DOM and no network, shared by the site and the tool |
| `tool/` | the command line that assistants use inside a memory: `start`, `claim`, `new`, `answer`, `end` and the others |
| `starter/` | an empty memory: guides, schemas, areas and the built tool. The site plants it in a new repository |
| `src/github/` | the one place that talks to `api.github.com`, and the browser's copy of what was read |
| `src/memory/` | reads one commit of a memory (`central.ts`), and turns older documents into questions, decisions, sessions and references. No DOM |
| `src/state/` | what is open and what waits. `central.ts` holds the memory, `changes.ts` what is on its way, `records.ts` writes records, `auto.ts` saves by itself, `route.ts` keeps the addresses after `#` and the way back |
| `src/space/` | the three pictures: own WebGL2, no library |
| `src/ui/`, `src/views/` | the few parts (`bits.tsx`, `Screen.tsx`, `Part.tsx`), and the pages made of them |
| `src/sample/` | the invented memory of the trial |
| `tests/` | `github.mjs` stands in for GitHub with real git repositories. `central.mjs` walks through the built site on a memory, `browser.mjs` on a list of repositories |
| `docs/` | the pictures of the guide, taken with the invented projects |

A repository is a memory when it holds `system/memory.json`. The site finds it by that file on any branch, and reads everything at one exact commit. What is asked by commit never changes and is kept in the browser; only the list of branches is asked again. Projects, areas, sections and kinds of records are never listed in the code: they come from the folders and from `system/schemas/`, so a new one appears by itself.

Without a memory every repository can be a project of its own (`place` is empty). That older way still works; there the site writes nothing outside `notes-to-claude/`, except the paragraph in `AGENTS.md`/`CLAUDE.md` that is shown to the reader first (`Connect` in `src/views/Notes.tsx`).

## How it is used

The owner found an earlier version too complicated and asked for the simplest thing there is: never to wonder where to go, and never many things at once. That is the first rule of this site.

- One page, one job. The galaxy is the projects, the brain is what is useful in more than one project, the network is who works here. They are three ways into one memory and repeat nothing.
- Every way down is the same list of large words. One way back, always at the same place, and it says where it leads. No tabs, no bars, no panels, no dialogs. What goes deeper is a page of its own; what can be undone is undone from the message at the foot of the page.
- What is asked of the reader comes first, alone in a box with its buttons. A page of text must say at a glance what it wants. Groups have clearly larger names with their count, and every name has a few words that explain it (`src/memory/tell.ts`).
- One button that looks like a button (`<Btn main>`) on a page at most, and only for what is asked. Adding is a quiet word with a line under it.
- Only what really waits for the owner is counted and orange. A proposal in an old table waits for nothing: the work went on without it.
- Assistants ask in the conversation. The site holds what was left unanswered, and never becomes the only place where a question is heard.
- Nothing has to be saved by hand. What GitHub refuses is said once, with the one thing that helps (`cure` in `src/state/save.ts`).
- What the owner answers does not wake an assistant. The answer stays in sight (`answersLeft` in `src/core/work.ts`, `#/todo`) until somebody acts on it and says what was done.
- An idea is kept for its time (`#/ideas`): an assistant carries it out or reminds of it at the stage that it names, and never starts one without a stage.
- The timeline (`#/timeline`, `src/core/story.ts`) shows only days that were written down, and says so when a beginning is only the oldest trace.
- All projects stand in one picture of time, and the legend stands outside it, in the order of the threads. There the colour alone names a project, so it wears `mark()` and not `wear()`: those shades were measured to be told apart.
- How wide a thread is counts traces of work, records and changes to the code, and never hours. The tool counts the code (`end --code`, `work`) into `projects/<name>/activity.json`: days and numbers, no word of the code.
- Two accounts of one tool are two assistants (`twin`). They sign alike, so only the `Agent:` line tells them apart, and an account that is not known is asked for (`surely` in `tool/cli.ts`).
- A number that cannot be measured is said to be unknown. Nothing is guessed, and a missing value is a gap, never a zero.
- Before adding anything to a page, take something away or give it a page of its own.

## Look

The owner chose the look from a video: a dark galaxy with a wire globe, a brain made of points, threads that light up. Keep it. The scene stands beside the words and never under them, and it means something: a star is a file of a project, a point in the brain is a record in the region of its area, and a thread in the network is work that was written down.

- Dark only. Colours are in `src/styles/base.css` and `src/space/tints.ts`; every project keeps its own. Orange (`--hot`) is only for what waits for the reader, red only for what went wrong, violet (`--found`) only for what a search found.
- Words are Vazirmatn, large and light; codes and paths are Cascadia Mono. Nothing smaller than 15px; what is read is 16px or more; fields are 16px or more, or an iPhone zooms in.
- A heading stands without a small label on top of it; the one exception is the count above a question («السؤال 1 من 5»), because it says how much is left. Facts are not strung together with dots, and links carry no arrow. The small arrow over the timeline is the owner's wish: it shows which way the days go.
- Colour never says something alone.
- It must work without WebGL, with reduced motion, by keyboard and on a phone held upright.

## Words

Simple standard Arabic, no dialect. Buttons are verbs that say what happens: «سجّل جوابي». Latin digits. Counted nouns go through `count()` in `src/words.ts`. An error says what happened and what helps.

## Before you finish

```bash
npm run format && npm run types && npm test
npm run tool          # after a change in src/core or tool
npm run walk          # needs Playwright; node tests/central.mjs <words> runs only the walks whose names hold them
```

Look at the page you changed at 1440 and at 390 wide. `SHOTS=<folder> node tests/central.mjs` keeps pictures of every page.
A push to `main` is tested and built by `.github/workflows/pages.yml`, which puts the built site on the branch `gh-pages`. GitHub Pages shows that branch; never write into it by hand.

## Things that cost time once

- `\b` does not work beside Arabic letters; use `(?![\u0621-\u064a])`.
- The page may only load from itself and talk to `api.github.com` (`RULES` in `vite.config.ts`). Something new from elsewhere fails silently in the built site and works in `npm run dev`.
- A key or a browser may be kept from `/graphql` alone. `quick()` in `src/github/live.ts` then goes the ordinary way, file by file; whatever is asked there needs both ways.
- The copy of an older answer may stand in for GitHub (`Source.lag`). It may show what was there, and it proves nothing about what is not.
- The program that opens the site offline is written in `vite.config.ts`. Its caches match with `ignoreVary`, or fonts and scripts are missed.
- `history.go()` ends later. Wait for the page, not for the call.
- An `IntersectionObserver` may hand over several entries at once; the last one is the truth.
