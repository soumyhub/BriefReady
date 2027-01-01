"use client";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Question } from "@/lib/review/types";

/** One question, answered in the client's own words. */
export function AnswerForm({ question, busy = false, onAnswer }: { question: Question; busy?: boolean; onAnswer: (text: string) => void }) {
  const t = useTranslations("questions");
  const id = useId();
  const [choice, setChoice] = useState("");
  const [own, setOwn] = useState("");
  const free = !question.options.length || choice === "own";
  const answer = free ? own : choice;
  return (
    <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); if (answer.trim()) onAnswer(answer.trim()); }}>
      {question.options.length > 0 && (
        <fieldset className="grid gap-2.5">
          <legend className="sr-only">{question.text}</legend>
          {[...question.options, "own"].map((o) => {
            const [name, ...rest] = o.split(": ");
            return (
              <label key={o} className="pick">
                <input type="radio" name={id} value={o} checked={choice === o} onChange={() => setChoice(o)} />
                <span><span className="head block text-lead">{o === "own" ? t("other") : name}</span>{rest.length > 0 && <span className="block text-small text-quiet">{rest.join(": ")}</span>}</span>
              </label>
            );
          })}
        </fieldset>
      )}
      {free && <textarea className="field" rows={2} maxLength={1000} aria-label={t("write")} placeholder={t("write")} value={own} onChange={(e) => setOwn(e.target.value)} />}
      <button className="btn justify-self-start" disabled={busy || !answer.trim()}>{t("save")}</button>
    </form>
  );
}
