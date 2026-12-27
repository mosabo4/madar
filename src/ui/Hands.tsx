import { useState } from "preact/hooks";
import type { Dossier } from "../memory/dossier";
import type { Project } from "../memory/load";
import { inWords, saidOf, setAnswer, type Ask } from "../state/asks";
import { toFile } from "../state/route";
import { dirOf } from "../words";
import { Area, Btn } from "./bits";
import { Live } from "./Live";

/** What holds until there is an answer, and the answer itself: one tap for what stands there, or a few words. */
export function Hands({ p, d, ask, onDone, onLater }: { p: Project; d: Dossier; ask: Ask; onDone(): void; onLater?(): void }) {
  const had = saidOf(p.id, d, ask.id),
    offer = ask.kind === "proposal",
    [open, setOpen] = useState(!offer && !ask.now && !had),
    [text, setText] = useState(had?.text ?? ""),
    done = (v: { accept?: boolean; text: string }) => {
      setAnswer(p.id, ask.id, v);
      setOpen(false);
      onDone();
    };
  const later = onLater && <Btn onClick={onLater}>لاحقًا</Btn>;
  return (
    <>
      {ask.now && (
        <p class="say" dir={dirOf(ask.now)}>
          العمل الآن على أساس: <Live text={ask.now} d={d} project={p.id} skip={ask.id} />
        </p>
      )}
      {offer && ask.why && (
        <p class="say" dir={dirOf(ask.why)}>
          السبب: <Live text={ask.why} d={d} project={p.id} skip={ask.id} />
        </p>
      )}
      {had && !open ? (
        <>
          <p class="yours" dir="auto">
            <span>جوابك: </span>
            {inWords(had)}
          </p>
          <div class="act">
            {onLater && (
              <Btn main onClick={onLater}>
                التالي
              </Btn>
            )}
            {had.at === "here" && (
              <>
                <Btn onClick={() => setOpen(true)}>غيّر جوابك</Btn>
                <Btn onClick={() => setAnswer(p.id, ask.id, null)}>تراجع عنه</Btn>
              </>
            )}
          </div>
        </>
      ) : open ? (
        <form
          class="reply"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) done({ text: text.trim() });
          }}
        >
          <Area
            value={text}
            onInput={(v) => setText(v)}
            focus={!!ask.now || offer || !!had}
            rows={2}
            aria-label={offer ? "رأيك في المقترح" : "جوابك"}
            placeholder={offer ? "ما رأيك في هذا المقترح؟" : "اكتب جوابك"}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && text.trim()) {
                e.preventDefault();
                done({ text: text.trim() });
              }
            }}
          />
          <div class="act">
            <Btn main type="submit" disabled={!text.trim()}>
              {offer ? "سجّل رأيي" : "سجّل جوابي"}
            </Btn>
            {(ask.now || offer || had) && <Btn onClick={() => setOpen(false)}>رجوع</Btn>}
            {!ask.now && !offer && !had && later}
          </div>
        </form>
      ) : (
        <div class="act">
          <Btn main onClick={() => done(offer ? { text: "معتمد" } : { accept: true, text: "" })}>
            موافق
          </Btn>
          {offer && <Btn onClick={() => done({ text: "مرفوض" })}>أرفض</Btn>}
          <Btn onClick={() => setOpen(true)}>{offer ? "رد آخر" : "جواب آخر"}</Btn>
          {later}
        </div>
      )}
      <Details p={p} d={d} ask={ask} />
    </>
  );
}

/** Why it matters and where it is written: there for whoever asks. */
export function Details({ p, d, ask, open }: { p: Project; d: Dossier; ask: Ask; open?: boolean }) {
  const [more, setMore] = useState(!!open),
    line = (t: string) => <Live text={t} d={d} project={p.id} skip={ask.id} />;
  if (!more)
    return (
      <div class="more">
        <Btn onClick={() => setMore(true)}>التفاصيل</Btn>
      </div>
    );
  return (
    <dl class="more">
      {ask.kind === "question" && ask.why && (
        <>
          <dt>لماذا يهم</dt>
          <dd dir={dirOf(ask.why)}>{line(ask.why)}</dd>
        </>
      )}
      {ask.where && (
        <>
          <dt>يؤثر في</dt>
          <dd dir={dirOf(ask.where)}>{line(ask.where)}</dd>
        </>
      )}
      <dt>مكانه</dt>
      <dd>
        <a class="link" href={toFile(p.id, ask.place.path, ask.place.line)}>
          {d.docs.get(ask.place.path)?.title ?? ask.place.path}
        </a>
        {`، ${ask.id}`}
      </dd>
    </dl>
  );
}
