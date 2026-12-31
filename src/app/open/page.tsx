"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { MemberPage } from "@/components/Page";
import { Signs, TONE } from "@/components/ui";
import { change, useDemo } from "@/lib/data/projects";
import { claim, type ErrorCode } from "@/lib/project/engine";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";

export default function OpenPosts() {
  const t = useTranslations();
  const router = useRouter();
  const { projects } = useDemo();
  const [error, setError] = useState<ErrorCode | null>(null);
  const posts = projects.filter((p) => p.status === "open");
  return (
    <MemberPage title={t("nav.open")}>
      {(me) => (
        <>
          <p className="max-w-[760px] px-1.5 desk:px-0 desk:text-[21px]">{t("posts.intro")}</p>
          {me.role === "client" && <p className="mt-2 px-1.5 text-unclear desk:px-0">{t("posts.onlyDeveloper")}</p>}
          <p role="alert" className="font-semibold text-unclear">{error && t(`error.${error}`)}</p>
          {!posts.length && <p className="mt-6">{t("posts.empty")}</p>}
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 desk:grid-cols-3">
            {posts.map((p) => {
              const count = (s: "confirmed" | "unclear" | "missing") => WINDOWS.filter((k) => fieldStatus(p.points, k) === s).length;
              return (
                <li key={p.id} className="card flex flex-col p-6">
                  <div className="pane flex justify-center py-4"><Signs points={p.points} width={31} /></div>
                  <h2 className="mt-4 text-[30px]">{p.title}</h2>
                  <p className="mt-1 line-clamp-3 text-quiet" lang="und">“{p.publicText}”</p>
                  <p className="mb-5 mt-3 flex flex-wrap gap-x-4 font-semibold">{(["confirmed", "unclear", "missing"] as const).map((s) => <span key={s} className={TONE[s]}>{t(`posts.${s}`, { n: count(s) })}</span>)}</p>
                  {p.sample && <p className="-mt-3 mb-3 text-[16px] text-quiet">{t("dash.sample")}</p>}
                  {me.role === "developer" && <button type="button" className="btn mt-auto w-full" onClick={() => { const e = change(p.id, (x) => claim(x, me)); setError(e); if (!e) router.push(`/projects/${p.id}`); }}>{t("posts.claim")}</button>}
                </li>
              );
            })}
          </ul>
          <p className="mt-6 px-1.5 desk:px-0">{t("posts.contact")}</p>
        </>
      )}
    </MemberPage>
  );
}
