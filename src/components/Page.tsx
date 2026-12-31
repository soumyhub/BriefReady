"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useDemo } from "@/lib/data/projects";
import type { Person } from "@/lib/project/engine";

/** A signed-in page: heading, content, and a clear way forward for visitors who are not signed in. */
export function MemberPage({ title, children }: { title?: string; children: (user: Person) => ReactNode }) {
  const t = useTranslations();
  const { ready, user } = useDemo();
  return (
    <main id="main" className="mx-auto min-h-[72svh] max-w-[1440px] px-4 pb-10 pt-3 desk:px-16">
      {title && <h1 className="mb-5 px-1.5 text-[38px] desk:px-0 desk:text-[56px]">{title}<span className="painted mt-2 block max-w-[276px]" aria-hidden="true" /></h1>}
      {!ready ? null : user ? children(user) : <div className="card max-w-lg p-7"><p className="mb-4">{t("login.needed")}</p><Link className="btn" href="/login">{t("nav.login")}</Link></div>}
    </main>
  );
}
