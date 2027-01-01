"use client";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { play } from "@/components/audio/sound";
import { AnswerForm } from "@/components/AnswerForm";
import { Brief } from "@/components/Brief";
import { Chat } from "@/components/Chat";
import { Detail, WindowStrip } from "@/components/Detail";
import { ClarityMeter } from "@/components/haveli/ClarityMeter";
import { Original } from "@/components/Original";
import { MemberPage, Waiting } from "@/components/Page";
import { Rate } from "@/components/Rate";
import { RejectedList } from "@/components/Rejected";
import { Sign, StatusWord, Tabs } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import * as api from "@/lib/data/projects";
import type { ErrorCode } from "@/lib/errors";
import * as engine from "@/lib/project/engine";
import { MUST_KNOW, WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Locale } from "@/lib/review/types";

type Tab = "review" | "questions" | "brief" | "chat" | "history";

export default function Workspace() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data, error: missing, set, refresh } = api.useRemote<{ project: engine.Project }>(user && `/api/projects/${id}`);
  const p = data?.project;
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("review");
  const [picked, setPicked] = useState<FieldKey | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);

  /** Sends one change. The answer is the whole new project. */
  const act: Act = async (request) => {
    if (busy) return false;
    setBusy(true);
    const { data: next, error: problem } = await request();
    setBusy(false);
    setError(problem ?? null);
    if (next) set(next);
    else void refresh();
    return !!next;
  };

  return (
    <MemberPage fit>
      {(me) => {
        if (!p) return <Waiting error={missing} retry={refresh} />;
        const selected = picked ?? WINDOWS.find((k) => fieldStatus(p.points, k) === "confirmed") ?? "pages";
        return (
          <div className="grid gap-x-[clamp(20px,2.4vw,48px)] gap-y-5 grid-cols-[minmax(0,1fr)] desk:h-full desk:grid-rows-[minmax(0,1fr)] desk:grid-cols-[minmax(0,1fr)_minmax(320px,30%)]">
            <div className="flex min-h-0 min-w-0 flex-col">
              <div className="flex flex-wrap items-center gap-x-5"><h1 className="min-w-0 break-words text-title">{p.title}</h1>
              <p className="my-1.5 flex flex-wrap gap-2 text-small font-semibold"><span className={`chip ${p.status === "approved" ? "text-ok" : p.status === "waiting_for_client" ? "text-unclear" : ""}`}>{t(`dash.${p.status}`)}</span><span className="chip">{t("work.version", { n: p.version })}</span>{p.sample && <span className="chip text-lamp">{t("review.sampleLabel")}</span>}</p></div>
              {p.sample && <p className=" text-small text-quiet">{t("review.sampleNote")}</p>}
              <Tabs label={p.title} className="my-3 low:my-2 flex-none" value={tab} onChange={setTab} items={[
                { id: "review", label: t("review.title") }, { id: "questions", label: t("review.tabQuestions") }, { id: "brief", label: t("review.tabBrief") }, { id: "chat", label: t("chat.title") }, { id: "history", label: t("work.history") },
              ]} />
              {tab === "review" && (
                <div className="-m-1 grid grid-cols-[minmax(0,1fr)] content-start gap-4 p-1 desk:min-h-0 desk:grid-cols-2 desk:gap-3 desk:overflow-y-auto">
                  <div className="card col-span-full p-[clamp(14px,1.5vw,28px)]"><Original text={p.originalText} points={p.points} selected={selected} big onPick={setPicked} /></div>
                  <div className={`card p-[clamp(14px,1.5vw,28px)] ${p.rejected.length ? "" : "col-span-full"}`}><WindowStrip points={p.points} selected={selected} onSelect={setPicked} /><div className="mt-4 low:mt-2.5"><Detail points={p.points} field={selected} /></div></div>
                  {p.rejected.length > 0 && <div className="card p-[clamp(14px,1.5vw,28px)]"><RejectedList items={p.rejected} /></div>}
                </div>
              )}
              {tab === "questions" && <div className="card desk:min-h-0 desk:overflow-y-auto p-[clamp(14px,1.8vw,32px)] low:px-5 low:py-3.5"><Questions p={p} me={me} act={act} busy={busy} /></div>}
              {tab === "brief" && <div className="card desk:min-h-0 desk:overflow-y-auto p-[clamp(14px,1.8vw,32px)] low:px-5 low:py-3.5"><Brief title={p.title} points={p.points} note={t(me.role === "client" ? "brief.noteClient" : "brief.note")} onEdit={(pointId, value) => act(() => api.editPoint(p.id, pointId, value, locale))} /></div>}
              {tab === "chat" && <div className="card p-[clamp(14px,1.8vw,32px)] desk:min-h-0 desk:flex-1 low:px-5 low:py-3.5"><Chat p={p} me={me} /></div>}
              {tab === "history" && <div className="card desk:min-h-0 desk:overflow-y-auto px-[clamp(14px,1.8vw,32px)] py-2"><History p={p} /></div>}
            </div>
            {error && <p role="alert" className="rise fixed inset-x-4 bottom-6 z-40 mx-auto w-fit max-w-xl rounded-xl border border-white/40 bg-dark px-5 py-3 font-semibold text-unclear">{t(`error.${error}`)}</p>}
            <Approval p={p} me={me} busy={busy} approve={() => void act(() => api.approve(p.id, p.version))} />
          </div>
        );
      }}
    </MemberPage>
  );
}

type Act = (request: () => ReturnType<typeof api.approve>) => Promise<boolean>;

function Questions({ p, me, act, busy }: { p: engine.Project; me: engine.Person; act: Act; busy: boolean }) {
  const t = useTranslations("questions");
  const locale = useLocale() as Locale;
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<string[]>([]);
  const by = (s: engine.ProjectQuestion["status"]) => p.questions.filter((q) => q.status === s);
  const [drafts, sent, answered] = [by("draft"), by("sent"), by("answered")];
  const chosen = drafts.filter((q) => !skip.includes(q.id) && (texts[q.id] ?? q.text).trim());
  return (
    <div>
      <h2 className="text-h2">{t(me.role === "client" ? "yours" : "title")}</h2>
      {me.role === "client" ? (
        sent.length ? <ol>{sent.map((q) => <li key={q.id} className="mt-4 border-t border-white/25 pt-4"><p className="text-lead font-semibold">{q.text}</p><AnswerForm question={q} busy={busy} onAnswer={(a) => void act(() => api.reply(p.id, q.id, a, locale))} /></li>)}</ol>
          : <p className="mt-3">{t(answered.length ? "none" : "noneYet")}</p>
      ) : (
        <>
          {drafts.length > 0 && (
            <>
              <p className="mt-1 text-small text-quiet">{t("note")}</p>
              <ul className="mt-3 low:mt-2 grid gap-3 low:gap-2 desk:grid-cols-2 desk:gap-x-6">
                {drafts.map((q) => (
                  <li key={q.id} className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`${t("include")}: ${q.text}`} className="mt-2.5 size-7 low:mt-1.5 low:size-6 flex-none accent-lamp" checked={!skip.includes(q.id)} onChange={() => setSkip(skip.includes(q.id) ? skip.filter((x) => x !== q.id) : [...skip, q.id])} />
                    <div className="flex-1"><textarea className="field min-h-[3.4em] desk:min-h-0" rows={2} maxLength={400} aria-label={t("edited")} value={texts[q.id] ?? q.text} onChange={(e) => setTexts({ ...texts, [q.id]: e.target.value })} />{q.options.length > 0 && <p className="text-small text-quiet">{q.options.join(" / ")}</p>}</div>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-4 low:mt-2.5" disabled={busy || !chosen.length} onClick={() => void act(() => api.sendQuestions(p.id, chosen.map((q) => ({ id: q.id, text: (texts[q.id] ?? q.text).trim() }))))}>{t("send", { n: chosen.length })}</button>
            </>
          )}
          {!drafts.length && !sent.length && <p className="mt-3">{t("none")}</p>}
          {sent.length > 0 && <><h3 className="mt-6 text-lead text-unclear">{t("sent")}</h3><ul>{sent.map((q) => <li key={q.id} className="border-t border-white/25 py-2.5">{q.text}</li>)}</ul></>}
        </>
      )}
      {answered.length > 0 && (
        <><h3 className="mt-6 text-lead">{t("answered")}</h3>
          <ul>{answered.map((q) => <li key={q.id} className="border-t border-white/25 py-2.5"><span className="text-quiet">{q.text}</span><p className="head text-lead" lang="und">“{p.replies.find((r) => r.questionId === q.id)?.text}”</p></li>)}</ul></>
      )}
    </div>
  );
}

function History({ p }: { p: engine.Project }) {
  const t = useTranslations("work");
  const field = useTranslations("field");
  return (
    <ol>
      {[...p.history].reverse().map((h, i) => {
        const name = h.actorName;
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
              <p className="head break-words text-h2" lang="und"><span className="text-old">{h.before.value ? `“${h.before.value}”` : t("notSaid")}</span>&ensp;{h.after.value ?? t("notSaid")}</p>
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
function Approval({ p, me, busy, approve }: { p: engine.Project; me: engine.Person; busy: boolean; approve: () => void }) {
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
    <aside className="card flex flex-col self-start overflow-hidden desk:max-h-full">
      <div className="relative h-[clamp(150px,26svh,300px)] desk:min-h-[60px] desk:shrink-[99]">
        {["none", picture].map((k, i) => <img key={k + i} src={`/scene/approve-${k}-840.webp`} alt="" className={`absolute inset-0 size-full object-cover object-[50%_42%] ${i ? "animate-[rise_.45s_ease_both]" : ""}`} />)}
      </div>
      <div className="p-[clamp(16px,1.4vw,26px)] desk:min-h-0 desk:overflow-y-auto">
        <h2 className="text-h2">{t("work.both")}</h2>
        <div className="mb-4 mt-2.5 flex flex-wrap justify-between gap-x-4"><span>{t("work.client")} {word(client)}</span><span>{t("work.developer")} {word(developer)}</span></div>
        <ClarityMeter points={p.points} width={25} className="mb-4" />
        <p aria-live="polite" className="mb-4">{client && developer ? t("work.done") : mine ? t("work.youApproved") : engine.isReady(p.points) ? t("work.allOpen") : t("work.left", { open, all: must.length })}</p>
        {!p.developer && <p className="mb-4 text-unclear">{t("work.noDeveloper")}</p>}
        {!mine && <button type="button" className="btn w-full" disabled={busy || !engine.isReady(p.points) || !p.developer} onClick={approve}>{t("work.approve")}</button>}
        <p className="mt-2 text-center text-small text-quiet">{t("work.again")}</p>
        {both && <Rate p={p} me={me} />}
      </div>
    </aside>
  );
}
