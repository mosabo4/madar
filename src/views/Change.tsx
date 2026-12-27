import { useEffect, useMemo, useState } from "preact/hooks";
import type { Change, Commit } from "../github/types";
import { schemaOf } from "../core/memory";
import { pathOut, type Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { inLine } from "../memory/tell";
import { memory } from "../state/central";
import { pageOfPath } from "../state/links";
import { doerOf } from "../state/network";
import { write } from "../state/overlay";
import { why } from "../state/records";
import { toFile, toTime } from "../state/route";
import { lit } from "../state/space";
import { sample, source } from "../state/store";
import { N, clean, count, dirOf, fullDay, time } from "../words";
import { Btn, Empty } from "../ui/bits";
import { FileChange } from "../ui/Diff";
import { Live } from "../ui/Live";
import { Screen } from "../ui/Screen";

/** What one change did, word by word. */
export function ChangePage({ p, d, sha }: { p: Project; d: Dossier; sha: string }) {
  const known = d.commits.find((c) => c.sha.startsWith(sha)),
    [got, setGot] = useState<{ commit: Commit; files: Change[] } | null>(null),
    [lost, setLost] = useState(""),
    [most, setMost] = useState(12),
    c = got?.commit ?? known,
    m = memory.value,
    title = d.root ? inLine(m, clean(c?.title ?? "تعديل")) : clean(c?.title ?? "تعديل"),
    body = c?.body.replace(/^(Co-Authored-By|Claude-Session|Agent|Session|Via|Owner-OK):.*$/gim, "").trim(),
    who = c && (d.root ? doerOf(c).name : c.author);
  useEffect(() => {
    let on = true;
    source.value
      ?.change(d.repo.full, sha)
      .then((x) => on && setGot(x))
      .catch((e: Error) => on && setLost(e.message));
    return () => {
      on = false;
    };
  }, [sha]);
  // in a central memory a change can touch other projects as well; those files stand in the change of the whole memory
  const files = useMemo(
      () =>
        (got?.files ?? [])
          .flatMap((f) => {
            const path = pathOut(d, f.path);
            return path === undefined ? [] : [{ ...f, path }];
          })
          .sort((a, b) => Number(/\.md$/i.test(b.path)) - Number(/\.md$/i.test(a.path)) || b.plus + b.minus - a.plus - a.minus),
      [got],
    ),
    others = (got?.files.length ?? 0) - files.length;
  // the files that changed light up together
  useEffect(() => {
    lit.value = files.length ? new Set(files.map((f) => `${p.id}:${f.path}`)) : null;
    return () => {
      lit.value = null;
    };
  }, [files]);
  return (
    <Screen
      kind="ask change"
      title={<Live text={title} d={d} project={p.id} />}
      name={title}
      say={c && `${fullDay(c.date)}، ${time(c.date)}${who ? `، ${who}` : ""}`}
    >
      {body && (
        <p class="body" dir={dirOf(body)}>
          <Live text={body} d={d} project={p.id} />
        </p>
      )}
      {lost ? (
        <Empty title={lost} />
      ) : !got ? (
        <p class="soft body" role="status">
          يُقرأ التعديل
        </p>
      ) : (
        <section class="group">
          <h2>{`تغيّر ${count(files.length, N.file)}`}</h2>
          {files.slice(0, most).map((f, i) => {
            const rec = d.root ? m.byPath.get(`${d.root}/${f.path}`) : undefined;
            return (
              <FileChange
                key={f.path}
                f={f}
                title={rec?.title ?? d.docs.get(f.path)?.title ?? f.path.split("/").at(-1)!}
                schema={rec && schemaOf(m, rec)}
                name={(id) => m.records.get(id)?.title ?? id}
                href={(line) =>
                  rec ? pageOfPath(rec.path, line) : d.entries.some((e) => e.path === f.path) ? toFile(p.id, f.path, line) : undefined
                }
                open={!i}
              />
            );
          })}
          {files.length > most && (
            <div class="act">
              <Btn onClick={() => setMost(most + 40)}>{`أظهر البقية، ${count(files.length - most, N.file)}`}</Btn>
            </div>
          )}
          {others > 0 && (
            <div class="act">
              <Btn href={toTime(sha)}>{`وتغيّر معه خارج المشروع ${count(others, N.file)}`}</Btn>
            </div>
          )}
        </section>
      )}
      <div class="act">
        {!(d.root && why.value) && (
          <Btn main onClick={() => write(p.id, { about: [sha.slice(0, 10)] })}>
            اكتب لـ Claude عنه
          </Btn>
        )}
        {!sample.value && c && (
          <Btn href={c.url} out>
            افتحه في GitHub
          </Btn>
        )}
      </div>
    </Screen>
  );
}
