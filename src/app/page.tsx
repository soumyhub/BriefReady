"use client";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SoundInvite } from "@/components/audio/SoundControls";
import { Composer } from "@/components/Composer";
import { Ambient } from "@/components/environment/Ambient";
import { HaveliScene } from "@/components/haveli/HaveliScene";
import { analyze, openDraft } from "@/lib/data/review";
import type { FieldKey, Locale } from "@/lib/review/types";

/** The windows that are lit when nobody touches the palace. */
const RESTING: FieldKey[] = ["pages", "deadline", "budget", "features"];

export default function Home() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [near, setNear] = useState<FieldKey | null>(null);
  const [kept, setKept] = useState<FieldKey[]>(RESTING);
  const [first, setFirst] = useState<boolean | null>(null);
  // The slow opening plays once for each visit. Nothing waits for it.
  useEffect(() => {
    try { setFirst(!sessionStorage.getItem("briefready-seen")); sessionStorage.setItem("briefready-seen", "1"); } catch { setFirst(false); }
  }, []);
  return (
    <main id="main" className="scene home">
      {first !== null && (
        <HaveliScene view="home" intro={first} selected={near} onHover={setNear}
          status={(k) => (kept.includes(k) || near === k ? "confirmed" : "missing")}
          onSelect={(k) => { setNear(null); setKept(kept.includes(k) ? kept.filter((x) => x !== k) : [...kept, k]); }}
          label={(k) => (
            <span className="tag w-max max-w-[190px] px-3 pb-[7px] pt-1.5 text-center leading-tight opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              <b className="block text-body font-semibold">{t(`field.${k}`)}</b><span className="block text-small">{t(`hint.${k}`)}</span>
            </span>
          )} />
      )}
      <div className="phone-scene" aria-hidden="true"><div className="clouds" /><img src="/scene/phone-home-780.webp" alt="" className="absolute inset-0 size-full" /><Ambient view="phone" className="absolute inset-0 size-full" /></div>
      <div className="wrap relative z-10 pt-1 desk:w-[calc(var(--side)+min(700px,40vw))] desk:pr-0 desk:pb-10 desk:pt-[clamp(8px,4svh,60px)]">
        <h1 className="enter text-hero whitespace-nowrap">{t("home.title1")}<br />{t("home.title2")}</h1>
        <p className="enter mt-3 max-w-[28em] text-lead text-balance [animation-delay:.12s]">{t("home.sub")}</p>
        <div className="enter mt-5 [animation-delay:.24s]"><Composer submit={t("compose.check")} check={async (text) => {
          const result = await analyze(text, locale);
          if (typeof result === "string") return result;
          openDraft(text, result);
          router.push("/review");
          return null;
        }} /></div>
      </div>
      <div className={`wrap relative z-10 mt-4 transition-opacity desk:absolute ${near ? "desk:opacity-0" : ""} desk:bottom-6 desk:right-0 desk:mt-0`}><SoundInvite /></div>
    </main>
  );
}
