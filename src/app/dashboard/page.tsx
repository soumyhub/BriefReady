"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MemberPage } from "@/components/Page";
import { Signs } from "@/components/ui";
import { useDemo } from "@/lib/data/projects";

export default function Dashboard() {
  const t = useTranslations();
  const { projects, user } = useDemo();
  return (
    <MemberPage title={user ? t(`dash.${user.role}`) : t("nav.dashboard")}>
      {(me) => {
        const mine = projects.filter((p) => p.client.id === me.id || p.developer?.id === me.id);
        return (
          <>
            {me.role === "client" ? <Link className="btn" href="/projects/new">{t("dash.new")}</Link> : <Link className="btn" href="/open">{t("nav.open")}</Link>}
            {!mine.length && <p className="mt-6">{t(me.role === "client" ? "dash.emptyClient" : "dash.emptyDeveloper")}</p>}
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 desk:grid-cols-3">
              {mine.map((p) => (
                <li key={p.id} className="card relative p-6 hover:brightness-110">
                  <div className="pane flex justify-center py-4"><Signs points={p.points} width={29} /></div>
                  <h2 className="mt-4 text-[28px]"><Link href={`/projects/${p.id}`} className="after:absolute after:inset-0">{p.title}</Link></h2>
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
