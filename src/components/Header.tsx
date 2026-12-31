"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { FullScreen } from "./FullScreen";
import { SoundControls } from "./audio/SoundControls";
import { useDemo } from "@/lib/data/projects";

const LANGUAGES = [["en", "EN", "en"], ["hi", "हिन्दी", "hi"], ["hinglish", "Hinglish", "hi-Latn"]] as const;

export function Header() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const { user } = useDemo();
  const links = user
    ? [["/dashboard", t("dashboard")], ["/open", t("open")]]
    : [["/how-it-works", t("how")], ["/login", t("login")]];
  return (
    <header className="relative z-20 flex min-h-[88px] w-full flex-wrap items-center justify-between gap-x-2 desk:gap-x-6 px-[22px] desk:px-16">
      <Link href="/" className="head text-[26px] desk:text-[32px]" translate="no">BriefReady</Link>
      <div className="flex items-center gap-1 desk:order-2 desk:gap-3">
      <div role="group" aria-label={t("language")} aria-busy={pending} className="flex gap-3 min-[390px]:gap-4 desk:gap-6">
        {LANGUAGES.map(([id, name, lang]) => (
          <button key={id} type="button" lang={lang} aria-current={id === locale} className="tab text-[17px] desk:text-[18px]" onClick={() => {
            document.cookie = `locale=${id};path=/;max-age=31536000;samesite=lax`;
            start(() => router.refresh());
          }}>{name}</button>
        ))}
      </div>
      <FullScreen />
      </div>
      <div className="flex w-full items-center justify-between desk:contents">
      <nav className="flex gap-6 desk:order-1 desk:ml-auto">
        {links.map(([href, name]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="inline-flex min-h-11 items-center font-semibold hover:underline aria-[current=page]:underline underline-offset-8">{name}</Link>
        ))}
      </nav>
      <SoundControls />
      </div>
    </header>
  );
}
