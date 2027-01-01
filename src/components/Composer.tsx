"use client";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import type { ErrorCode } from "@/lib/errors";
import { MAX_LENGTH } from "@/lib/review";
import { WINDOWS } from "@/lib/review/fields";
import { SAMPLES, SAMPLE_IDS } from "@/lib/samples";
import { Sign } from "./ui";

type Props = { submit: string; initial?: string; /** Checks the message and moves on, or says what went wrong. */
  check: (text: string) => Promise<ErrorCode | null>; children?: ReactNode };

/** The paste box. Typed text is never lost, whatever happens to the check. */
export function Composer({ submit, initial = "", check, children }: Props) {
  const t = useTranslations();
  const id = useId();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState<"reading" | "checking" | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [samples, setSamples] = useState(false);

  async function run(message: string) {
    if (!message.trim()) return setError("EMPTY_TEXT");
    if (message.length > MAX_LENGTH) return setError("TOO_LONG");
    setError(null);
    setBusy("reading");
    const problem = await check(message);
    setBusy(problem ? null : "checking");
    setError(problem);
  }

  return (
    <form onChange={() => setError(null)} className={`card has-[textarea:focus-visible]:outline-3 has-[textarea:focus-visible]:outline-lamp p-[clamp(16px,1.7vw,32px)] ${children ? "desk:grid desk:grid-cols-[5fr_6fr] desk:gap-x-8" : ""}`} onSubmit={(e) => { e.preventDefault(); void run(text); }}>
      <div className={children ? "flex flex-col" : ""}>
      <label htmlFor={id} className="sr-only">{t("compose.label")}</label>
      <textarea id={id} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} placeholder={t("compose.hint")} rows={3} aria-describedby={`${id}-note`} aria-invalid={!!error}
        className={`block w-full resize-none ${children ? "desk:flex-1" : ""} bg-transparent text-lead leading-[1.6] placeholder:text-quiet placeholder:opacity-100 outline-none`} />
      {text && <p className={`text-right text-small ${text.length > MAX_LENGTH ? "text-unclear" : "text-quiet"}`}>{text.length.toLocaleString("en-IN")} / 4,000</p>}
      </div>
      <div>
      {children}
      <p id={`${id}-note`} className="mt-2 border-t border-white/20 pt-2 text-small leading-normal text-quiet">{t("compose.privacy")}</p>
      <div aria-live="polite">
        {error && <p className="mt-3 font-semibold text-unclear">{t(`error.${error}`)}</p>}
        {busy && <div className="mt-3 flex items-center gap-3 font-semibold"><span className="loader flex gap-1" aria-hidden="true">{WINDOWS.map((k, i) => <span key={k} style={{ animationDelay: `${i * 0.17}s` }}><Sign status="confirmed" width={14} /></span>)}</span>{t(`compose.${busy}`)}…</div>}
      </div>
      {samples || error === "AI_UNAVAILABLE" || error === "NO_DETAILS" ? (
        <div className="rise mt-3 flex flex-wrap gap-2" role="group" aria-label={t("compose.sample")}>
          {SAMPLE_IDS.map((s) => (
            <button key={s} type="button" disabled={!!busy} className="btn btn-line !min-h-11 !border !px-4 !text-small" onClick={() => { setText(SAMPLES[s].text); void run(SAMPLES[s].text); }}>{t(`compose.${s}`)}</button>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-x-4 gap-y-1 max-sm:flex-col-reverse max-sm:items-stretch">
        <button type="button" className="link max-sm:self-center" aria-expanded={samples} onClick={() => setSamples(!samples)}>{t("compose.sample")}</button>
        <button className="btn" disabled={!!busy}>{error === "AI_UNAVAILABLE" ? t("compose.again") : submit}</button>
      </div>
      </div>
    </form>
  );
}
