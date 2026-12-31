import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { DemoBar } from "@/components/DemoBar";
import { Backdrop } from "@/components/environment/Backdrop";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "BriefReady", template: "%s | BriefReady" },
  description: "Turn a vague client message into a brief where every confirmed detail is proven by the client's own words.",
};
export const viewport: Viewport = { themeColor: "#171F49" };

export default async function Layout({ children }: { children: ReactNode }) {
  const [locale, t] = [await getLocale(), await getTranslations("nav")];
  return (
    <html lang={locale === "hinglish" ? "hi-Latn" : locale}>
      <body>
        <NextIntlClientProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-dark focus:p-3">{t("skip")}</a>
          <Backdrop />
          <Header />
          {children}
          <DemoBar />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
