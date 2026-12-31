"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Composer } from "@/components/Composer";
import { Dust } from "@/components/Palace";
import { openDraft } from "@/lib/data/review";

export default function Home() {
  const t = useTranslations();
  const router = useRouter();
  return (
    <main id="main" className="scene phone-home">
      <div className="stage">
        <img src="/scene/home-1440.webp" srcSet="/scene/home-1440.webp 1440w, /scene/home-2160.webp 2160w" sizes="100vw" alt="" fetchPriority="high" />
        <Dust />
      </div>
      <div className="relative z-10 max-w-[620px] px-4 pb-16 pt-1 desk:ml-16 desk:w-[min(560px,40vw)] desk:px-0 desk:pt-12">
        <h1 className="px-1.5 text-[38px] desk:px-0 whitespace-nowrap max-[380px]:text-[32px] desk:text-[clamp(50px,5vw,74px)] lang-hi:text-[34px] desk:lang-hi:text-[clamp(44px,4.4vw,64px)]">{t("home.title1")}<br />{t("home.title2")}</h1>
        <p className="mt-4 max-w-[500px] px-1.5 text-balance desk:px-0 desk:text-[21px]">{t("home.sub")}</p>
        <div className="mt-6"><Composer submit={t("compose.check")} onResult={(text, result) => { openDraft(text, result); router.push("/review"); }} /></div>
      </div>
    </main>
  );
}
