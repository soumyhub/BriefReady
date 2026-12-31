"use client";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Composer } from "@/components/Composer";
import { MemberPage } from "@/components/Page";
import { DEMO, addProject } from "@/lib/data/projects";
import type { Locale } from "@/lib/review/types";

export default function NewProject() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [who, setWho] = useState<"choose" | "post">("choose");
  return (
    <MemberPage title={t("create.title")}>
      {(me) => me.role !== "client" ? <p>{t("error.NOT_ALLOWED")}</p> : (
        <div className="max-w-[680px]">
          <Composer submit={t("create.go")} onResult={(text, result) => {
            const p = addProject({ title: title.trim() || t("create.untitled"), text, result, locale, developer: who === "choose" ? DEMO.developer : null });
            router.push(`/projects/${p.id}`);
          }}>
            <div className="my-4 grid gap-4 border-t border-white/25 pt-4">
              <label className="grid gap-1.5 font-semibold">{t("create.name")}<input className="field font-normal" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("create.untitled")} /></label>
              <fieldset className="grid gap-2.5 sm:grid-cols-2">
                <legend className="mb-1.5 font-semibold">{t("create.who")}</legend>
                {(["choose", "post"] as const).map((w) => (
                  <label key={w} className="pick !items-start"><input type="radio" name="who" className="mt-0.5" checked={who === w} onChange={() => setWho(w)} /><span><b className="block font-semibold">{t(`create.${w}`)}</b><span className="block text-[16px] leading-snug text-quiet">{t(`create.${w}Note`)}</span></span></label>
                ))}
              </fieldset>
            </div>
          </Composer>
        </div>
      )}
    </MemberPage>
  );
}
