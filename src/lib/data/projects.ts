"use client";
import * as engine from "../project/engine";
import type { Person, Project, Role } from "../project/engine";
import { review } from "../review";
import { SAMPLES, type SampleId } from "../samples";
import { createStore } from "./store";

/**
 * Demo data source: everything is saved in this browser only.
 * The Supabase version replaces this one file. It must run the same engine functions on the
 * server, because in the browser a visitor could change their own copy.
 */
export const DEMO: Record<Role, Person> = {
  client: { id: "demo-client", name: "Demo client", role: "client" },
  developer: { id: "demo-developer", name: "Demo developer", role: "developer" },
};

type State = { role: Role | null; projects: Project[]; seeded: boolean };
const store = createStore<State>("briefready-demo", () => localStorage, { role: null, projects: [], seeded: false });

const POSTS: [SampleId, string][] = [["bakery", "Bakery website"], ["hinglish", "Kapdon ki dukaan"], ["clear", "Restaurant website"]];
const seed = () => POSTS.map(([id, title]) => {
  const { text, claims } = SAMPLES[id];
  return engine.createProject({ title, text, client: DEMO.client, developer: null, locale: "en", result: review(text, claims, "en", "sample") });
});

export function useDemo() {
  const state = store.use();
  return { ready: state !== undefined, user: state?.role ? DEMO[state.role] : null, projects: state?.projects ?? [] };
}

export function signIn(role: Role) {
  const s = store.read();
  store.set({ role, projects: s.seeded ? s.projects : seed(), seeded: true });
}
export const signOut = () => store.set({ ...store.read(), role: null });

export function addProject(input: Omit<Parameters<typeof engine.createProject>[0], "client">) {
  const p = engine.createProject({ ...input, client: DEMO.client });
  const s = store.read();
  store.set({ ...s, projects: [p, ...s.projects] });
  return p;
}

/** Runs one project rule on the newest saved copy. Returns an error code when the rule says no. */
export function change(id: string, rule: (p: Project) => Project): engine.ErrorCode | null {
  const s = store.read();
  try {
    store.set({ ...s, projects: s.projects.map((p) => (p.id === id ? rule(p) : p)) });
    return null;
  } catch (e) {
    if (e instanceof engine.RuleError) return e.code;
    throw e;
  }
}
