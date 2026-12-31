import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("how") };
}

export default async function How() {
  const t = await getTranslations("how");
  const steps = ["s1", "s2", "s3"] as const;
  return (
    <main id="main" className="mx-auto min-h-[80svh] max-w-[1180px] px-4 pb-16 pt-6 desk:pt-10">
      <h1 className="text-[38px] desk:text-[60px]">{t("title")}</h1>
      <p className="mt-3 max-w-[680px] desk:text-[21px]">{t("intro")}</p>
      <div className="painted mt-6 max-w-[368px]" aria-hidden="true" />
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {steps.map((k) => <section key={k} className="card p-6"><h2 className="text-[26px]">{t(k)}</h2><p className="mt-2">{t(`${k}b`)}</p></section>)}
      </div>
      <div className="mt-10 grid gap-8 md:grid-cols-3">
        {(["limits", "privacy", "ai"] as const).map((k) => <section key={k}><h2 className="text-[26px]">{t(k)}</h2><p className="mt-2">{t(`${k}Body`)}</p></section>)}
      </div>
    </main>
  );
}
