"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { play } from "@/components/audio/sound";
import { Dialog } from "@/components/Dialog";
import { ClarityMeter } from "@/components/haveli/ClarityMeter";
import { MemberPage, Waiting } from "@/components/Page";
import { Sign, Signs, StatusWord, TONE } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { claimPost, useRemote } from "@/lib/data/projects";
import type { ErrorCode } from "@/lib/errors";
import type { OpenPost } from "@/lib/project/views";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { FieldKey } from "@/lib/review/types";

/** A simple shelf label from the client's own words. It is never treated as a requirement. */
const category = (text: string) =>
  /restaurant|cafe|café|bakery|cake|food|menu|रेस्टोरेंट|बेकरी|केक/i.test(text) ? "food" : /\b(shop|store|sell|jewell?ery|dukaan|dukan)\b|दुकान/i.test(text) ? "shop" : /\bapp\b|ऐप/i.test(text) ? "app" : "site";
/** What the client said about one detail. The server has hidden contact details already. */
const said = (p: OpenPost, k: FieldKey) => p.points.filter((x) => x.fieldKey === k && x.value).map((x) => x.value).join(", ");

export default function OpenPosts() {
  const t = useTranslations();
  const router = useRouter();
  const { user } = useAuth();
  const { data, error: missing, refresh } = useRemote<{ posts: OpenPost[] }>(user && "/api/open-posts");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [asked, setAsked] = useState<{ id: string; step: "view" | "claim" } | null>(null);
  const shown = data?.posts.find((p) => p.id === asked?.id);

  async function take(p: OpenPost) {
    setBusy(true);
    const { error: e } = await claimPost(p.id);
    setBusy(false);
    setError(e ?? null);
    setAsked(null);
    if (e) return refresh();
    play("claim");
    router.push(`/projects/${p.id}`);
  }

  return (
    <MemberPage title={t("nav.open")}>
      {(me) => {
        const posts = data?.posts;
        return (
          <>
            <p>{t("posts.intro")} <span className="text-quiet">{t("posts.contact")}</span></p>
            {me.role === "client" && <p className="mt-2 text-unclear">{t("posts.onlyDeveloper")}</p>}
            <p role="alert" className="font-semibold text-unclear">{error && t(`error.${error}`)}</p>
            {!posts && <div className="mt-6"><Waiting error={missing} retry={refresh} /></div>}
            {posts && !posts.length && <div className="card mt-6 flex max-w-lg items-center gap-5 p-7"><Sign status="missing" width={44} /><p>{t("posts.empty")}</p></div>}
            <ul className="mt-4 low:mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-5">
              {posts?.map((p) => {
                const count = (s: "confirmed" | "unclear" | "missing") => WINDOWS.filter((k) => fieldStatus(p.points, k) === s).length;
                const open = p.open;
                return (
                  <li key={p.id} className="card lift flex flex-col p-[clamp(16px,1.5vw,28px)] low:p-4">
                    <div className="arch jaali flex justify-center pb-3 pt-[2.5em] low:pb-1.5 low:pt-[1.7em]"><Signs points={p.points} width={29} /></div>
                    <p className="mt-4 low:mt-2 flex justify-between gap-4 text-body font-semibold"><span className="text-lamp">{t(`posts.${category(p.publicText)}`)}</span><span className={open ? "text-ok" : "text-quiet"}>{t(open ? "posts.openStatus" : "posts.taken")}</span></p>
                    <h2 className="text-h2">{p.title}</h2>
                    <p className="mt-1 line-clamp-3 low:line-clamp-2 text-quiet" lang="und">“{p.publicText}”</p>
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 border-t border-white/25 pt-3 low:mt-2 low:pt-2">
                      {(["budget", "deadline"] as const).map((k) => <div key={k} className="min-w-0"><dt className="text-small text-quiet">{t(`field.${k}`)}</dt><dd className={`break-words font-semibold ${said(p, k) && fieldStatus(p.points, k) !== "confirmed" ? TONE.unclear : ""}`} lang="und">{said(p, k) || <span className="text-old">{t("status.toConfirm")}</span>}</dd></div>)}
                    </dl>
                    <p className="mb-4 mt-3 flex flex-wrap gap-2 low:mb-2.5 low:mt-2 low:gap-1.5 text-small font-semibold">{(["confirmed", "unclear", "missing"] as const).map((s) => <span key={s} className={`chip ${TONE[s]}`}>{t(`posts.${s}`, { n: count(s) })}</span>)}{p.sample && <span className="chip font-normal text-quiet">{t("dash.sample")}</span>}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 low:flex-nowrap low:gap-x-4">
                      {open && me.role === "developer" && <button type="button" className="btn flex-1 whitespace-nowrap low:px-2" onClick={() => setAsked({ id: p.id, step: "claim" })}>{t("posts.claim")}</button>}
                      {open ? <button type="button" className="link whitespace-nowrap" onClick={() => setAsked({ id: p.id, step: "view" })}>{t("posts.view")}</button> : <Link className="btn btn-line flex-1" href={`/projects/${p.id}`}>{t("dash.openProject")}</Link>}
                    </div>
                  </li>
                );
              })}
            </ul>

            {shown && asked?.step === "view" && (
              <Dialog key="view" title={shown.title} wide onClose={() => setAsked(null)}>
                <p className="head mt-2 break-words text-lead" lang="und">“{shown.publicText}”</p>
                <ClarityMeter points={shown.points} className="mt-4" />
                <ul className="mt-4">
                  {WINDOWS.map((k) => (
                    <li key={k} className="flex items-center gap-4 border-t border-white/25 py-2.5">
                      <Sign status={fieldStatus(shown.points, k)} width={22} />
                      <span className="min-w-0 flex-1"><span className="block text-small text-quiet">{t(`field.${k}`)}</span><span className="block break-words font-semibold" lang="und">{said(shown, k) || <span className="text-old">{t("status.toConfirm")}</span>}</span></span>
                      <StatusWord status={fieldStatus(shown.points, k)} />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-small text-quiet">{t("posts.contact")}</p>
                <div className="mt-5 flex flex-wrap items-center gap-6">
                  {me.role === "developer" && <button type="button" className="btn" onClick={() => setAsked({ id: shown.id, step: "claim" })}>{t("posts.claim")}</button>}
                  <button type="button" className="link" onClick={() => setAsked(null)}>{t("posts.close")}</button>
                </div>
              </Dialog>
            )}
            {shown && asked?.step === "claim" && (
              <Dialog key="claim" title={t("posts.sureTitle", { name: shown.title })} onClose={() => setAsked(null)}>
                <ul className="mt-4 grid gap-3">
                  {(["means1", "means2", "means3"] as const).map((k) => <li key={k} className="flex gap-3"><span className="pt-0.5"><Sign status="confirmed" width={17} /></span><span>{t(`posts.${k}`)}</span></li>)}
                </ul>
                <div className="mt-6 flex flex-wrap items-center gap-6">
                  <button type="button" className="btn" disabled={busy} onClick={() => void take(shown)}>{t("posts.sure")}</button>
                  <button type="button" className="link" onClick={() => setAsked(null)}>{t("posts.notNow")}</button>
                </div>
              </Dialog>
            )}
          </>
        );
      }}
    </MemberPage>
  );
}
