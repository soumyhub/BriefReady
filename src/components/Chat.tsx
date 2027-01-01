"use client";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ACCEPT, MAX_FILE, type Message } from "@/lib/chat";
import { smaller } from "@/lib/picture";
import * as api from "@/lib/data/projects";
import type { ErrorCode } from "@/lib/errors";
import type { Person, Project } from "@/lib/project/engine";
import type { Locale } from "@/lib/review/types";
import { Waiting } from "./Page";

/** The two members talk here, each in their own language. What someone typed always stays on screen next to its translation. */
export function Chat({ p, me }: { p: Project; me: Person }) {
  const t = useTranslations("chat");
  const errors = useTranslations("error");
  const format = useFormatter();
  const locale = useLocale() as Locale;
  const { data, error: missing, set, refresh } = api.useRemote<{ messages: Message[] }>(p.developer && `/api/projects/${p.id}/messages`);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const count = data?.messages.length;
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [count]);

  async function run(id: string, request: () => ReturnType<typeof api.say>) {
    if (busy) return false;
    setBusy(id);
    const { data: next, error: problem } = await request();
    setBusy(null);
    setError(problem ?? null);
    if (next) set(next);
    return !!next;
  }
  const send = async () => { if ((file || text.trim()) && await run("send", () => file ? api.sayWithFile(p.id, text, file) : api.say(p.id, text))) { setText(""); setFile(null); } };
  async function pick(chosen: File | undefined) {
    if (!chosen) return;
    const ready = await smaller(chosen);
    setError(ready.size > MAX_FILE ? "FILE_TOO_BIG" : null);
    setFile(ready.size > MAX_FILE ? null : ready);
  }

  if (!p.developer) return <p>{t("noDeveloper")}</p>;
  if (!data) return <Waiting error={missing} retry={refresh} />;
  return (
    <div className="flex min-h-0 flex-col desk:h-full">
      <h2 className="text-h2">{t("title")}</h2>
      <p className="text-small text-quiet">{t("note")}</p>
      <ol ref={list} role="log" aria-label={t("title")} tabIndex={0} className="my-3 low:my-2 grid max-h-[52svh] content-start gap-3 overflow-y-auto desk:max-h-none desk:min-h-0 desk:flex-1">
        {!data.messages.length && <li className="text-quiet">{t("empty")}</li>}
        {data.messages.map((m) => {
          const mine = m.authorId === me.id, translated = m.translations[locale];
          const same = translated?.trim() === m.text.trim();
          return (
            <li key={m.id} className={`w-fit max-w-[min(100%,38em)] rounded-2xl border px-4 py-2.5 ${mine ? "ml-auto border-lamp/60 bg-lamp/10" : "border-white/25 bg-dark/40"}`}>
              <p className="text-small text-quiet"><b>{mine ? t("you") : m.name}</b> · <time dateTime={m.createdAt}>{format.dateTime(new Date(m.createdAt), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</time></p>
              {m.file && (m.file.type.startsWith("image/")
                ? <a href={`/api/projects/${p.id}/files/${m.id}`} target="_blank" rel="noopener" className="my-1 block"><img src={`/api/projects/${p.id}/files/${m.id}`} alt={t("picture", { name: m.file.name })} className="max-h-60 min-h-16 max-w-full rounded-lg bg-dark/60" onLoad={() => list.current?.scrollTo({ top: list.current.scrollHeight })} /></a>
                : <audio controls preload="metadata" src={`/api/projects/${p.id}/files/${m.id}`} aria-label={t("sound", { name: m.file.name })} className="my-1 w-[300px] max-w-full" />)}
              {translated && !same && !mine && <p className="whitespace-pre-wrap break-words" lang={locale === "hinglish" ? "hi-Latn" : locale}>{translated}</p>}
              {m.text && <p className={`whitespace-pre-wrap break-words ${translated && !same && !mine ? "mt-1 border-t border-white/20 pt-1 text-small text-quiet" : ""}`} lang="und" translate="no">{translated && !same && !mine && <b>{t("original")}: </b>}{m.text}</p>}
              {!mine && m.text && (translated ? <p className="text-small text-quiet">{t(same ? "same" : "byAi")}</p>
                : <button type="button" className="link text-small" disabled={!!busy} onClick={() => void run(m.id, () => api.translateMessage(p.id, m.id, locale))}>{t(busy === m.id ? "translating" : "translate")}</button>)}
            </li>
          );
        })}
      </ol>
      {error && <p role="alert" className="mb-2 font-semibold text-unclear">{errors(error)}</p>}
      {file && <p className="mb-2 flex flex-wrap items-center gap-x-4 text-small"><span className="min-w-0 break-all"><b>{file.name}</b> ({Math.max(1, Math.round(file.size / 1024))} KB)</span><button type="button" className="link" onClick={() => setFile(null)}>{t("remove")}</button></p>}
      <form className="flex items-end gap-2 sm:gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input ref={picker} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label={t("attach")} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="btn btn-line !px-3" aria-label={t("attach")} title={t("attach")} disabled={!!busy} onClick={() => picker.current?.click()}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.500l-8.300 8.300a5.200 5.200 0 0 1-7.400-7.400l8.700-8.700a3.500 3.500 0 0 1 5 5l-8.700 8.700a1.800 1.800 0 0 1-2.500-2.500l7.900-7.900" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <textarea className="field min-w-0 max-h-40 flex-1" rows={1} maxLength={1000} aria-label={t("write")} placeholder={t("write")} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        <button className="btn" disabled={!!busy || (!file && !text.trim())}>{t(busy === "send" ? "sending" : "send")}</button>
      </form>
    </div>
  );
}
