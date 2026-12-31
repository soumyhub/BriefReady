"use client";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { signIn, signOut, useDemo } from "@/lib/data/projects";

/** Always says that signed-in pages are a demo, and lets one person try both sides. */
export function DemoBar() {
  const t = useTranslations();
  const { user } = useDemo();
  const path = usePathname();
  const router = useRouter();
  if (!user || !/^\/(dashboard|open|projects)/.test(path)) return null;
  const other = user.role === "client" ? "developer" : "client";
  return (
    <div className="sticky bottom-0 z-30 mt-10 flex flex-wrap items-center gap-x-6 border-t border-white/30 bg-dark px-[22px] py-1 text-[16px] desk:px-16">
      <span><b>{t(user.role === "client" ? "login.nameClient" : "login.nameDeveloper")}</b>. {t("login.banner")}</span>
      <button type="button" className="link" onClick={() => signIn(other)}>{t(other === "client" ? "login.switchClient" : "login.switchDeveloper")}</button>
      <button type="button" className="link" onClick={() => { signOut(); router.push("/"); }}>{t("nav.logout")}</button>
    </div>
  );
}
