"use client";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Person, Role } from "./project/engine";

/**
 * Accounts, through Supabase Auth with email and password, or with Google. The session is kept in cookies, so server routes can read it.
 * The role comes from the profiles table and never from the user's own metadata, which a user can change.
 * This only decides what the screen shows. The database and the server routes must check access again.
 */
export type AuthError = "WRONG_LOGIN" | "EMAIL_IN_USE" | "WEAK_PASSWORD" | "BAD_EMAIL" | "NOT_CONFIRMED" | "TOO_MANY_TRIES" | "NO_PROFILE" | "NOT_CONNECTED" | "GOOGLE_FAILED" | "SAME_PASSWORD" | "NO_EMAIL" | "FAILED";
export const MIN_PASSWORD = 8;
export type NewAccount = { email: string; password: string; name: string; role: Role };
type Auth = {
  /** False while we find out whether someone is signed in. */
  ready: boolean;
  user: Person | null;
  connected: boolean;
  /** Set when someone is signed in, but their profile could not be read. */
  problem: AuthError | null;
  signIn: (email: string, password: string) => Promise<AuthError | null>;
  signUp: (account: NewAccount) => Promise<AuthError | "CHECK_EMAIL" | null>;
  /** The name from Google, for someone who has not chosen client or developer yet. */
  newcomer: string | null;
  /** True when Google login is switched on in Supabase. */
  hasGoogle: () => Promise<boolean>;
  /** Leaves for Google. The answer comes back to the login page, where the Supabase client reads it. */
  withGoogle: () => Promise<AuthError | null>;
  finish: (role: Role, name: string) => Promise<AuthError | null>;
  /** True after someone opened the link from a password email. */
  recovering: boolean;
  /** The answer is the same when nobody has this email, so it does not tell who has an account. */
  sendReset: (email: string) => Promise<AuthError | null>;
  setPassword: (password: string) => Promise<AuthError | null>;
  signOut: () => Promise<void>;
};

const CODES: Record<string, AuthError> = {
  invalid_credentials: "WRONG_LOGIN", user_already_exists: "EMAIL_IN_USE", email_exists: "EMAIL_IN_USE", weak_password: "WEAK_PASSWORD",
  email_address_invalid: "BAD_EMAIL", validation_failed: "BAD_EMAIL", email_not_confirmed: "NOT_CONFIRMED",
  over_request_rate_limit: "TOO_MANY_TRIES", over_email_send_rate_limit: "TOO_MANY_TRIES",
  same_password: "SAME_PASSWORD", email_address_not_authorized: "NO_EMAIL",
};
const known = (error: { code?: string }): AuthError => CODES[error.code ?? ""] ?? "FAILED";

type State = { ready: boolean; user: Person | null; problem: AuthError | null; newcomer: string | null };
const NOBODY: State = { ready: true, user: null, problem: null, newcomer: null };

const Context = createContext<Auth | null>(null);
export const useAuth = () => useContext(Context)!;

export function AuthProvider({ url, publicKey, children }: { url: string; publicKey: string; children: ReactNode }) {
  const connected = !!(url && publicKey);
  const [state, setState] = useState<State>({ ...NOBODY, ready: !connected });
  const [recovering, setRecovering] = useState(false);
  const client = useRef<Promise<SupabaseClient> | null>(null);

  const actions = useMemo(() => {
    // Loaded only when accounts are connected, so the public pages stay light without them
    const open = () => (client.current ??= import("@supabase/ssr").then((m) => m.createBrowserClient(url, publicKey)));

    async function load(db: SupabaseClient, { id, user_metadata: about }: User): Promise<AuthError | null> {
      const { data, error } = await db.from("profiles").select("id, full_name, role").eq("id", id).maybeSingle();
      const problem = error ? "FAILED" : data ? null : "NO_PROFILE";
      setState({ ready: true, user: data ? { id: data.id, name: data.full_name, role: data.role } : null, problem, newcomer: problem === "NO_PROFILE" ? String(about?.full_name ?? about?.name ?? "").slice(0, 80) : null });
      return problem;
    }

    return {
      open, load,
      async signIn(email: string, password: string): Promise<AuthError | null> {
        if (!connected) return "NOT_CONNECTED";
        try {
          const db = await open();
          const { data, error } = await db.auth.signInWithPassword({ email, password });
          return error ? known(error) : await load(db, data.user);
        } catch { return "FAILED"; }
      },
      async signUp({ email, password, name, role }: NewAccount): Promise<AuthError | "CHECK_EMAIL" | null> {
        if (!connected) return "NOT_CONNECTED";
        try {
          const db = await open();
          // A database trigger turns these two values into the profile
          const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name, role } } });
          if (error) return known(error);
          return data.session && data.user ? await load(db, data.user) : "CHECK_EMAIL";
        } catch { return "FAILED"; }
      },
      async hasGoogle() {
        if (!connected) return false;
        try {
          const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: publicKey } })).json();
          return settings?.external?.google === true;
        } catch { return false; }
      },
      async withGoogle(): Promise<AuthError | null> {
        try {
          const { error } = await (await open()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/login` } });
          return error ? "GOOGLE_FAILED" : null;
        } catch { return "GOOGLE_FAILED"; }
      },
      async finish(role: Role, name: string): Promise<AuthError | null> {
        try {
          const db = await open(), { data } = await db.auth.getSession();
          const answer = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, name }) });
          return answer.ok && data.session ? await load(db, data.session.user) : "FAILED";
        } catch { return "FAILED"; }
      },
      async sendReset(email: string): Promise<AuthError | null> {
        if (!connected) return "NOT_CONNECTED";
        try {
          const { error } = await (await open()).auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
          return error ? known(error) : null;
        } catch { return "FAILED"; }
      },
      async setPassword(password: string): Promise<AuthError | null> {
        try {
          const { error } = await (await open()).auth.updateUser({ password });
          if (error) return known(error);
          setRecovering(false);
          return null;
        } catch { return "FAILED"; }
      },
      async signOut() {
        try { await (await open()).auth.signOut({ scope: "local" }); } catch { /* the screen still signs out */ }
        setState(NOBODY);
      },
    };
  }, [url, publicKey, connected]);

  useEffect(() => {
    if (!connected) return;
    let live = true, seen: string | null | undefined, stop = () => {};
    actions.open().then((db) => {
      if (!live) return;
      const { data } = db.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
        const id = session?.user.id ?? null;
        if (id === seen) return;
        seen = id;
        // Supabase holds a lock while this runs, so the profile is read right after it
        setTimeout(() => {
          if (!live) return;
          if (session) void actions.load(db, session.user).catch(() => setState({ ...NOBODY, problem: "FAILED" }));
          else setState(NOBODY);
        });
      });
      stop = () => data.subscription.unsubscribe();
    }).catch(() => live && setState({ ...NOBODY, problem: "FAILED" }));
    return () => { live = false; stop(); };
  }, [actions, connected]);

  const { signIn, signUp, hasGoogle, withGoogle, finish, sendReset, setPassword, signOut } = actions;
  return <Context.Provider value={{ ...state, connected, recovering, signIn, signUp, hasGoogle, withGoogle, finish, sendReset, setPassword, signOut }}>{children}</Context.Provider>;
}
