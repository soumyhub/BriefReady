import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("how") };
}

export default async function How() {
  const t = await getTranslations("how");
  const steps = ["s1", "s2", "s3"] as const;
  return (
    <main id="main" className="wrap min-h-[80svh] pb-10 pt-4 desk:pt-8 low:min-h-0 low:pb-4 low:pt-1">
      <h1 className="text-title">{t("title")}</h1>
      <p className="mt-3 low:mt-1 max-w-[38em] low:max-w-none text-lead">{t("intro")}</p>
      <div className="painted mt-6 low:mt-2 max-w-[368px]" aria-hidden="true" />
      <div className="mt-8 low:mt-3 grid gap-5 md:grid-cols-3">
        {steps.map((k) => <section key={k} className="card p-6 low:px-5 low:py-3.5"><h2 className="text-h2">{t(k)}</h2><p className="mt-2">{t(`${k}b`)}</p></section>)}
      </div>
      <div className="mt-5 low:mt-3.5 grid gap-5 low:gap-3.5 md:grid-cols-3">
        {(["limits", "privacy", "ai"] as const).map((k) => <section key={k} className="card p-6 low:px-5 low:py-3.5"><h2 className="text-lead">{t(k)}</h2><p className="mt-2 text-small">{t(`${k}Body`)}</p></section>)}
      </div>
    </main>
  );
}
