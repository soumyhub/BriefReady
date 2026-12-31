"use client";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { analyze, type AnalyzeError } from "@/lib/data/review";
import { MAX_LENGTH } from "@/lib/review";
import type { Locale, ReviewResult } from "@/lib/review/types";
import { WINDOWS } from "@/lib/review/fields";
import { SAMPLES, SAMPLE_IDS } from "@/lib/samples";
import { Sign } from "./ui";

type Props = { submit: string; initial?: string; onResult: (text: string, result: ReviewResult) => void; children?: ReactNode };

/** The paste box. Typed text is never lost, whatever happens to the check. */
export function Composer({ submit, initial = "", onResult, children }: Props) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const id = useId();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState<"reading" | "checking" | null>(null);
  const [error, setError] = useState<AnalyzeError | null>(null);
  const [samples, setSamples] = useState(false);

  async function run(message: string) {
    if (!message.trim()) return setError("EMPTY_TEXT");
    if (message.length > MAX_LENGTH) return setError("TOO_LONG");
    setError(null);
    setBusy("reading");
    const result = await analyze(message, locale);
    if (typeof result === "string") { setBusy(null); return setError(result); }
    setBusy("checking");
    onResult(message, result);
  }

  return (
    <form className="card p-[18px] desk:px-[26px] desk:py-[22px]" onSubmit={(e) => { e.preventDefault(); void run(text); }}>
      <label htmlFor={id} className="sr-only">{t("compose.label")}</label>
      <textarea id={id} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} placeholder={t("compose.hint")} rows={3} aria-describedby={`${id}-note`} aria-invalid={!!error}
        className="block w-full resize-none bg-transparent text-[20px] leading-normal placeholder:text-quiet placeholder:opacity-100 focus-visible:outline-offset-8" />
      {text && <p className={`text-right text-[16px] ${text.length > MAX_LENGTH ? "text-unclear" : "text-quiet"}`}>{text.length.toLocaleString("en-IN")} / 4,000</p>}
      {children}
      <p id={`${id}-note`} className="mt-1 text-[16px] leading-snug text-quiet">{t("compose.privacy")}</p>
      <div aria-live="polite">
        {error && <p className="mt-3 font-semibold text-unclear">{t(`error.${error}`)}</p>}
        {busy && <div className="mt-3 flex items-center gap-3 font-semibold"><span className="loader flex gap-1" aria-hidden="true">{WINDOWS.map((k, i) => <span key={k} style={{ animationDelay: `${i * 0.17}s` }}><Sign status="confirmed" width={14} /></span>)}</span>{t(`compose.${busy}`)}…</div>}
      </div>
      {samples || error === "AI_UNAVAILABLE" || error === "NO_DETAILS" ? (
        <div className="rise mt-3 flex flex-wrap gap-2" role="group" aria-label={t("compose.sample")}>
          {SAMPLE_IDS.map((s) => (
            <button key={s} type="button" disabled={!!busy} className="btn btn-line !min-h-11 !border !px-4 !text-[17px]" onClick={() => { setText(SAMPLES[s].text); void run(SAMPLES[s].text); }}>{t(`compose.${s}`)}</button>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <button type="button" className="link" aria-expanded={samples} onClick={() => setSamples(!samples)}>{t("compose.sample")}</button>
        <button className="btn" disabled={!!busy}>{error === "AI_UNAVAILABLE" ? t("compose.again") : submit}</button>
      </div>
    </form>
  );
}
