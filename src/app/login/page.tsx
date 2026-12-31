"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { signIn } from "@/lib/data/projects";

export default function Login() {
  const t = useTranslations("login");
  const router = useRouter();
  return (
    <main id="main" className="mx-auto min-h-[80svh] max-w-[1000px] px-4 pb-12 pt-6 desk:pt-14">
      <h1 className="text-[38px] desk:text-[56px]">{t("title")}</h1>
      <p className="mt-3 max-w-[620px]">{t("note")}</p>
      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        {(["client", "developer"] as const).map((role) => (
          <button key={role} type="button" className="card overflow-hidden text-left hover:brightness-110" onClick={() => { signIn(role); router.push(role === "client" ? "/dashboard" : "/open"); }}>
            <img src={`/scene/approve-${role}-840.webp`} alt="" className="h-[190px] w-full object-cover object-[50%_46%] desk:h-[280px]" />
            <span className="block p-6"><span className="head block text-[29px]">{t(role)}</span><span className="text-quiet">{t(`${role}Note`)}</span></span>
          </button>
        ))}
      </div>
    </main>
  );
}
