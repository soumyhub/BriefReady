"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { AnswerForm } from "@/components/AnswerForm";
import { Brief } from "@/components/Brief";
import { Detail, WindowStrip } from "@/components/Detail";
import { Original } from "@/components/Original";
import { Palace } from "@/components/Palace";
import { RejectedList } from "@/components/Rejected";
import { CopyButton, StatusWord, Tabs } from "@/components/ui";
import { draftStore } from "@/lib/data/review";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import { applyAnswer, developerEdit } from "@/lib/review/merge";
import { buildQuestions } from "@/lib/review/questions";
import type { FieldKey, Locale, Question } from "@/lib/review/types";

type Panel = "review" | "original" | "questions" | "brief" | "rejected";
const PICTURE = { confirmed: "open", unclear: "half", missing: "shut" } as const;

export default function Review() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const draft = draftStore.use();
  const [panel, setPanel] = useState<Panel>("review");
  const [picked, setPicked] = useState<FieldKey | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const list = useRef<HTMLElement>(null);

  if (!draft) return <main id="main" className="min-h-[70svh]" />;
  if (!draft.result) {
    return <main id="main" className="mx-auto max-w-xl px-4 py-16"><div className="card p-8"><h1 className="text-[32px]">{t("review.title")}</h1><p className="my-4">{t("review.nothing")}</p><Link className="btn" href="/">{t("review.goHome")}</Link></div></main>;
  }

  const { text, points, edits, result } = draft;
  const selected = picked ?? WINDOWS.find((k) => fieldStatus(points, k) === "confirmed") ?? "pages";
  const questions: Question[] = buildQuestions(points, locale).map((q) => ({ ...q, text: edits[q.pointId] ?? q.text }));
  const current = questions.find((q) => q.pointId === openId) ?? questions[0];

  function answer(q: Question, words: string) {
    draftStore.set({ ...draft!, points: applyAnswer(points, q, words, crypto.randomUUID()) });
    setPicked(q.fieldKey);
    setOpenId(null);
    // Back to the top of the list: it says what the answer changed, and shows the next question
    list.current?.scrollTo(0, 0);
    if (list.current && list.current.getBoundingClientRect().top < 0) list.current.scrollIntoView();
  }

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
      <Palace points={points} selected={selected} onSelect={(k) => { setPicked(k); if (panel === "brief" || panel === "rejected") setPanel("original"); }} />
      <div className="relative z-10 px-4 pb-14 desk:ml-16 desk:w-[min(500px,36vw)] desk:px-0">
        <h1 className="sr-only">{t("review.title")}</h1>
        {result.mode === "sample" && <p className="mb-2 px-1.5 text-[16px] leading-snug desk:px-0"><b className="mr-1 text-lamp">{t("review.sampleLabel")}.</b> {t("review.sampleNote")}</p>}
        <Tabs label={t("review.title")} items={tabs} value={panel} onChange={setPanel} className={`mb-4 px-1.5 desk:px-0 ${onlyPhone ? "[&>:nth-child(2)]:desk:border-lamp [&>:nth-child(2)]:desk:font-bold" : ""}`} />

        {onlyPhone && (
          <div className="desk:hidden">
            <img src={`/scene/window-${PICTURE[fieldStatus(points, selected)]}-780.webp`} alt="" className="-mx-4 h-[330px] w-[calc(100%+2rem)] max-w-none object-cover object-[50%_42%]" />
            <div className="my-3.5"><WindowStrip points={points} selected={selected} onSelect={setPicked} /></div>
            <div className="card px-5 py-4"><Detail points={points} field={selected} />{points.some((p) => p.fieldKey === selected && p.source === "original") && <button type="button" className="link" onClick={() => setPanel("original")}>{t("review.showOriginal")}</button>}</div>
          </div>
        )}

        {(onlyPhone || panel === "original") && (
          <div className={onlyPhone ? "max-desk:hidden" : ""}>
            <div className="card max-h-[46svh] min-h-[230px] overflow-y-auto px-5 py-5 desk:px-8 desk:py-6"><Original text={text} points={points} selected={selected} big /></div>
            <div className="card mt-4 px-5 py-4 desk:px-8"><Detail points={points} field={selected} /></div>
          </div>
        )}

        {(onlyPhone || panel === "original") && (
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            {questions.length > 0 && <button type="button" className="btn max-desk:w-full" onClick={() => setPanel("questions")}>{t("review.ask", { n: questions.length })}</button>}
            <button type="button" className="link max-desk:mx-auto" onClick={() => setPanel("rejected")}>{t("review.rejectedLink", { n: result.rejected.length })}</button>
            <p className="w-full px-1.5 leading-relaxed desk:px-0">{t("review.legend")}</p>
          </div>
        )}

        {panel === "questions" && (
          <section ref={list} className="card px-5 py-5 desk:max-h-[70svh] desk:overflow-y-auto desk:px-7">
            <div className="mb-4 desk:hidden"><WindowStrip points={points} selected={selected} onSelect={(k) => { setPicked(k); setPanel("review"); }} /></div>
            <h2 className="text-[30px]">{t("questions.title")}</h2>
            {picked && <p aria-live="polite" className="mt-2">{t(`field.${picked}`)}: <StatusWord status={fieldStatus(points, picked)} /></p>}
            {questions.length ? <p className="mt-1 text-[16px] text-quiet">{t("questions.note")}</p> : <p className="mt-3">{t("questions.none")}</p>}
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
                      <button type="button" aria-expanded={open} className="flex min-h-11 w-full gap-3 text-left" onClick={() => setOpenId(q.pointId)}>
                        <span className="text-quiet">{i + 1}.</span><span className={open ? "text-[20px] font-semibold" : ""}>{q.text}</span>
                      </button>
                    )}
                    {open && (
                      <div className="rise">
                        {point.reason === "no_clear_answer" && <p className="mt-1 text-unclear">{t("reason.no_clear_answer")}</p>}
                        <div className="flex items-center justify-between text-[16px] text-quiet"><span>{t("questions.answerAs")}</span><button type="button" className="link" onClick={() => setEditing(q.pointId)}>{t("brief.edit")}</button></div>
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
          <section className="card px-5 py-5 desk:max-h-[70svh] desk:overflow-y-auto desk:px-7">
            <Brief points={points} note={t("brief.note")} onEdit={(id, value) => draftStore.set({ ...draft, points: points.map((p) => (p.id === id && value.trim() !== (p.value ?? "") ? developerEdit(p, value) : p)) })} />
          </section>
        )}
        {panel === "rejected" && <section className="card px-5 py-5 desk:px-7"><RejectedList items={result.rejected} /></section>}
        <Link href="/" className="link mt-3 px-1.5 desk:px-0">{t("review.new")}</Link>
      </div>
    </main>
  );
}
