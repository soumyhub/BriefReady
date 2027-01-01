import { createTranslator } from "next-intl";
import { expect, it } from "vitest";
import { LOCALES, messagesFor } from "@/i18n/messages";

it.each(LOCALES)("every %s text exists and has valid placeholders", (locale) => {
  const messages = messagesFor(locale);
  const t = createTranslator({ locale, messages, onError: (e) => { throw e; } });
  for (const [g, rows] of Object.entries(messages)) for (const [k, v] of Object.entries(rows)) {
    expect(v, `${g}.${k}`).toBeTruthy();
    expect(t(`${g}.${k}` as never, { n: 2, name: "A", quote: "q", open: 1, all: 7, date: "D", stars: 4.5 } as never)).not.toContain(`${g}.${k}`);
  }
});
