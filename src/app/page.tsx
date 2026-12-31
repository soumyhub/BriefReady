"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SoundInvite } from "@/components/audio/SoundControls";
import { Composer } from "@/components/Composer";
import { Ambient } from "@/components/environment/Ambient";
import { HaveliScene } from "@/components/haveli/HaveliScene";
import { openDraft } from "@/lib/data/review";
import type { FieldKey } from "@/lib/review/types";

/** The windows that are lit when nobody touches the palace. */
const RESTING: FieldKey[] = ["pages", "deadline", "budget", "features"];

export default function Home() {
  const t = useTranslations();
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
              <b className="block text-[17px] font-semibold">{t(`field.${k}`)}</b><span className="block text-[16px]">{t(`hint.${k}`)}</span>
            </span>
          )} />
      )}
      <div className="phone-scene" aria-hidden="true"><div className="clouds" /><img src="/scene/phone-home-780.webp" alt="" className="absolute inset-0 size-full" /><Ambient view="phone" className="absolute inset-0 size-full" /></div>
      <div className="relative z-10 max-w-[620px] px-4 pt-1 desk:ml-16 desk:w-[min(560px,40vw)] desk:px-0 desk:pb-10 desk:pt-[clamp(8px,3svh,40px)]">
        <h1 className="enter px-1.5 text-[38px] desk:px-0 whitespace-nowrap max-[380px]:text-[32px] desk:text-[clamp(50px,5vw,74px)] lang-hi:text-[34px] desk:lang-hi:text-[clamp(44px,4.4vw,64px)]">{t("home.title1")}<br />{t("home.title2")}</h1>
        <p className="enter mt-3 max-w-[500px] px-1.5 text-balance [animation-delay:.12s] desk:px-0 desk:text-[21px]">{t("home.sub")}</p>
        <div className="enter mt-5 [animation-delay:.24s]"><Composer submit={t("compose.check")} onResult={(text, result) => { openDraft(text, result); router.push("/review"); }} /></div>
      </div>
      <div className="relative z-10 mt-4 px-4 desk:absolute desk:bottom-6 desk:right-16 desk:mt-0 desk:px-0"><SoundInvite /></div>
    </main>
  );
}
