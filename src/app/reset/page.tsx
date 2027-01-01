"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Field } from "@/components/Field";
import { MIN_PASSWORD, useAuth, type AuthError } from "@/lib/auth";

/** First visit: asks for the email. After the link in that email: asks for the new password. */
export default function Reset() {
  const t = useTranslations("reset"), login = useTranslations("login"), say = useTranslations("say");
  const { ready, user, newcomer, connected, recovering, sendReset, setPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setNew] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<"sent" | "saved" | null>(null);
  const [note, setNote] = useState<AuthError | null>(null);
  const [returned, setReturned] = useState<"error" | "code" | null>(null);
  useEffect(() => { const q = new URLSearchParams(location.search + location.hash.replace("#", "&")); setReturned(q.has("error") ? "error" : q.has("code") ? "code" : null); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = recovering ? await setPassword(password) : await sendReset(email.trim());
    setBusy(false);
    setNote(result);
    if (!result) { setDone(recovering ? "saved" : "sent"); setReturned(null); }
  }
  const expired = !recovering && (returned === "error" || (returned === "code" && ready && !user && newcomer === null));
  const shown = note ? say(note) : ready && !connected ? say("NOT_CONNECTED") : expired ? t("expired") : null;
  const opening = returned === "code" && !ready;

  return (
    <main id="main" className="mx-auto min-h-[80svh] w-full max-w-[calc(34em_+_2_*_var(--side))] px-[var(--side)] pb-10 pt-4 desk:pt-[6svh] low:min-h-0">
      <h1 className="text-title">{t(recovering ? "titleNew" : "title")}</h1>
      <div className="card mt-5 p-[clamp(18px,2vw,36px)]">
        {done ? <><p role="status" className="font-semibold text-ok">{t(done)}</p><Link className="btn mt-5" href={done === "saved" && user ? (user.role === "client" ? "/dashboard" : "/open") : "/login"}>{t(done === "saved" ? "go" : "back")}</Link></>
          : opening ? <p role="status">{login("wait")}</p> : (
            <form onSubmit={submit} className="grid gap-3.5">
              <p>{t(recovering ? "introNew" : "intro")}</p>
              {recovering ? <div>
                <Field label={t("new")} placeholder={login("passwordHint")} type={visible ? "text" : "password"} autoComplete="new-password" required minLength={MIN_PASSWORD} maxLength={72} aria-describedby="note" value={password} onChange={(e) => setNew(e.target.value)} />
                <div className="flex flex-wrap items-center justify-between gap-x-4 text-small"><span id="note" className="text-quiet">{login("passwordNote", { n: MIN_PASSWORD })}</span><button type="button" className="link" aria-pressed={visible} onClick={() => setVisible(!visible)}>{login(visible ? "hide" : "show")}</button></div>
              </div> : <Field label={login("email")} placeholder={login("emailHint")} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />}
              {shown && <p role="alert" className="font-semibold text-unclear">{shown}</p>}
              <button className="btn" disabled={busy || !connected}>{busy ? login("wait") : t(recovering ? "save" : "send")}</button>
              {!recovering && <Link className="link justify-self-center" href="/login">{t("back")}</Link>}
            </form>
          )}
      </div>
    </main>
  );
}
