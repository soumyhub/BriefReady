import { PGlite } from "@electric-sql/pglite";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

/**
 * A stand-in for Supabase, for tests only. The database is real PostgreSQL with our real schema and access rules.
 * Only the web addresses around it are imitated: signup, login, the profiles table and database functions.
 * Google is imitated too: it says yes at once, and the same browser is always the same person.
 * An email with "confirm" in it behaves as if email confirmation were on.
 */
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`);
await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));

const stored = new Map<string, Buffer>();
type User = { id: string; email: string; raw_user_meta_data?: object };
const part = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
const person = (u: User) => ({ id: u.id, aud: "authenticated", email: u.email, app_metadata: {}, user_metadata: u.raw_user_meta_data ?? {}, created_at: new Date().toISOString() });
const session = (u: User) => {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: u.id, email: u.email, exp: expires_at })}.${part({ test: 1 })}`;
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at, refresh_token: u.id, user: person(u) };
};
const users = async (where: string, values: string[]) => (await db.query<User>(`select id, email, raw_user_meta_data from auth.users where ${where}`, values)).rows[0];

/** Runs one query with the rights that the key and token give. */
const as = (role: string, uid: string, sql: string, values: unknown[]) => db.transaction(async (tx) => {
  await tx.query("select set_config('test.uid', $1, true)", [uid]);
  await tx.exec(`set local role ${role}`);
  return (await tx.query<Record<string, unknown>>(sql, values)).rows;
});

createServer(async (request, response) => {
  const url = new URL(request.url!, "http://localhost");
  const send = (status: number, json?: unknown) => response.writeHead(status, {
    "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": request.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "*",
  }).end(json === undefined ? undefined : JSON.stringify(json));
  try {
    if (request.method === "OPTIONS" || url.pathname === "/ready") return send(200);
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    // Storage: one private bucket, for the secret key only
    const path = url.pathname.match(/^\/storage\/v1\/object\/(?:authenticated\/)?chat\/?(.*)$/)?.[1];
    if (path !== undefined) {
      if (request.headers.apikey !== "test-secret") return send(403, { statusCode: "403", message: "Not allowed" });
      if (request.method === "POST") { stored.set(path, Buffer.concat(chunks)); return send(200, { Key: `chat/${path}`, Id: path }); }
      if (request.method === "DELETE") { JSON.parse(Buffer.concat(chunks).toString()).prefixes.forEach((p: string) => stored.delete(p)); return send(200, []); }
      const file = stored.get(path);
      return file ? response.writeHead(200, { "content-type": "application/octet-stream" }).end(file) : send(404, { statusCode: "404", message: "Not found" });
    }
    const text = Buffer.concat(chunks).toString();
    const body = text ? JSON.parse(text) : {};
    const token = request.headers.authorization?.replace("Bearer ", "").split(".")[1];
    const uid: string = token ? JSON.parse(Buffer.from(token, "base64url").toString()).sub : "";
    const secret = request.headers.apikey === "test-secret";

    if (url.pathname === "/auth/v1/signup") {
      if (await users("email = $1", [body.email])) return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
      await db.query("insert into auth.users (email, password, raw_user_meta_data) values ($1, $2, $3)", [body.email, body.password, body.data]);
      const u = (await users("email = $1", [body.email]))!;
      return send(200, body.email.includes("confirm") ? person(u) : session(u));
    }
    if (url.pathname === "/test/person") return send(200, { id: (await users("email = $1", [url.searchParams.get("email")!]))?.id });
    if (url.pathname === "/auth/v1/settings") return send(200, { external: { google: true, email: true } });
    if (url.pathname === "/auth/v1/authorize") {
      let id = request.headers.cookie?.match(/google-person=([\w-]+)/)?.[1];
      if (!id) {
        const email = `google-${crypto.randomUUID()}@example.com`;
        await db.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2)", [email, { full_name: "Gauri Google", email_verified: true }]);
        id = (await users("email = $1", [email]))!.id;
      }
      const back = new URL(url.searchParams.get("redirect_to")!);
      back.searchParams.set("code", id);
      return response.writeHead(302, { location: back.href, "set-cookie": `google-person=${id}; Path=/` }).end();
    }
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "pkce") {
      const u = body.code_verifier ? await users("id::text = $1", [body.auth_code]) : undefined;
      return u ? send(200, session(u)) : send(400, { code: 400, error_code: "bad_code_verifier", msg: "Wrong code" });
    }
    if (url.pathname === "/auth/v1/token") {
      const u = url.searchParams.get("grant_type") === "refresh_token" ? await users("id::text = $1", [body.refresh_token]) : await users("email = $1 and password = $2", [body.email, body.password]);
      return u ? send(200, session(u)) : send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    }
    // The email holds a link to redirect_to with this code. Tests build the link themselves.
    if (url.pathname === "/auth/v1/recover") return send(body.email.includes("nomail") ? 400 : 200, body.email.includes("nomail") ? { code: 400, error_code: "email_address_not_authorized", msg: "Not authorized" } : {});
    if (url.pathname === "/auth/v1/user" && request.method === "PUT") {
      const u = await users("id::text = $1", [uid]);
      if ((await users("id::text = $1 and password = $2", [uid, body.password]))) return send(422, { code: 422, error_code: "same_password", msg: "Same password" });
      await db.query("update auth.users set password = $2 where id::text = $1", [uid, body.password]);
      return send(200, person(u!));
    }
    if (url.pathname === "/auth/v1/user") {
      const u = uid ? await users("id::text = $1", [uid]) : undefined;
      return u ? send(200, person(u)) : send(401, { code: 401, error_code: "bad_jwt", msg: "Invalid token" });
    }
    if (url.pathname === "/auth/v1/logout") return send(204);

    const role = secret ? "service_role" : uid ? "authenticated" : "anon";
    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1];
    if (rpc) {
      const names = Object.keys(body);
      const values = names.map((n) => (typeof body[n] === "object" ? JSON.stringify(body[n]) : body[n]));
      const rows = await as(role, uid, `select public.${rpc}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")}) as result`, values);
      return send(200, rows[0].result);
    }
    const table = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
    if (table && request.method === "GET") {
      const id = url.searchParams.get("id")?.replace("eq.", "");
      return send(200, await as(role, uid, `select * from public.${table} ${id ? "where id::text = $1" : ""}`, id ? [id] : []));
    }
    if (table && request.method === "PATCH") return send(200, await as(role, uid, `update public.${table} set ${Object.keys(body).map((k, i) => `${k} = $${i + 1}`).join(", ")} returning *`, Object.values(body)));
    send(404, { message: url.pathname });
  } catch (error) {
    const { code, message } = error as { code?: string; message: string };
    send(code === "42501" ? 403 : 400, { code, message });
  }
}).listen(3299);
