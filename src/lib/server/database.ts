import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Person, Project } from "../project/engine";
import { ApiError } from "./http";

/** Read by name when a request arrives, so one build works with any Supabase project. */
const setting = (name: string) => {
  const value = process.env[name];
  if (!value) throw new ApiError("NOT_CONNECTED");
  return value;
};
const URL_NAME = "NEXT_PUBLIC_SUPABASE_URL", PUBLIC_KEY = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", SECRET_KEY = "SUPABASE_SECRET_KEY";

/** Calls one function of supabase/schema.sql with the secret key, which skips the access rules. Check the user first. */
async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const db = createClient(setting(URL_NAME), setting(SECRET_KEY), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  return data as T;
}

/** The id in the session. The token is verified. */
async function signedIn() {
  const jar = await cookies();
  // proxy.ts has refreshed the session already, so there is nothing to write here
  const auth = createServerClient(setting(URL_NAME), setting(PUBLIC_KEY), { cookies: { getAll: () => jar.getAll(), setAll() {} } }).auth;
  const { data } = await auth.getClaims();
  if (!data?.claims.sub) throw new ApiError("NOT_SIGNED_IN");
  return data.claims.sub;
}

/** The signed-in person. The role comes from our own table. */
export async function currentUser(): Promise<Person> {
  const user = await call<Person | null>("person", { uid: await signedIn() });
  if (!user) throw new ApiError("NOT_SIGNED_IN");
  return user;
}

export const chooseRole = async (role: Person["role"], name: string) => call<Person>("choose_role", { uid: await signedIn(), chosen: role, called: name });

export const findPerson = (uid: string) => call<Person | null>("person", { uid });
export const listDevelopers = () => call<Pick<Person, "id" | "name">[]>("developers");
export const listProjects = (uid: string) => call<Project[]>("my_projects", { uid });
export const listOpenPosts = (uid: string) => call<Project[]>("open_posts", { uid });

async function load(id: string) {
  const row = await call<(Project & { revision: number }) | null>("project_json", { pid: id });
  if (!row) throw new ApiError("NOT_ALLOWED");
  const { revision, ...project } = row;
  return { revision, project: project as Project };
}

const isMember = (p: Project, user: Person) => p.client.id === user.id || p.developer?.id === user.id;

export async function readProject(id: string, user: Person) {
  const { project } = await load(id);
  if (!isMember(project, user)) throw new ApiError("NOT_ALLOWED");
  return project;
}

export const createRow = (project: Project) => call<boolean>("save_project", { p: project, expected: 0 });

/**
 * Reads a project, runs one rule on it, and saves it only if nobody saved in between.
 * If someone did, the rule runs again on the newer copy.
 */
async function change(id: string, rule: (p: Project) => Project) {
  for (let tries = 0; tries < 3; tries++) {
    const { revision, project } = await load(id);
    const next = rule(project);
    if (next === project || (await call<boolean>("save_project", { p: next, expected: revision }))) return next;
  }
  throw new ApiError("CONFLICT");
}

export const changeAsMember = (id: string, user: Person, rule: (p: Project) => Project) => change(id, (p) => {
  if (!isMember(p, user)) throw new ApiError("NOT_ALLOWED");
  return rule(p);
});
/** For claiming: the developer is not a member yet, so only open posts can be reached this way. */
export const changeOpenPost = (id: string, rule: (p: Project) => Project) => change(id, (p) => {
  if (p.visibility !== "open") throw new ApiError("NOT_ALLOWED");
  return rule(p);
});
