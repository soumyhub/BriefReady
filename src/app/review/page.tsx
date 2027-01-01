"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { play } from "@/components/audio/sound";
import { AnswerForm } from "@/components/AnswerForm";
import { Brief } from "@/components/Brief";
import { Detail, WindowStrip } from "@/components/Detail";
import { ClarityMeter } from "@/components/haveli/ClarityMeter";
import { HaveliScene, WindowLabel } from "@/components/haveli/HaveliScene";
import { WindowHero } from "@/components/haveli/WindowHero";
import { Original } from "@/components/Original";
import { RejectedList } from "@/components/Rejected";
import { Thread } from "@/components/Thread";
import { CopyButton, Sign, StatusWord, Tabs } from "@/components/ui";
import { draftStore } from "@/lib/data/review";
import { isReady } from "@/lib/project/engine";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import { applyAnswer, developerEdit } from "@/lib/review/merge";
import { buildQuestions } from "@/lib/review/questions";
import type { FieldKey, Locale, Question } from "@/lib/review/types";

type Panel = "review" | "original" | "questions" | "brief" | "rejected";
/** The windows open one by one only the first time a result is shown. */
let shown = "";
const PICTURE = { confirmed: "open", unclear: "half", missing: "shut" } as const;

export default function Review() {
  const t = useTranslations();
  const draft = draftStore.use();
  if (!draft) return <main id="main" className="min-h-[70svh]" />;
  if (!draft.result) {
    return <main id="main" className="mx-auto max-w-xl px-4 py-16"><div className="card p-8"><h1 className="text-[32px]">{t("review.title")}</h1><p className="my-4">{t("review.nothing")}</p><Link className="btn" href="/">{t("review.goHome")}</Link></div></main>;
  }

  return <Result draft={{ ...draft, result: draft.result }} />;
}

type Draft = NonNullable<ReturnType<typeof draftStore.use>>;
function Result({ draft }: { draft: Draft & { result: NonNullable<Draft["result"]> } }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const [panel, setPanel] = useState<Panel>("review");
  const [picked, setPicked] = useState<FieldKey | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [answered, setAnswered] = useState<FieldKey | null>(null);
  const [intro] = useState(() => shown !== draft.text);
  useEffect(() => { shown = draft.text; }, [draft.text]);
  const list = useRef<HTMLElement>(null);

  const { text, points, edits, result } = draft;
  const chosen = picked ?? WINDOWS.find((k) => fieldStatus(points, k) === "confirmed") ?? "pages";
  const questions: Question[] = buildQuestions(points, locale).map((q) => ({ ...q, text: edits[q.pointId] ?? q.text }));
  const current = questions.find((q) => q.pointId === openId) ?? questions[0];
  // While questions are open, the palace shows the window that the open question belongs to
  const isWindow = (k: FieldKey) => (WINDOWS as readonly FieldKey[]).includes(k);
  const claimed = result.rejected.map((r) => r.fieldKey).filter(isWindow);
  const selected = panel === "questions" && current ? current.fieldKey : panel === "rejected" && claimed.length ? claimed[0] : chosen;
  const complete = isReady(points) && WINDOWS.every((k) => fieldStatus(points, k) === "confirmed");

  function answer(q: Question, words: string) {
    const next = applyAnswer(points, q, words, crypto.randomUUID());
    draftStore.set({ ...draft, points: next });
    if (!isWindow(q.fieldKey) && fieldStatus(next, q.fieldKey) === "confirmed") play("confirm");
    setPicked(isWindow(q.fieldKey) ? q.fieldKey : null);
    setAnswered(q.fieldKey);
    setOpenId(null);
    // Back to the top of the list: it says what the answer changed, and shows the next question
    list.current?.scrollTo(0, 0);
    if (list.current && list.current.getBoundingClientRect().top < 0) list.current.scrollIntoView();
  }

  function pick(k: FieldKey) {
    setPicked(k);
    setAnswered(null);
    const question = panel === "questions" && questions.find((q) => q.fieldKey === k);
    if (question) setOpenId(question.pointId);
    else if (panel !== "review") setPanel("original");
  }
  function show(next: Panel) { setPanel(next); setAnswered(null); }

  const tabs = [
    { id: "review" as const, label: t("review.title"), phoneOnly: true },
    { id: "original" as const, label: t("review.tabOriginal") },
    { id: "questions" as const, label: t("review.tabQuestions") },
    { id: "brief" as const, label: t("review.tabBrief") },
  ];
  // Large screens have no "Review" tab, because the palace is always visible there
  const onlyPhone = panel === "review";

  return (
    <main id="main" className="scene">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[620px] bg-cover bg-center blur-2xl desk:hidden" style={{ backgroundImage: `linear-gradient(#171338c4 14%,#17133880 60%,#171338), url(/scene/window-${PICTURE[fieldStatus(points, selected)]}-780.webp)` }} />
      <HaveliScene view="palace" intro={intro} complete={complete} selected={selected} status={(k) => fieldStatus(points, k)} onSelect={pick}
        warn={claimed} locked={panel === "rejected"} label={(k, s) => <WindowLabel field={k} status={s} />} />
      <Thread watch={`${panel}-${selected}-${current?.pointId}-${points.length}`} />
      <div className="wrap relative z-10 pb-10 low:pb-3 desk:w-[calc(var(--side)+min(620px,36vw))] desk:pr-0">
        <h1 className="sr-only">{t("review.title")}</h1>
        {result.mode === "sample" && <p className="mb-2 text-small leading-snug"><b className="mr-1 text-lamp">{t("review.sampleLabel")}.</b> {t("review.sampleNote")}</p>}
        <Tabs label={t("review.title")} items={tabs} value={panel} onChange={show} className={`mb-4 low:mb-2.5 ${onlyPhone ? "tabs-first" : ""}`} />

        {onlyPhone && (
          <div className="desk:hidden">
            <WindowHero status={fieldStatus(points, selected)} className="-mx-[var(--side)] h-[clamp(220px,36svh,420px)]" />
            <ClarityMeter points={points} signs={false} className="mt-3 px-1.5" />
            <div className="my-3.5"><WindowStrip points={points} selected={selected} onSelect={setPicked} /></div>
            <div className="card px-5 py-4"><Detail points={points} field={selected} />{points.some((p) => p.fieldKey === selected && p.source === "original") && <button type="button" className="link" onClick={() => setPanel("original")}>{t("review.showOriginal")}</button>}</div>
          </div>
        )}

        {(onlyPhone || panel === "original") && (
          <div className={onlyPhone ? "max-desk:hidden" : ""}>
            <div data-thread-box className="card max-h-[40svh] min-h-[210px] overflow-y-auto px-5 py-5 desk:px-8 desk:py-6 low:min-h-0 low:px-5 low:py-3"><Original text={text} points={points} selected={selected} big onPick={pick} /></div>
            <div className="card mt-4 px-5 py-4 desk:px-8 low:mt-2.5 low:px-5 low:py-3"><Detail points={points} field={selected} /></div>
            <ClarityMeter points={points} className="mt-4 low:mt-2.5 max-desk:hidden" />
          </div>
        )}

        {(onlyPhone || panel === "original") && (
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 low:mt-2.5 low:gap-y-1">
            <button type="button" className="btn max-desk:w-full" onClick={() => show(questions.length ? "questions" : "brief")}>{questions.length ? t("review.ask", { n: questions.length }) : t("review.seeBrief")}</button>
            <button type="button" className="link max-desk:mx-auto" onClick={() => { show("rejected"); play("warn"); }}>{t("review.rejectedLink", { n: result.rejected.length })}</button>
            <p className="w-full leading-relaxed low:text-small low:leading-normal">{t("review.legend")} <b className="font-semibold text-lamp">{t("review.promise")}</b></p>
          </div>
        )}

        {panel === "questions" && (
          <section ref={list} data-thread-box className="card px-5 py-5 desk:max-h-[calc(100svh-var(--header)-170px)] desk:overflow-y-auto desk:px-7">
            <div className="mb-4 desk:hidden"><WindowStrip points={points} selected={selected} onSelect={(k) => { setPicked(k); setPanel("review"); }} /></div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 className="text-h2">{t("questions.title")}</h2>{questions.length > 0 && <span className="font-semibold text-lamp">{t("questions.progress", { n: questions.length })}</span>}</div>
            <ClarityMeter points={points} width={20} className="mt-2 max-desk:[&>[role=img]]:hidden" />
            <div aria-live="polite">{answered && <p className="pane rise mt-3 flex items-center gap-3 px-4 py-3"><Sign status={fieldStatus(points, answered)} width={22} /><span>{t(`field.${answered}`)}: <StatusWord status={fieldStatus(points, answered)} />. {t(fieldStatus(points, answered) !== "confirmed" ? "questions.stillShut" : isWindow(answered) ? "questions.opened" : "review.clientAnswer")}</span></p>}</div>
            {questions.length ? <p className="mt-1 text-small text-quiet">{t("questions.note")}</p> : <p className="mt-3">{t("questions.none")}</p>}
            <ol className="mt-3">
              {questions.map((q, i) => {
                const open = q === current;
                const point = points.find((p) => p.id === q.pointId)!;
                return (
                  <li key={q.pointId} className="border-t border-white/25 py-3">
                    {editing === q.pointId ? (
                      <input autoFocus className="field" aria-label={t("questions.edited")} defaultValue={q.text} maxLength={400} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
                        onBlur={(e) => { const v = e.target.value.trim(); draftStore.set({ ...draft, edits: v ? { ...edits, [q.pointId]: v } : edits }); setEditing(null); }} />
                    ) : (
                      <button type="button" aria-expanded={open} data-thread-from={open || undefined} className="flex min-h-11 w-full gap-3 text-left" onClick={() => { setOpenId(q.pointId); setAnswered(null); }}>
                        <span className="text-quiet">{i + 1}.</span><span className="flex-1"><span className={`block ${open ? "text-lead font-semibold" : ""}`}>{q.text}</span>{isWindow(q.fieldKey) && <span className="block text-small text-quiet">{t("questions.opens", { name: t(`field.${q.fieldKey}`) })}</span>}</span>
                      </button>
                    )}
                    {open && (
                      <div className="rise">
                        {point.reason === "no_clear_answer" && <p className="mt-1 text-unclear">{t("reason.no_clear_answer")}</p>}
                        <div className="flex items-center justify-between text-small text-quiet"><span>{t("questions.answerAs")}</span><button type="button" className="link" onClick={() => setEditing(q.pointId)}>{t("brief.edit")}</button></div>
                        <AnswerForm key={q.pointId + q.kind + points.filter((p) => p.source === "reply").length} question={q} onAnswer={(w) => answer(q, w)} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {questions.length > 0 && <CopyButton className="btn btn-line mt-2" text={() => questions.map((q, i) => `${i + 1}. ${q.text}${q.options.length ? `\n${q.options.map((o) => `   - ${o}`).join("\n")}` : ""}`).join("\n")}>{t("questions.copy")}</CopyButton>}
          </section>
        )}

        {panel === "brief" && (
          <section className="card px-5 py-5 desk:max-h-[calc(100svh-var(--header)-170px)] desk:overflow-y-auto desk:px-7">
            <Brief points={points} note={t("brief.note")} onEdit={(id, value) => draftStore.set({ ...draft, points: points.map((p) => (p.id === id && value.trim() !== (p.value ?? "") ? developerEdit(p, value) : p)) })} />
          </section>
        )}
        {panel === "rejected" && <section data-thread-box className="card px-5 py-5 desk:px-7"><RejectedList items={result.rejected} /></section>}
        <Link href="/" className="link mt-3 low:mt-0">{t("review.new")}</Link>
      </div>
    </main>
  );
}
