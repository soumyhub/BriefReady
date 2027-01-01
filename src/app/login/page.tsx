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
  const { ready, user, connected, problem, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [role, setRole] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<AuthError | "CHECK_EMAIL" | "CHOOSE_ROLE" | null>(null);

  // Also sends away people who were signed in already
  useEffect(() => { if (user) router.replace(user.role === "client" ? "/dashboard" : "/open"); }, [user, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (mode === "up" && !role) return setNote("CHOOSE_ROLE");
    setNote(null);
    setBusy(true);
    const result = mode === "in" ? await signIn(email.trim(), password) : await signUp({ email: email.trim(), password, name: name.trim(), role: role! });
    setBusy(false);
    setNote(result);
    if (!result) play("confirm");
  }

  const filled = !!email.trim() && password.length >= (mode === "up" ? MIN_PASSWORD : 1);
  const shown = note ?? (ready && !connected ? "NOT_CONNECTED" : problem);

  return (
    <main id="main" className="mx-auto min-h-[80svh] w-full max-w-[calc(62em_+_2_*_var(--side))] px-[var(--side)] pb-10 pt-4 desk:pt-[3svh] low:min-h-0 low:pb-4 low:pt-1">
      <h1 className="text-title">{t(mode === "in" ? "titleIn" : "titleUp")}</h1>
      <Tabs label={t("either")} className="my-4 low:my-2.5" value={mode} onChange={(m) => { setMode(m); setNote(null); }} items={[{ id: "in", label: t("in") }, { id: "up", label: t("up") }]} />
      <form onSubmit={submit} className={`grid gap-5 ${mode === "up" ? "desk:grid-cols-[5fr_6fr] desk:items-stretch" : ""}`}>
        {mode === "up" && (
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
        <div className={`card overflow-hidden ${mode === "up" ? "desk:mt-[calc(1.45em+12px)] desk:grid" : ""} ${mode === "in" ? "desk:grid desk:grid-cols-2" : ""}`}>
          <div className="grid content-center gap-3.5 p-[clamp(18px,2vw,36px)] low:gap-2 low:px-6 low:py-4">
            {mode === "up" && <Field label={t("name")} autoComplete="name" maxLength={80} required pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />}
            <Field label={t("email")} type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
            <div>
              <Field label={t("password")} type={visible ? "text" : "password"} autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={mode === "up" ? MIN_PASSWORD : undefined} maxLength={72} aria-describedby={mode === "up" ? "password-note" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
              <div className="flex flex-wrap items-center justify-between gap-x-4 text-small">
                <span id="password-note" className="text-quiet">{mode === "up" && t("passwordNote", { n: MIN_PASSWORD })}</span>
                <button type="button" className="link" aria-pressed={visible} onClick={() => setVisible(!visible)}>{t(visible ? "hide" : "show")}</button>
              </div>
            </div>
            <p role="alert" className={`font-semibold ${shown ? "" : "hidden"} ${shown === "CHECK_EMAIL" ? "text-ok" : "text-unclear"}`}>{shown && say(shown)}</p>
            <button className="btn" disabled={busy || !connected}>{t(busy ? "wait" : mode === "in" ? "in" : "up")}</button>
          </div>
          {mode === "in" && <Picture role="client" open={filled} className="max-desk:hidden h-full min-h-[340px]" />}
        </div>
      </form>
    </main>
  );
}

function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="grid gap-1.5 font-semibold">{label}<input className="field min-h-[52px] low:min-h-[44px] font-normal" {...input} /></label>;
}

/** The window lights up when this side is chosen, or when the form is filled in. */
function Picture({ role, open, className }: { role: Role; open: boolean; className: string }) {
  return (
    <span className={`relative block overflow-hidden ${className}`} aria-hidden="true">
      <img src={`/scene/${role}-rest-960.webp`} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      <img src={`/scene/${role}-open-960.webp`} alt="" className={`absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100 ${open ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}
