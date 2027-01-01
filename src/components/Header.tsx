"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { FullScreen } from "./FullScreen";
import { SoundControls } from "./audio/SoundControls";
import { useAuth } from "@/lib/auth";

const LANGUAGES = [["en", "EN", "en"], ["hi", "हिन्दी", "hi"], ["hinglish", "Hinglish", "hi-Latn"]] as const;

export function Header() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const { user, signOut } = useAuth();
  const links = user
    ? [["/dashboard", t("dashboard")], ["/open", t("open")]]
    : [["/how-it-works", t("how")], ["/login", t("login")]];
  return (
    <header className="wrap relative z-20 grid min-h-[var(--header)] w-full grid-cols-[1fr_auto] items-center gap-x-4 md:flex md:gap-x-6">
      <Link href="/" prefetch className="head text-h2 md:mr-auto" translate="no">BriefReady</Link>
      <div role="group" aria-label={t("language")} aria-busy={pending} className="order-4 flex items-center gap-3 md:order-2 md:gap-5">
        {LANGUAGES.map(([id, name, lang]) => (
          <button key={id} type="button" lang={lang} aria-current={id === locale} className="lang text-small md:text-body" onClick={() => {
            document.cookie = `locale=${id};path=/;max-age=31536000;samesite=lax`;
            start(() => router.refresh());
          }}>{name}</button>
        ))}
      </div>
      <div className="order-2 -mr-2.5 flex justify-self-end items-center md:order-3"><FullScreen /><SoundControls /></div>
      {user && (
        <div className="order-5 flex items-center gap-4 border-l border-white/30 pl-5 text-small max-desk:hidden">
          <b className="max-w-[9em] truncate" title={user.name}>{user.name}</b>
          <button type="button" className="link" onClick={async () => { await signOut(); router.push("/"); }}>{t("logout")}</button>
        </div>
      )}
      <nav className="order-3 flex gap-4 md:order-1 md:gap-6">
        {links.map(([href, name]) => (
          <Link key={href} href={href} prefetch aria-current={path === href ? "page" : undefined} className="inline-flex min-h-11 items-center whitespace-nowrap font-semibold max-md:text-small hover:underline aria-[current=page]:underline underline-offset-8">{name}</Link>
        ))}
      </nav>
    </header>
  );
}
