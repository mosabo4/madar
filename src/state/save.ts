import { signal } from "@preact/signals";
import { ApiError, type Now, type Work, type Written } from "../github/types";
import { BOARD, PICTURES, changedPicks, mergePicks, nextOwn, readBoard, writeBoard, type Pick } from "../memory/board";
import { withNotes, type Dossier } from "../memory/dossier";
import {
  GUIDE,
  KIND,
  POINTER,
  nextId,
  notePath,
  readNote,
  rulesWithout,
  stamp,
  titleFrom,
  writeNote,
  type Draft,
  type Note,
} from "../memory/notes";
import { HOME } from "../memory/roles";
import { isoDay } from "../words";
import { toSettings } from "./route";
import { moved } from "./central";
import { VIA } from "./records";
import { answers, files, openProject, outbox, picking, source } from "./store";
import { say } from "./toast";

/**
 * All writing goes through here: one commit per save, only in the reader's own folder, always on top of what is in GitHub at that
 * moment, and nothing is lost when it fails.
 */
export interface Picture {
  name: string;
  ext: string;
  bytes: Uint8Array;
}
export const busy = signal<Record<string, boolean>>({});
export const canWrite = (d?: Dossier) => !!d && (d.desk.away ? true : d.repo.canWrite);

/** Saves must not start the builds and deploys that a push starts in some projects. */
const message = (s: string) => `${s} [skip ci]\n\n${VIA}\n`;
/** The page that explains the folder to assistants comes with the first thing written there. */
const guide = (now: Now, folder: string): Written[] => {
  const path = `${folder}/README.md`;
  return now.entries.some((e) => e.path === path) ? [] : [{ path, text: GUIDE }];
};
const show = (id: string, change: (d: Dossier) => Dossier) => {
  const l = files.value[id];
  if (l?.d) files.value = { ...files.value, [id]: { ...l, d: change(l.d) } };
};
/** What went wrong, in words for the reader. The page that asked for the save says them where the reader looks. */
const failed = (e: unknown, or: string): ApiError => {
  if (e instanceof ApiError) return e;
  console.error(e);
  return new ApiError("server", or);
};

/** What helps when GitHub refuses for a reason that waiting does not change. */
export const cure = (e: ApiError, id: string): { label: string; href: string } | undefined =>
  e.kind === "readonly" || e.kind === "auth"
    ? { label: "غيّر المفتاح", href: "#/settings/key" }
    : e.kind === "guarded"
      ? { label: "افتح إعدادات المشروع", href: toSettings(id) }
      : undefined;

type Where = (d: Dossier) => { full: string; branch: string };
const atDesk: Where = (d) => ({ full: d.desk.full, branch: d.desk.branch });
/** One save. When its branch is gone from GitHub the memory has moved, so it is looked up once more before giving up. */
async function write(id: string, make: (now: Now, d: Dossier) => Work | Promise<Work>, where: Where = atDesk): Promise<void> {
  const s = source.value,
    d = files.value[id]?.d;
  if (!s || !d) throw new ApiError("missing", "لم يُقرأ هذا المشروع بعد");
  const save = async (x: Dossier) => {
    const { full, branch } = where(x);
    await s.save(full, branch, (now) => make(now, x));
    moved();
  };
  busy.value = { ...busy.value, [id]: true };
  try {
    try {
      await save(d);
    } catch (e) {
      if (!(e instanceof ApiError) || e.kind !== "missing") throw e;
      await openProject(id, true);
      const next = files.value[id]?.d;
      if (!next || where(next).branch === where(d).branch) throw e;
      await save(next);
    }
  } finally {
    busy.value = { ...busy.value, [id]: false };
  }
}

export async function saveNote(id: string, draft: Draft, pictures: Picture[] = []): Promise<Note> {
  let note!: Note;
  await write(id, (now, d) => {
    const { folder, branch } = d.desk,
      nid = nextId([...now.entries.map((e) => e.path).filter((p) => p.startsWith(`${folder}/`)), ...d.notes.map((n) => n.path)]);
    const files = pictures.map((p, i) => ({
      path: `pictures/${nid}-${i + 1}.${p.ext}`,
      name: p.name.replace(/[[\]\n]/g, " ").trim(),
      bytes: p.bytes,
    }));
    const text = [draft.text.trim(), ...files.map((f) => `![${f.name}](${f.path})`)].filter(Boolean).join("\n\n");
    note = {
      ...draft,
      text,
      title: draft.title || titleFrom(draft.text) || KIND[draft.kind],
      id: nid,
      stage: "new",
      created: stamp(),
      path: notePath(nid, folder),
      branch,
    };
    return {
      message: message(`ملاحظة ${nid}: ${note.title}`),
      files: [
        { path: note.path, text: writeNote(note) },
        ...files.map((f) => ({ path: `${folder}/${f.path}`, bytes: f.bytes })),
        ...guide(now, folder),
      ],
    };
  });
  show(id, (d) => withNotes(d, [note, ...d.notes.filter((n) => n.path !== note.path)]));
  void openProject(id, true);
  return note;
}
export type Sent = { state: "saved"; note: Note } | { state: "kept" } | { state: "failed"; error: ApiError };
/** Saves now, or keeps the note until there is a connection. */
export async function sendNote(id: string, draft: Draft, pictures: Picture[] = []): Promise<Sent> {
  try {
    return { state: "saved", note: await saveNote(id, draft, pictures) };
  } catch (e) {
    if (e instanceof ApiError && e.kind === "offline" && !pictures.length) {
      outbox.value = [...outbox.value, { id: `${Date.now()}`, project: id, draft, at: new Date().toISOString() }];
      return { state: "kept" };
    }
    return { state: "failed", error: failed(e, "لم تُحفظ الملاحظة") };
  }
}
export const dropWaiting = (id: string) => {
  outbox.value = outbox.value.filter((w) => w.id !== id);
};
let emptying = false;
/** Two open tabs share what waits to be saved; the lock keeps them from sending the same thing twice. Says whether it was this tab's turn. */
export const alone = async (name: string, work: () => Promise<void>): Promise<boolean> => {
  let asked = false;
  try {
    return await navigator.locks.request(`madar-${name}`, { ifAvailable: true }, async (l) => {
      asked = true;
      if (l) await work();
      return !!l;
    });
  } catch (e) {
    if (asked) throw e;
    // an old browser has no locks, and a closed frame refuses them: what was written is saved all the same
    await work();
    return true;
  }
};
export async function emptyOutbox(): Promise<void> {
  if (emptying || !outbox.value.length) return;
  emptying = true;
  try {
    await alone("outbox", async () => {
      for (const w of outbox.value) {
        if (!files.value[w.project]?.d || !outbox.value.some((x) => x.id === w.id)) continue;
        try {
          await saveNote(w.project, w.draft);
          dropWaiting(w.id);
          say("حُفظ ما كتبته بلا اتصال", "good");
        } catch (e) {
          if (!(e instanceof ApiError && e.kind === "offline")) say(failed(e, "لم تُحفظ الملاحظة").message, "bad");
          return;
        }
      }
    });
  } finally {
    emptying = false;
  }
}

/** A note can be changed or taken back until an assistant has started on it; after that a change would write over the reply. */
async function untouched(now: Now, note: Note): Promise<Note> {
  const src = await now.text(note.path),
    at = src === undefined ? undefined : readNote(note.path, src);
  if (!at) throw new ApiError("conflict", `الملاحظة ${note.id} لم تعد في الملف`);
  if (at.reply !== note.reply) throw new ApiError("conflict", `وصل رد على الملاحظة ${note.id} قبل قليل. اقرأه أولًا`);
  if (at.stage !== note.stage) throw new ApiError("conflict", `بدأ مساعد العمل على الملاحظة ${note.id}. اكتب ملاحظة جديدة بدل تغييرها`);
  return at;
}
const whereIs =
  (note: Note): Where =>
  (d) => ({ full: d.desk.full, branch: d.notes.find((n) => n.path === note.path)?.branch ?? note.branch ?? d.desk.branch });

export async function editNote(
  id: string,
  note: Note,
  v: Partial<{ text: string; when: Note["when"]; kind: Note["kind"]; stage: Note["stage"] }>,
): Promise<ApiError | null> {
  let next = note;
  try {
    await write(
      id,
      async (now) => {
        next = { ...note, ...(await untouched(now, note)), ...v, title: v.text !== undefined ? titleFrom(v.text) : note.title };
        return { message: message(`ملاحظة ${note.id}: تعديل`), files: [{ path: note.path, text: writeNote(next) }] };
      },
      whereIs(note),
    );
    show(id, (d) =>
      withNotes(
        d,
        d.notes.map((n) => (n.path === note.path ? next : n)),
      ),
    );
    void openProject(id, true);
    return null;
  } catch (e) {
    void openProject(id, true);
    return failed(e, "لم يُحفظ التعديل");
  }
}
export async function withdraw(id: string, note: Note): Promise<ApiError | null> {
  let had: Written[] = [];
  const undo = () =>
    void write(
      id,
      (now) => {
        if (now.entries.some((e) => e.path === note.path)) throw new ApiError("conflict", `كُتبت بعدها ملاحظة برقم ${note.id}`);
        return { message: message(`ملاحظة ${note.id}: إرجاع`), files: had };
      },
      whereIs(note),
    )
      .then(() => {
        show(id, (d) => withNotes(d, [note, ...d.notes]));
        void openProject(id, true);
      })
      .catch((e: unknown) => say(failed(e, "لم ترجع الملاحظة").message, "bad"));
  try {
    await write(
      id,
      async (now, d) => {
        await untouched(now, note);
        const mine = now.entries.filter((e) => e.path === note.path || e.path.startsWith(`${d.desk.folder}/pictures/${note.id}-`));
        had = mine.map((e) => ({ path: e.path, sha: e.sha }));
        return { message: message(`ملاحظة ${note.id}: سحب`), files: [], remove: mine.map((e) => e.path) };
      },
      whereIs(note),
    );
    show(id, (d) =>
      withNotes(
        d,
        d.notes.filter((n) => n.path !== note.path),
      ),
    );
    say("سُحبت الملاحظة", "good", { label: "تراجع", run: undo });
    return null;
  } catch (e) {
    void openProject(id, true);
    return failed(e, "لم تُسحب الملاحظة");
  }
}

export async function saveAnswers(id: string): Promise<ApiError | null> {
  const sent = answers.value[id] ?? {},
    list = Object.entries(sent);
  if (!list.length) return null;
  const r = await sendNote(id, {
    kind: "answer",
    when: "first",
    title: list.length === 1 ? `جواب ${list[0]![0]}` : `أجوبة ${list.length} من الأسئلة`,
    text: "",
    about: list.map(([q]) => q),
    refs: [],
    answers: list.map(([q, a]) => ({ id: q, text: a.text, ...(a.accept ? { accept: true } : {}) })),
  });
  if (r.state === "failed") return r.error;
  // an answer given while these were on their way waits for the next save
  const left = Object.fromEntries(Object.entries(answers.value[id] ?? {}).filter(([q, a]) => sent[q] !== a)),
    { [id]: _, ...rest } = answers.value;
  answers.value = Object.keys(left).length ? { ...rest, [id]: left } : rest;
  return null;
}

/** Writes the choices that wait, and with them one the reader brings along: a link or a picture of their own. */
export async function savePicks(id: string, add?: { pick: Omit<Pick, "id">; picture?: Omit<Picture, "name"> }): Promise<ApiError | null> {
  const sent = picking.value[id];
  let list: Pick[] = [];
  try {
    await write(id, async (now, d) => {
      const { folder } = d.desk,
        move = (p: string) => p.replace(HOME, folder),
        board = move(BOARD),
        src = await now.text(board),
        theirs = src === undefined ? [] : readBoard(src),
        pictures: Written[] = [];
      list = sent ? mergePicks(sent.was, sent.now, theirs) : theirs;
      if (add) {
        const nid = nextOwn([...theirs, ...list]),
          path = add.picture ? `${PICTURES}/${nid}.${add.picture.ext}` : undefined;
        list = [...list, { id: nid, ...add.pick, ...(path ? { file: path } : {}) }];
        if (path) pictures.push({ path: move(path), bytes: add.picture!.bytes });
      }
      // a picture that no choice uses any more goes with it
      const gone = theirs.filter((p) => p.file && !list.some((x) => x.file === p.file)).map((p) => move(p.file!));
      return {
        message: message("مراجع: تحديث الاختيارات"),
        files: [{ path: board, text: writeBoard(list, isoDay(new Date())) }, ...pictures, ...guide(now, folder)],
        remove: gone,
      };
    });
    show(id, (d) => ({ ...d, picks: list }));
    // choices made while these were on their way wait for the next save
    const p = picking.value[id],
      { [id]: _, ...rest } = picking.value,
      was = sent?.now ?? p?.was ?? [];
    picking.value = p && p !== sent && changedPicks(was, p.now) ? { ...rest, [id]: { was, now: p.now } } : rest;
    void openProject(id, true);
    return null;
  } catch (e) {
    return failed(e, "لم تُحفظ المراجع");
  }
}

const pointed = (src: string) => `${src.replace(/\s*$/, "")}\n\n${POINTER}`;
/** The one change this site makes to a file it did not write: a paragraph at the end of the rules, as they stand in GitHub now. */
export async function connect(id: string): Promise<ApiError | null> {
  try {
    await write(
      id,
      async (now) => {
        const text = new Map<string, string>();
        for (const p of ["AGENTS.md", "CLAUDE.md"]) {
          const src = await now.text(p);
          if (src !== undefined) text.set(p, src);
        }
        const need = rulesWithout((p) => text.get(p)),
          files: Written[] = text.size
            ? need.map((path) => ({ path, text: pointed(text.get(path)!) }))
            : [
                { path: "AGENTS.md", text: pointed("# تعليمات المساعدين") },
                { path: "CLAUDE.md", text: "@AGENTS.md\n" },
              ];
        return { message: message("ربط المساعدين بملاحظات صاحب المشروع"), files: files.length ? [...files, ...guide(now, HOME)] : [] };
      },
      (d) => ({ full: d.repo.full, branch: d.branch }),
    );
    await openProject(id, true);
    return null;
  } catch (e) {
    return failed(e, "لم تُضف الفقرة");
  }
}
