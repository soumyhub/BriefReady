"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Ratings } from "@/lib/chat";
import * as api from "@/lib/data/projects";
import type { ErrorCode } from "@/lib/errors";
import type { Person, Project } from "@/lib/project/engine";
import { Dialog } from "./Dialog";

/** After both approved and the work is finished, each side rates the other once. */
export function Rate({ p, me }: { p: Project; me: Person }) {
  const t = useTranslations("rate"), errors = useTranslations("error");
  const { data, set } = api.useRemote<Ratings>(`/api/projects/${p.id}/ratings`);
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const name = (me.role === "client" ? p.developer : p.client)?.name ?? "";
  if (!data) return null;
  return (
    <div className="mt-3 border-t border-white/25 pt-3">
      {data.mine ? <p className="text-small">{t("gave", { name })} <Stars n={data.mine.stars} /></p>
        : <button type="button" className="btn w-full" onClick={() => setOpen(true)}>{t("open", { name })}</button>}
      {data.theirs ? <div className="text-small"><p>{t("got", { name })} <Stars n={data.theirs.stars} /></p>{data.theirs.note && <p className="break-words text-quiet" lang="und">“{data.theirs.note}”</p>}</div>
        : <p className="text-small text-quiet">{t(data.waiting ? "hidden" : data.mine ? "wait" : "only", { name })}</p>}
      {open && !data.mine && (
        <Dialog title={t("open", { name })} onClose={() => setOpen(false)}>
          <form className="mt-3 grid gap-4" onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !stars) return;
            setBusy(true);
            const { data: next, error: problem } = await api.rate(p.id, stars, note);
            setBusy(false);
            setError(problem ?? null);
            if (next) { set(next); setOpen(false); }
          }}>
            <p>{t("intro")}</p>
            <fieldset className="flex gap-1"><legend className="mb-1 font-semibold">{t("stars")}</legend>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="grid size-12 cursor-pointer place-items-center rounded-lg has-focus-visible:outline-3 has-focus-visible:outline-lamp">
                  <input type="radio" name="stars" className="sr-only" value={n} checked={stars === n} onChange={() => setStars(n)} aria-label={t("n", { n })} /><Star on={n <= stars} size={34} />
                </label>
              ))}
            </fieldset>
            <label className="grid gap-1.5 font-semibold">{t("note")}<textarea className="field font-normal" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            {error && <p role="alert" className="font-semibold text-unclear">{errors(error)}</p>}
            <div className="flex flex-wrap items-center gap-6"><button className="btn" disabled={busy || !stars}>{t("send")}</button><button type="button" className="link" onClick={() => setOpen(false)}>{t("later")}</button></div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

const Star = ({ on, size = 17 }: { on: boolean; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="inline-block align-[-.15em]"><path d="M12 2.500l2.900 6.200 6.700.800-5 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700-5-4.600 6.700-.800z" fill={on ? "#FFD257" : "none"} stroke="#FFD257" strokeWidth="1.600" strokeLinejoin="round" /></svg>;

function Stars({ n }: { n: number }) {
  const t = useTranslations("rate");
  return <span role="img" aria-label={t("n", { n })} className="whitespace-nowrap">{[1, 2, 3, 4, 5].map((i) => <Star key={i} on={i <= n} />)}</span>;
}
