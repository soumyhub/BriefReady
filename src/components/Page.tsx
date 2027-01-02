"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import type { ErrorCode } from "@/lib/errors";
import type { Person } from "@/lib/project/engine";

/** A signed-in page: heading, content, and a clear way forward for visitors who are not signed in. */
export function MemberPage({ title, action, fit = false, scene = false, children }: { title?: string; /** The main button, next to the heading. */ action?: ReactNode; /** On computers the page is exactly one screen high, and only long lists scroll inside their card. */ fit?: boolean; /** The page draws its own full-width scene, so it sets its own margins. */ scene?: boolean; children: (user: Person) => ReactNode }) {
  const t = useTranslations();
  const { ready, user, problem } = useAuth();
  return (
    <main id="main" className={scene && user ? "scene" : `wrap min-h-[72svh] pb-6 pt-3 ${fit ? "desk:h-[calc(100svh-var(--header))] desk:min-h-[500px] desk:flex-none! desk:pb-4 desk:pt-1" : ""}`}>
      {title && <div className="mb-4 low:mb-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><h1 className="text-title">{title}<span className="painted mt-1.5 block w-[184px]" aria-hidden="true" /></h1>{action}</div>}
      {!ready ? <p role="status" className="text-quiet">{t("work.loading")}</p> : user ? children(user) : <div className="card max-w-lg p-7"><p className="mb-4">{problem ? t(`say.${problem}`) : t("login.needed")}</p><Link className="btn" href="/login">{t(problem === "NO_PROFILE" ? "login.finish" : "nav.login")}</Link></div>}
    </main>
  );
}

/** What a page shows while its data is on the way, or when it did not arrive. */
export function Waiting({ error, retry }: { error?: ErrorCode; retry: () => void }) {
  const t = useTranslations();
  if (!error) return <p role="status" className="text-quiet">{t("work.loading")}</p>;
  return (
    <div className="card mt-6 max-w-lg p-7">
      <p role="alert" className="mb-4">{t(`error.${error}`)}</p>
      {error === "NOT_ALLOWED" ? <Link className="btn" href="/dashboard">{t("nav.dashboard")}</Link> : error === "NOT_SIGNED_IN" ? <Link className="btn" href="/login">{t("nav.login")}</Link> : <button type="button" className="btn" onClick={retry}>{t("compose.again")}</button>}
    </div>
  );
}
