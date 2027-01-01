"use client";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Composer } from "@/components/Composer";
import { MemberPage } from "@/components/Page";
import { useAuth } from "@/lib/auth";
import { createProject, useRemote } from "@/lib/data/projects";
import type { Locale } from "@/lib/review/types";

export default function NewProject() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<"post" | "choose">("post");
  const [developerId, setDeveloperId] = useState("");
  const people = useRemote<{ developers: { id: string; name: string; stars: number | null; ratings: number }[] }>(user?.role === "client" ? "/api/developers" : null).data?.developers;
  return (
    <MemberPage title={t("create.title")}>
      {(me) => me.role !== "client" ? <p>{t("error.NOT_ALLOWED")}</p> : (
        <div className="max-w-[66em] md:max-desk:mx-auto md:max-desk:max-w-none">
          <Composer submit={t("create.go")} check={async (text) => {
            if (who === "choose" && !developerId) return "NO_DEVELOPER";
            const { data, error } = await createProject({ title: title.trim() || t("create.untitled"), text, locale, developerId: who === "choose" ? developerId : null });
            if (data) router.push(`/projects/${data.project.id}`);
            return error ?? null;
          }}>
            <div className="my-4 grid gap-4 border-t border-white/25 pt-4 desk:mt-0 desk:border-0 desk:pt-0">
              <label className="grid gap-1.5 font-semibold">{t("create.name")}<input className="field font-normal" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("create.untitled")} /></label>
              <fieldset className="grid gap-2.5 sm:grid-cols-2">
                <legend className="mb-1.5 font-semibold">{t("create.who")}</legend>
                {(["post", "choose"] as const).map((w) => (
                  <label key={w} className={`pick !items-start ${w === "choose" && !people?.length ? "opacity-60" : ""}`}><input type="radio" name="who" className="mt-0.5" checked={who === w} onChange={() => setWho(w)} disabled={w === "choose" && !people?.length} /><span><b className="block font-semibold">{t(`create.${w}`)}</b><span className="block text-small leading-snug text-quiet">{t(w === "choose" && people && !people.length ? "create.nobody" : `create.${w}Note`)}</span></span></label>
                ))}
              </fieldset>
              {who === "choose" && (
                <label className="rise grid gap-1.5 font-semibold">{t("create.developer")}
                  <select className="field min-h-[52px] font-normal" value={developerId} onChange={(e) => setDeveloperId(e.target.value)}>
                    <option value="">{t("create.pick")}</option>
                    {people?.map((p) => <option key={p.id} value={p.id}>{p.ratings ? t("create.rated", { name: p.name, stars: p.stars!, n: p.ratings }) : p.name}</option>)}
                  </select>
                </label>
              )}
            </div>
          </Composer>
        </div>
      )}
    </MemberPage>
  );
}
