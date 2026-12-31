import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import type { Locale } from "@/lib/review/types";
import { LOCALES, messagesFor } from "./messages";

export default getRequestConfig(async () => {
  const saved = (await cookies()).get("locale")?.value as Locale;
  const locale = LOCALES.includes(saved) ? saved : "en";
  return { locale, messages: messagesFor(locale), timeZone: "Asia/Kolkata" };
});
