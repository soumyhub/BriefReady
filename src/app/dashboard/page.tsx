"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MemberPage, Waiting } from "@/components/Page";
import { Signs } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useRemote } from "@/lib/data/projects";
import type { Summary } from "@/lib/project/views";

export default function Dashboard() {
  const t = useTranslations();
  const { user } = useAuth();
  const { data, error, refresh } = useRemote<{ projects: Summary[] }>(user && "/api/projects");
  return (
    <MemberPage title={user ? t(`dash.${user.role}`) : t("nav.dashboard")} action={user && (user.role === "client" ? <Link className="btn" href="/projects/new">{t("dash.new")}</Link> : <Link className="btn" href="/open">{t("nav.open")}</Link>)}>
      {(me) => {
        const mine = data?.projects;
        return (
          <>
            {!mine && <div className="mt-6"><Waiting error={error} retry={refresh} /></div>}
            {mine && !mine.length && <p className="mt-6">{t(me.role === "client" ? "dash.emptyClient" : "dash.emptyDeveloper")}</p>}
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,285px),1fr))] gap-5">
              {mine?.map((p) => (
                <li key={p.id} className="card lift relative p-5">
                  <div className="arch jaali flex justify-center pb-3 pt-[2.6em]"><Signs points={p.points} width={29} /></div>
                  <h2 className="mt-4 text-h2"><Link href={`/projects/${p.id}`} className="after:absolute after:inset-0">{p.title}</Link></h2>
                  <p className="mt-1 flex justify-between gap-3 font-semibold"><span className={p.status === "approved" ? "text-ok" : p.status === "waiting_for_client" ? "text-unclear" : ""}>{t(`dash.${p.status}`)}</span>{p.sample && <span className="font-normal text-quiet">{t("dash.sample")}</span>}</p>
                </li>
              ))}
            </ul>
          </>
        );
      }}
    </MemberPage>
  );
}
