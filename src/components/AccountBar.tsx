"use client";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth";

/** Who is signed in, and the way out. Computers show this in the header instead. */
export function AccountBar() {
  const t = useTranslations();
  const { user, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  if (!user || !/^\/(dashboard|open|projects)/.test(path)) return null;
  return (
    <div className="wrap mt-8 flex desk:hidden flex-wrap items-center justify-between gap-x-6 border-t border-white/25 bg-dark/70 py-1 text-small">
      <span className="min-w-0 break-words"><b>{user.name}</b>, {t(`login.${user.role}Word`)}</span>
      <button type="button" className="link" onClick={async () => { await signOut(); router.push("/"); }}>{t("nav.logout")}</button>
    </div>
  );
}
