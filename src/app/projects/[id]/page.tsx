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
import { HaveliScene, WindowLabel } from "@/components/haveli/HaveliScene";
import { WindowHero } from "@/components/haveli/WindowHero";
import { Original } from "@/components/Original";
import { MemberPage, Waiting } from "@/components/Page";
import { Rate } from "@/components/Rate";
import { RejectedList } from "@/components/Rejected";
import { Thread } from "@/components/Thread";
import { Sign, StatusWord, Tabs } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import * as api from "@/lib/data/projects";
import type { ErrorCode } from "@/lib/errors";
import * as engine from "@/lib/project/engine";
import { MUST_KNOW, WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { FieldKey, Locale } from "@/lib/review/types";

type Tab = "review" | "questions" | "brief" | "chat" | "history";
/** The windows open one by one only the first time a project is shown. */
const shown = new Set<string>();
const isWindow = (k: FieldKey) => (WINDOWS as readonly FieldKey[]).includes(k);

export default function Workspace() {
  const t = useTranslations();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data, error: missing, set, refresh } = api.useRemote<{ project: engine.Project }>(user && `/api/projects/${id}`);
  const p = data?.project;
  const [busy, setBusy] = useState(false);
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
    <MemberPage scene>
      {(me) => (
        <>
          {p ? <Room key={p.id} p={p} me={me} act={act} busy={busy} /> : <div className="wrap pt-3"><Waiting error={missing} retry={refresh} /></div>}
          {error && <p role="alert" className="rise fixed inset-x-4 bottom-6 z-40 mx-auto w-fit max-w-xl rounded-xl border border-white/40 bg-dark px-5 py-3 font-semibold text-unclear">{t(`error.${error}`)}</p>}
        </>
      )}
    </MemberPage>
  );
}

/** One project. On computers the palace stands beside the work, and each window is one detail of this brief. */
function Room({ p, me, act, busy }: { p: engine.Project; me: engine.Person; act: Act; busy: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const [tab, setTab] = useState<Tab>("review");
  const [picked, setPicked] = useState<FieldKey | null>(null);
  const [askId, setAskId] = useState<string | null>(null);
  const [intro] = useState(() => !shown.has(p.id));
  useEffect(() => { shown.add(p.id); }, [p.id]);

  const status = (k: FieldKey) => fieldStatus(p.points, k);
  const chosen = picked ?? WINDOWS.find((k) => status(k) === "confirmed") ?? "pages";
  // While questions are open, the palace shows the window that the current question belongs to
  const waiting = p.questions.filter((q) => q.status === "sent" || (q.status === "draft" && !engine.isRemoved(q) && me.role === "developer"));
  // After an answer, the next question in the list is the current one
  const place = p.questions.findIndex((q) => q.id === askId);
  const asked = waiting.find((q) => q.id === askId) ?? (place >= 0 ? waiting.find((q) => p.questions.indexOf(q) > place) : waiting.find((q) => q.fieldKey === picked)) ?? waiting[0];
  const selected = tab === "questions" && asked ? asked.fieldKey : chosen;
  const allOpen = WINDOWS.every((k) => status(k) === "confirmed");
  const complete = allOpen && !!engine.approvedBy(p, "client") && !!engine.approvedBy(p, "developer");
  const warn = p.rejected.map((r) => r.fieldKey).filter((k) => isWindow(k) && status(k) !== "confirmed");

  function pick(k: FieldKey) {
    setPicked(k);
    const question = tab === "questions" && waiting.find((q) => q.fieldKey === k);
    if (question) { setAskId(question.id); document.getElementById(`ask-${question.id}`)?.scrollIntoView({ block: "nearest" }); }
    else setTab("review");
  }

  const box = "card desk:min-h-0 desk:overflow-y-auto p-[clamp(14px,1.6vw,28px)] low:px-5 low:py-3.5";
  return (
    <>
      <HaveliScene view="palace" intro={intro} complete={complete} selected={selected} status={status} onSelect={pick} warn={warn} label={(k, s) => <WindowLabel field={k} status={s} />} />
      <Thread watch={`${tab}-${selected}-${asked?.id}-${p.version}-${p.points.length}-${waiting.length}`} />
      <div className="wrap relative z-10 pb-6 pt-3 desk:flex desk:h-[calc(100svh-var(--header))] desk:min-h-[500px] desk:w-[calc(var(--side)+min(660px,39vw))] desk:flex-col desk:pr-0 desk:pb-4 desk:pt-0">
        <div className="flex flex-wrap items-center gap-x-5"><h1 className="min-w-0 break-words text-title desk:line-clamp-2 desk:text-quote">{p.title}</h1>
          <p className="my-1.5 flex flex-wrap gap-2 text-small font-semibold"><span className={`chip ${p.status === "approved" ? "text-ok" : p.status === "waiting_for_client" ? "text-unclear" : ""}`}>{t(`dash.${p.status}`)}</span><span className="chip">{t("work.version", { n: p.version })}</span>{p.sample && <span className="chip text-lamp">{t("review.sampleLabel")}</span>}</p></div>
        {p.sample && <p className="text-small text-quiet">{t("review.sampleNote")}</p>}
        <Tabs label={p.title} className="my-3 low:my-2 flex-none" value={tab} onChange={setTab} items={[
          { id: "review", label: t("review.title") }, { id: "questions", label: t("review.tabQuestions") }, { id: "brief", label: t("review.tabBrief") }, { id: "chat", label: t("chat.title") }, { id: "history", label: t("work.history") },
        ]} />
        {tab === "review" && (
          <div data-thread-box className="-m-1 grid grid-cols-[minmax(0,1fr)] content-start gap-4 p-1 desk:min-h-0 desk:gap-3 desk:overflow-y-auto low:gap-2.5">
            <WindowHero status={status(chosen)} className="h-[clamp(200px,32svh,380px)] rounded-[18px] desk:hidden" />
            <div className="card p-[clamp(14px,1.6vw,28px)] low:px-5 low:py-3"><Original text={p.originalText} points={p.points} selected={chosen} big onPick={setPicked} /></div>
            <div className="card p-[clamp(14px,1.6vw,28px)] low:px-5 low:py-3"><div className="mb-4 desk:hidden"><WindowStrip points={p.points} selected={chosen} onSelect={setPicked} /></div><Detail points={p.points} field={chosen} /></div>
            {p.rejected.length > 0 && <div className="card p-[clamp(14px,1.6vw,28px)] low:px-5 low:py-3"><RejectedList items={p.rejected} thread={false} /></div>}
          </div>
        )}
        {tab === "questions" && <div data-thread-box className={box}><Questions p={p} me={me} act={act} busy={busy} current={asked?.id} onCurrent={setAskId} onChat={() => setTab("chat")} /></div>}
        {tab === "brief" && <div className={box}><Brief title={p.title} points={p.points} names={Object.fromEntries(p.points.flatMap((x) => { const q = engine.ownQuestion(p, x.id); return q ? [[x.id, q.text]] : []; }))} note={t(me.role === "client" ? "brief.noteClient" : "brief.note")} onEdit={(pointId, value) => act(() => api.editPoint(p.id, pointId, value, locale))} /></div>}
        {tab === "chat" && <div className="card p-[clamp(14px,1.6vw,28px)] desk:min-h-0 desk:flex-1 low:px-5 low:py-3.5"><Chat p={p} me={me} /></div>}
        {tab === "history" && <div className="card desk:min-h-0 desk:overflow-y-auto px-[clamp(14px,1.6vw,28px)] py-2"><History p={p} /></div>}
        <Approval p={p} me={me} busy={busy} silent={allOpen} approve={() => void act(() => api.approve(p.id, p.version))} />
      </div>
    </>
  );
}

type Act = (request: () => ReturnType<typeof api.approve>) => Promise<boolean>;

function Questions({ p, me, act, busy, current, onCurrent, onChat }: { p: engine.Project; me: engine.Person; act: Act; busy: boolean; /** The question whose window is shown on the palace. */ current?: string; onCurrent: (id: string) => void; onChat: () => void }) {
  const t = useTranslations("questions"), field = useTranslations("field");
  const mark = (id: string) => ({ id: `ask-${id}`, onFocus: () => onCurrent(id), onClick: () => onCurrent(id) });
  const from = (id: string) => ({ "data-thread-from": current === id || undefined });
  const opens = (k: FieldKey) => isWindow(k) && <p className="text-small text-quiet">{t("opens", { name: field(k) })}</p>;
  const locale = useLocale() as Locale;
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<string[]>([]);
  const by = (s: engine.ProjectQuestion["status"]) => p.questions.filter((q) => q.status === s);
  const [all, sent, answered] = [by("draft"), by("sent"), by("answered")];
  const drafts = all.filter((q) => !engine.isRemoved(q)), removed = all.filter(engine.isRemoved);
  const remove = (q: engine.ProjectQuestion, off = true) => act(() => api.removeQuestion(p.id, q.id, off));
  const bin = (q: engine.ProjectQuestion) => <button type="button" className="grid size-11 flex-none place-items-center rounded-lg text-quiet hover:bg-white/10 hover:text-glass low:size-9" disabled={busy} aria-label={`${t("remove")}: ${q.text}`} title={t("remove")} onClick={(e) => { e.stopPropagation(); void remove(q); }}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5.500M13.500 11v5.500" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" /></svg></button>;
  const chosen = drafts.filter((q) => !skip.includes(q.id) && (texts[q.id] ?? q.text).trim());
  return (
    <div>
      <h2 className="text-h2">{t(me.role === "client" ? "yours" : "title")}</h2>
      {me.role === "client" ? (
        sent.length ? <ol>{sent.map((q) => <li key={q.id} {...mark(q.id)} className="mt-4 border-t border-white/25 pt-4"><p {...from(q.id)} className="text-lead font-semibold">{q.text}</p>{opens(q.fieldKey)}<AnswerForm question={q} busy={busy} onAnswer={(a) => void act(() => api.reply(p.id, q.id, a, locale))} /></li>)}</ol>
          : <p className="mt-3">{t(answered.length ? "none" : "noneYet")}</p>
      ) : (
        <>
          {drafts.length > 0 && (
            <>
              <p className="mt-1 text-small text-quiet">{t("note")}</p>
              <ul className="mt-3 low:mt-2 grid gap-3 low:gap-2">
                {drafts.map((q) => (
                  <li key={q.id} {...mark(q.id)} className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`${t("include")}: ${q.text}`} className="mt-2.5 size-7 low:mt-1.5 low:size-6 flex-none accent-lamp" checked={!skip.includes(q.id)} onChange={() => setSkip(skip.includes(q.id) ? skip.filter((x) => x !== q.id) : [...skip, q.id])} />
                    <div {...from(q.id)} className="flex-1"><textarea className="field min-h-[3.4em] desk:min-h-0" rows={1} maxLength={400} aria-label={t("edited")} value={texts[q.id] ?? q.text} onChange={(e) => setTexts({ ...texts, [q.id]: e.target.value })} />{q.options.length > 0 && <p className="text-small text-quiet">{q.options.join(" / ")}</p>}{opens(q.fieldKey)}</div>{bin(q)}
                  </li>
                ))}
              </ul>
              <button type="button" className="btn mt-4 low:mt-2.5" disabled={busy || !chosen.length} onClick={() => void act(() => api.sendQuestions(p.id, chosen.map((q) => ({ id: q.id, text: (texts[q.id] ?? q.text).trim() }))))}>{t("send", { n: chosen.length })}</button>
            </>
          )}
          <OwnQuestion add={(text, options) => act(() => api.addQuestion(p.id, text, options))} busy={busy} full={p.questions.filter((q) => engine.isOwn(q) && q.kind !== "confirm").length >= engine.MAX_OWN} />
          {removed.length > 0 && <details className="mt-3"><summary className="link cursor-pointer">{t("removed", { n: removed.length })}</summary><ul>{removed.map((q) => <li key={q.id} className="flex flex-wrap items-center justify-between gap-x-4 border-t border-white/25 py-1.5"><span className="min-w-0 flex-1 text-quiet">{q.text}</span><button type="button" className="link" disabled={busy} aria-label={`${t("restore")}: ${q.text}`} onClick={() => void remove(q, false)}>{t("restore")}</button></li>)}</ul></details>}
          {!drafts.length && !sent.length && <p className="mt-3">{t("none")}</p>}
          {sent.length > 0 && <><h3 className="mt-6 text-lead text-unclear">{t("sent")}</h3><ul>{sent.map((q) => <li key={q.id} {...mark(q.id)} className="flex items-start gap-3 border-t border-white/25 py-2.5"><div {...from(q.id)} className="min-w-0 flex-1"><span className="block">{q.text}</span>{q.options.length > 0 && <p className="text-small text-quiet">{q.options.join(" / ")}</p>}{opens(q.fieldKey)}</div>{bin(q)}</li>)}</ul></>}
        </>
      )}
      {me.role === "client" && p.developer && <p className="mt-4 border-t border-white/25 pt-2 text-small text-quiet">{t("askDeveloper")} <button type="button" className="link ml-1" onClick={onChat}>{t("openChat")}</button></p>}
      {answered.length > 0 && (
        <><h3 className="mt-6 text-lead">{t("answered")}</h3>
          <ul>{answered.map((q) => <li key={q.id} className="border-t border-white/25 py-2.5"><span className="text-quiet">{q.text}</span><p className="head text-lead" lang="und">“{p.replies.find((r) => r.questionId === q.id)?.text}”</p></li>)}</ul></>
      )}
    </div>
  );
}

/** The developer writes a question that our list does not have. */
function OwnQuestion({ add, busy, full }: { add: (text: string, options: string[]) => Promise<boolean>; busy: boolean; full: boolean }) {
  const t = useTranslations("questions");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [way, setWay] = useState<"own" | "yesNo" | "choices">("own");
  const [choices, setChoices] = useState("");
  const list = way === "yesNo" ? [t("yes"), t("no")] : way === "choices" ? [...new Map(choices.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()].slice(0, 6) : [];
  if (full) return <p className="mt-3 text-small text-quiet">{t("full", { n: engine.MAX_OWN })}</p>;
  if (!open) return <button type="button" className="btn btn-line mt-3 low:mt-2" onClick={() => setOpen(true)}>+ {t("add")}</button>;
  return (
    <form className="pane rise mt-4 grid gap-3 p-4 low:mt-2.5 low:gap-2 low:p-3" onSubmit={async (e) => {
      e.preventDefault();
      if (await add(text.trim(), list)) { setText(""); setChoices(""); setWay("own"); setOpen(false); }
    }}>
      <label className="grid gap-1 font-semibold">{t("own")}<textarea autoFocus className="field font-normal" rows={1} maxLength={400} placeholder={t("ownHint")} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1"><legend className="text-small text-quiet">{t("way")}</legend>
        {(["own", "yesNo", "choices"] as const).map((w) => <label key={w} className="flex min-h-9 cursor-pointer items-center gap-2"><input type="radio" name="way" className="size-5 accent-lamp" checked={way === w} onChange={() => setWay(w)} />{t(`way_${w}`)}</label>)}
      </fieldset>
      {way === "choices" && <label className="grid gap-1 text-small text-quiet">{t("choices")}<input className="field text-body text-glass" maxLength={400} placeholder={t("choicesHint")} value={choices} onChange={(e) => setChoices(e.target.value)} /></label>}
      <div className="flex flex-wrap items-center gap-x-5"><button className="btn" disabled={busy || !text.trim() || (way === "choices" && (list.length < 2 || list.some((x) => x.length > 80)))}>{t("addThis")}</button><button type="button" className="link" onClick={() => setOpen(false)}>{t("cancel")}</button></div>
    </form>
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
function Approval({ p, me, busy, silent, approve }: { p: engine.Project; me: engine.Person; busy: boolean; /** The palace already plays the sound for a finished brief. */ silent: boolean; approve: () => void }) {
  const t = useTranslations();
  const client = engine.approvedBy(p, "client"), developer = engine.approvedBy(p, "developer");
  const picture = client && developer ? "both" : client ? "client" : developer ? "developer" : "none";
  const both = client && developer, was = useRef(both);
  useEffect(() => { if (both !== was.current && !(both && silent)) play(both ? "finish" : "shut"); was.current = both; }, [both, silent]);
  const must = [...MUST_KNOW];
  const open = must.filter((k) => fieldStatus(p.points, k) === "confirmed").length;
  const mine = me.role === "client" ? client : developer;
  const word = (ok: boolean) => <b className={ok ? "text-ok" : "text-unclear"}>{t(ok ? "work.approved" : "work.waiting")}</b>;
  return (
    <aside className="card mt-4 flex flex-col overflow-hidden desk:mt-3 desk:flex-none desk:flex-row low:mt-2.5">
      <div className="relative h-[clamp(150px,26svh,300px)] desk:h-auto desk:w-[clamp(84px,8vw,132px)] desk:flex-none">
        {["none", picture].map((k, i) => <img key={k + i} src={`/scene/approve-${k}-840.webp`} alt="" className={`absolute inset-0 size-full object-cover object-[50%_42%] ${i ? "animate-[rise_.45s_ease_both]" : ""}`} />)}
      </div>
      <div className="min-w-0 flex-1 p-[clamp(16px,1.4vw,26px)] desk:px-4 desk:py-3 low:py-2">
        <h2 className="text-h2 low:sr-only">{t("work.both")}</h2>
        <div className="mb-4 mt-2.5 flex flex-wrap justify-between gap-x-4 desk:my-1 desk:text-small"><span>{t("work.client")} {word(client)}</span><span>{t("work.developer")} {word(developer)}</span></div>
        <ClarityMeter points={p.points} width={25} className="mb-4 desk:hidden" />
        <div className="desk:flex desk:items-center desk:justify-between desk:gap-3">
          <p aria-live="polite" className="mb-4 desk:mb-0 desk:min-w-0 desk:text-small">{client && developer ? t("work.done") : mine ? t("work.youApproved") : engine.isReady(p.points) ? t("work.allOpen") : t("work.left", { open, all: must.length })}{!p.developer && <span className="mt-2 block text-unclear desk:mt-0">{t("work.noDeveloper")}</span>}</p>
          {!mine && <button type="button" className="btn w-full desk:w-auto desk:flex-none desk:px-4" disabled={busy || !engine.isReady(p.points) || !p.developer} onClick={approve}>{t("work.approve")}</button>}
        </div>
        <p className="mt-2 text-center text-small text-quiet desk:mt-1 desk:text-left">{t("work.again")}</p>
        {both && <Rate p={p} me={me} />}
      </div>
    </aside>
  );
}
