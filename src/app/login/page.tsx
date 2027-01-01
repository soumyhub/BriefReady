"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { play } from "@/components/audio/sound";
import { Tabs } from "@/components/ui";
import { useAuth, type AuthError } from "@/lib/auth";
import type { Role } from "@/lib/project/engine";

const MIN_PASSWORD = 8;

export default function Login() {
  const t = useTranslations("login"), say = useTranslations("say");
  const router = useRouter();
  const { ready, user, connected, problem, newcomer, signIn, signUp, hasGoogle, withGoogle, finish, signOut } = useAuth();
  const [tab, setTab] = useState<"in" | "up">("in");
  /** "last": signed in with Google for the first time, and one question is left. */
  const last = problem === "NO_PROFILE", mode = last ? "last" : tab;
  const [google, setGoogle] = useState(false);
  const [returned, setReturned] = useState<"error" | "code" | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<AuthError | "CHECK_EMAIL" | "CHOOSE_ROLE" | null>(null);

  // Also sends away people who were signed in already
  useEffect(() => { if (user) router.replace(user.role === "client" ? "/dashboard" : "/open"); }, [user, router]);

  useEffect(() => { void hasGoogle().then(setGoogle); }, [hasGoogle]);
  // Google sends people back with a code or an error in the address
  useEffect(() => { const q = new URLSearchParams(location.search); setReturned(q.has("error") ? "error" : q.has("code") ? "code" : null); }, []);
  useEffect(() => { if (newcomer) setName(newcomer); }, [newcomer]);

  async function goGoogle() {
    setNote(null);
    setBusy(true);
    const result = await withGoogle();
    // On success the browser is leaving, so the button stays busy
    if (result) { setBusy(false); setNote(result); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode !== "in" && !role) return setNote("CHOOSE_ROLE");
    setNote(null);
    setBusy(true);
    const result = mode === "last" ? await finish(role!, name.trim()) : mode === "in" ? await signIn(email.trim(), password) : await signUp({ email: email.trim(), password, name: name.trim(), role: role! });
    setBusy(false);
    setNote(result);
    if (!result) play("confirm");
  }

  const filled = !!email.trim() && password.length >= (mode === "up" ? MIN_PASSWORD : 1);
  const failed = returned === "error" || (returned === "code" && ready && !user && !problem);
  const shown = note ?? (ready && !connected ? "NOT_CONNECTED" : last ? null : problem ?? (failed ? "GOOGLE_FAILED" : null));
  // Coming back from Google, or signed in already: the next page is on its way
  const passing = !!user || (returned === "code" && !ready);

  return (
    <main id="main" className="mx-auto min-h-[80svh] w-full max-w-[calc(62em_+_2_*_var(--side))] px-[var(--side)] pb-10 pt-4 desk:pt-[3svh] low:min-h-0 low:pb-4 low:pt-1">
      <h1 className="text-title">{t(mode === "last" ? "titleLast" : mode === "in" ? "titleIn" : "titleUp")}</h1>
      {last ? <div className="h-4" /> : <Tabs label={t("either")} className="my-4 low:my-2.5" value={tab} onChange={(m) => { setTab(m); setNote(null); setReturned(null); }} items={[{ id: "in", label: t("in") }, { id: "up", label: t("up") }]} />}
      <form onSubmit={submit} className={`grid gap-5 ${mode !== "in" ? "desk:grid-cols-[5fr_6fr] desk:items-stretch" : ""}`}>
        {mode !== "in" && (
          <fieldset className="grid grid-cols-2 gap-3 desk:grid-cols-1 desk:grid-rows-[auto_1fr_1fr]">
            <legend className="sr-only">{t("whoNote")}</legend>
            <p className="col-span-full" aria-hidden="true">{t("whoNote")}</p>
            {(["client", "developer"] as const).map((r) => (
              <label key={r} className="card lift group cursor-pointer overflow-hidden desk:grid desk:grid-cols-[2fr_3fr] desk:items-center has-checked:outline-3 has-checked:outline-lamp has-focus-visible:outline-3 has-focus-visible:outline-white">
                <input type="radio" name="role" value={r} className="sr-only" checked={role === r} onChange={() => { setRole(r); setNote(null); play("hover"); }} />
                <Picture role={r} open={role === r} className="h-[clamp(84px,13svh,170px)] desk:h-full desk:min-h-[130px] low:min-h-[90px]" />
                <span className="block p-3.5 desk:p-5 low:px-4 low:py-2"><span className="block font-semibold text-lamp">{t(r)}</span><span className="head block text-lead leading-tight desk:text-h2">{t(`${r}Says`)}</span><span className="text-quiet max-desk:hidden">{t(`${r}Note`)}</span></span>
              </label>
            ))}
          </fieldset>
        )}
        <div className={`card overflow-hidden ${mode !== "in" ? "desk:mt-[calc(1.45em+12px)] desk:grid" : ""} ${mode === "in" ? "desk:grid desk:grid-cols-2" : ""}`}>
          <div className="grid content-center gap-3.5 p-[clamp(18px,2vw,36px)] low:gap-2 low:px-6 low:py-4">
            {mode !== "in" && <Field label={t("name")} placeholder={t("nameHint")} autoComplete="name" maxLength={80} required pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />}
            {!last && <><Field label={t("email")} placeholder={t("emailHint")} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
            <div>
              <Field label={t("password")} placeholder={t("passwordHint")} type={visible ? "text" : "password"} autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={mode === "up" ? MIN_PASSWORD : undefined} maxLength={72} aria-describedby={mode === "up" ? "password-note" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
              <div className="flex flex-wrap items-center justify-between gap-x-4 text-small">
                <span id="password-note" className="text-quiet">{mode === "up" && t("passwordNote", { n: MIN_PASSWORD })}</span>
                <button type="button" className="link" aria-pressed={visible} onClick={() => setVisible(!visible)}>{t(visible ? "hide" : "show")}</button>
              </div>
            </div></>}
            <p role="alert" className={`font-semibold ${shown ? "" : "hidden"} ${shown === "CHECK_EMAIL" ? "text-ok" : "text-unclear"}`}>{shown && say(shown)}</p>
            <div className="grid gap-3 low:grid-flow-col low:auto-cols-fr">
              <button className="btn" disabled={busy || passing || !connected}>{t(busy || passing ? "wait" : mode === "last" ? "finish" : mode === "in" ? "in" : "up")}</button>
              {google && !last && <button type="button" className="btn btn-line !px-3" disabled={busy || passing} onClick={() => void goGoogle()}><GoogleMark />{t("google")}</button>}
              {last && <button type="button" className="link justify-self-center" onClick={() => void signOut()}>{t("other")}</button>}
            </div>
          </div>
          {mode === "in" && <Picture role="client" open={filled} className="max-desk:hidden h-full min-h-[340px]" />}
        </div>
      </form>
    </main>
  );
}

function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="grid gap-1.5 font-semibold">{label}<input className="field hint min-h-[52px] low:min-h-[44px] font-normal" {...input} /></label>;
}

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
    <path fill="#ea4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285f4" d="M47 24.5c0-1.6-.2-3.1-.4-4.5H24v9h12.9c-.6 3-2.2 5.5-4.7 7.2l7.7 6c4.5-4.2 7.1-10.4 7.1-17.7z" />
    <path fill="#fbbc05" d="M10.5 28.6a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" />
    <path fill="#34a853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.100 1.400-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
  </svg>
);

/** The window lights up when this side is chosen, or when the form is filled in. */
function Picture({ role, open, className }: { role: Role; open: boolean; className: string }) {
  return (
    <span className={`relative block overflow-hidden ${className}`} aria-hidden="true">
      <img src={`/scene/${role}-rest-960.webp`} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      <img src={`/scene/${role}-open-960.webp`} alt="" className={`absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100 ${open ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}
