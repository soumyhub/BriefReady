"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { play } from "@/components/audio/sound";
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
          <button key={role} type="button" className="card lift group overflow-hidden text-left" onPointerEnter={() => play("hover")} onClick={() => { signIn(role); router.push(role === "client" ? "/dashboard" : "/open"); }}>
            <span className="relative block h-[190px] overflow-hidden desk:h-[290px]">
              <img src={`/scene/${role}-rest-960.webp`} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              <img src={`/scene/${role}-open-960.webp`} alt="" className="absolute inset-0 size-full object-cover opacity-0 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100 group-focus-visible:opacity-100" />
            </span>
            <span className="block p-6"><span className="block font-semibold text-lamp">{t(role)}</span><span className="head block text-[32px] leading-tight">{t(`${role}Says`)}</span><span className="text-quiet">{t(`${role}Note`)}</span></span>
          </button>
        ))}
      </div>
    </main>
  );
}
