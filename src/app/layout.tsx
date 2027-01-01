import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AccountBar } from "@/components/AccountBar";
import { Backdrop } from "@/components/environment/Backdrop";
import { Pace } from "@/components/environment/Pace";
import { Header } from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

/** Read when the page is requested, so one build works with any Supabase project. Both values are public. */
const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL", KEY_NAME = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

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
          <AuthProvider url={process.env[URL_NAME] ?? ""} publicKey={process.env[KEY_NAME] ?? ""}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-dark focus:p-3">{t("skip")}</a>
          <Pace />
          <Backdrop />
          <Header />
          {children}
          <AccountBar />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
