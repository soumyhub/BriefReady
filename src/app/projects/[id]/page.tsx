"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { play } from "@/components/audio/sound";
import { AnswerForm } from "@/components/AnswerForm";
import { Brief } from "@/components/Brief";
import { Detail, WindowStrip } from "@/components/Detail";
import { ClarityMeter } from "@/components/haveli/ClarityMeter";
import { Original } from "@/components/Original";
import { MemberPage } from "@/components/Page";
import { RejectedList } from "@/components/Rejected";
import { Sign, StatusWord, Tabs } from "@/components/ui";
import { change, useDemo } from "@/lib/data/projects";
import * as engine from "@/lib/project/engine";
import { MUST_KNOW, WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Locale } from "@/lib/review/types";

type Tab = "review" | "questions" | "brief" | "history";

export default function Workspace() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { id } = useParams<{ id: string }>();
  const { projects } = useDemo();
  const p = projects.find((x) => x.id === id);
  const [tab, setTab] = useState<Tab>("review");
  const [picked, setPicked] = useState<FieldKey | null>(null);
  const [error, setError] = useState<engine.ErrorCode | null>(null);

  return (
    <MemberPage>
      {(me) => {
        const member = p && (p.client.id === me.id || p.developer?.id === me.id);
        if (!p || !member) return <div className="card max-w-lg p-7"><p className="mb-4">{t("error.NOT_ALLOWED")}</p><Link className="btn" href="/dashboard">{t("nav.dashboard")}</Link></div>;
        const selected = picked ?? WINDOWS.find((k) => fieldStatus(p.points, k) === "confirmed") ?? "pages";
        const act = (rule: (x: engine.Project) => engine.Project) => setError(change(p.id, rule));
        return (
          <div className="grid gap-x-12 gap-y-6 desk:grid-cols-[1fr_minmax(360px,464px)]">
            <div className="min-w-0">
              <h1 className="break-words px-1.5 text-[38px] desk:px-0 desk:text-[52px]">{p.title}</h1>
              <p className="mt-1 px-1.5 text-quiet desk:px-0">{t(`dash.${p.status}`)}. {t("work.version", { n: p.version })}{p.sample && `. ${t("review.sampleLabel")}: ${t("review.sampleNote")}`}</p>
              <Tabs label={p.title} className="my-3 px-1.5 desk:px-0" value={tab} onChange={setTab} items={[
                { id: "review", label: t("review.title") }, { id: "questions", label: t("review.tabQuestions") }, { id: "brief", label: t("review.tabBrief") }, { id: "history", label: t("work.history") },
              ]} />
              {tab === "review" && (
                <div className="grid gap-4">
                  <div className="card px-5 py-5 desk:px-8"><Original text={p.originalText} points={p.points} selected={selected} big onPick={setPicked} /></div>
                  <div className="card px-5 py-5 desk:px-8"><WindowStrip points={p.points} selected={selected} onSelect={setPicked} /><div className="mt-4"><Detail points={p.points} field={selected} /></div></div>
                  {p.rejected.length > 0 && <div className="card px-5 py-5 desk:px-8"><RejectedList items={p.rejected} /></div>}
                </div>
              )}
              {tab === "questions" && <div className="card px-5 py-5 desk:px-8"><Questions p={p} me={me} act={act} /></div>}
              {tab === "brief" && <div className="card px-5 py-5 desk:px-8"><Brief title={p.title} points={p.points} note={t(me.role === "client" ? "brief.noteClient" : "brief.note")} onEdit={(pointId, value) => act((x) => engine.editPoint(x, me, pointId, value, locale))} /></div>}
              {tab === "history" && <div className="card px-5 py-2 desk:px-8"><History p={p} /></div>}
            </div>
            <Approval p={p} me={me} error={error} approve={() => act((x) => engine.approve(x, me, p.version))} />
          </div>
        );
      }}
    </MemberPage>
  );
}

type Act = (rule: (x: engine.Project) => engine.Project) => void;

function Questions({ p, me, act }: { p: engine.Project; me: engine.Person; act: Act }) {
  const t = useTranslations("questions");
  const locale = useLocale() as Locale;
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<string[]>([]);
  const by = (s: engine.ProjectQuestion["status"]) => p.questions.filter((q) => q.status === s);
  const [drafts, sent, answered] = [by("draft"), by("sent"), by("answered")];
  const chosen = drafts.filter((q) => !skip.includes(q.id) && (texts[q.id] ?? q.text).trim());
  return (
    <div>
      <h2 className="text-[30px]">{t(me.role === "client" ? "yours" : "title")}</h2>
      {me.role === "client" ? (
        sent.length ? <ol>{sent.map((q) => <li key={q.id} className="mt-4 border-t border-white/25 pt-4"><p className="text-[20px] font-semibold">{q.text}</p><AnswerForm question={q} onAnswer={(a) => act((x) => engine.answer(x, me, q.id, a, locale))} /></li>)}</ol>
          : <p className="mt-3">{t(answered.length ? "none" : "noneYet")}</p>
      ) : (
        <>
          {drafts.length > 0 && (
            <>
              <p className="mt-1 text-[16px] text-quiet">{t("note")}</p>
              <ul className="mt-3 grid gap-3">
                {drafts.map((q) => (
                  <li key={q.id} className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`${t("include")}: ${q.text}`} className="mt-2.5 size-7 flex-none accent-lamp" checked={!skip.includes(q.id)} onChange={() => setSkip(skip.includes(q.id) ? skip.filter((x) => x !== q.id) : [...skip, q.id])} />
                    <div className="flex-1"><textarea className="field" rows={2} maxLength={400} aria-label={t("edited")} value={texts[q.id] ?? q.text} onChange={(e) => setTexts({ ...texts, [q.id]: e.target.value })} />{q.options.length > 0 && <p className="text-[16px] text-quiet">{q.options.join(" / ")}</p>}</div>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-4" disabled={!chosen.length} onClick={() => act((x) => engine.sendQuestions(x, me, chosen.map((q) => ({ id: q.id, text: texts[q.id] ?? q.text }))))}>{t("send", { n: chosen.length })}</button>
            </>
          )}
          {!drafts.length && !sent.length && <p className="mt-3">{t("none")}</p>}
          {sent.length > 0 && <><h3 className="mt-6 text-[23px] text-unclear">{t("sent")}</h3><ul>{sent.map((q) => <li key={q.id} className="border-t border-white/25 py-2.5">{q.text}</li>)}</ul></>}
        </>
      )}
      {answered.length > 0 && (
        <><h3 className="mt-6 text-[23px]">{t("answered")}</h3>
          <ul>{answered.map((q) => <li key={q.id} className="border-t border-white/25 py-2.5"><span className="text-quiet">{q.text}</span><p className="head text-[21px]" lang="und">“{p.replies.find((r) => r.questionId === q.id)?.text}”</p></li>)}</ul></>
      )}
    </div>
  );
}

function History({ p }: { p: engine.Project }) {
  const t = useTranslations("work");
  const field = useTranslations("field");
  const login = useTranslations("login");
  return (
    <ol>
      {[...p.history].reverse().map((h, i) => {
        const name = login(h.actorRole === "client" ? "nameClient" : "nameDeveloper");
        const line = i ? "border-t border-white/25" : "";
        if (!h.before || !h.after || !h.fieldKey) {
          const text = h.action === "sent" ? t("sent", { name, n: h.count ?? 0 }) : t(h.action === "approved" ? "approvedBy" : h.action === "claimed" ? "claimed" : "created", { name });
          return <li key={h.id} className={`py-4 ${line}`}>{text}</li>;
        }
        return (
          <li key={h.id} className={`flex flex-wrap items-center gap-x-6 gap-y-2 py-5 ${line}`}>
            <div className="flex items-center gap-2"><Sign status={h.before.status} width={34} /><svg width="24" height="16" viewBox="0 0 24 16" aria-hidden="true"><path d="M1 8h20m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" /></svg><Sign status={h.after.status} width={34} /></div>
            <div className="min-w-0 flex-1 basis-60">
              <p className="font-semibold text-quiet">{field(h.fieldKey)}</p>
              <p className="head break-words text-[26px]" lang="und"><span className="text-old">{h.before.value ? `“${h.before.value}”` : t("notSaid")}</span>&ensp;{h.after.value ?? t("notSaid")}</p>
              <p className="break-words">{t(h.action === "answered" ? "answered" : "edited", { name })}{h.proof && <>: <span lang="und">“{h.proof}”</span></>}</p>
            </div>
            <StatusWord status={h.after.status} />
          </li>
        );
      })}
    </ol>
  );
}

/** Two shutters, one for each side. The window is open only when both approved this version. */
function Approval({ p, me, error, approve }: { p: engine.Project; me: engine.Person; error: engine.ErrorCode | null; approve: () => void }) {
  const t = useTranslations();
  const client = engine.approvedBy(p, "client"), developer = engine.approvedBy(p, "developer");
  const picture = client && developer ? "both" : client ? "client" : developer ? "developer" : "none";
  const both = client && developer, was = useRef(both);
  useEffect(() => { if (both !== was.current) play(both ? "finish" : "shut"); was.current = both; }, [both]);
  const must = [...MUST_KNOW];
  const open = must.filter((k) => fieldStatus(p.points, k) === "confirmed").length;
  const mine = me.role === "client" ? client : developer;
  const word = (ok: boolean) => <b className={ok ? "text-ok" : "text-unclear"}>{t(ok ? "work.approved" : "work.waiting")}</b>;
  return (
    <aside className="card self-start overflow-hidden desk:sticky desk:top-4">
      <div className="relative h-[260px] desk:h-[min(420px,46svh)]">
        {["none", picture].map((k, i) => <img key={k + i} src={`/scene/approve-${k}-840.webp`} alt="" className={`absolute inset-0 size-full object-cover object-[50%_42%] ${i ? "animate-[rise_.45s_ease_both]" : ""}`} />)}
      </div>
      <div className="p-6">
        <h2 className="text-[30px]">{t("work.both")}</h2>
        <div className="mb-4 mt-2.5 flex flex-wrap justify-between gap-x-4"><span>{t("work.client")} {word(client)}</span><span>{t("work.developer")} {word(developer)}</span></div>
        <ClarityMeter points={p.points} width={25} className="mb-4" />
        <p aria-live="polite" className="mb-4">{client && developer ? t("work.done") : mine ? t("work.youApproved") : engine.isReady(p.points) ? t("work.allOpen") : t("work.left", { open, all: must.length })}</p>
        {!p.developer && <p className="mb-4 text-unclear">{t("work.noDeveloper")}</p>}
        {!mine && <button type="button" className="btn w-full" disabled={!engine.isReady(p.points) || !p.developer} onClick={approve}>{t("work.approve")}</button>}
        <p role="alert" className="font-semibold text-unclear">{error && t(`error.${error}`)}</p>
        <p className="mt-3 text-center text-[16px] text-quiet">{t("work.again")}</p>
      </div>
    </aside>
  );
}
