import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiBusy, AiUnavailable } from "@/lib/ai/groq";
import { sameNumbers, translate } from "@/lib/ai/translate";
import { convert, readBudget } from "@/lib/money";
import { fileType, partOf } from "@/lib/server/files";

vi.mock("server-only", () => ({}));

describe("files", () => {
  const bytes = (...parts: (string | number)[]) => Uint8Array.from(parts.flatMap((p) => typeof p === "number" ? [p] : [...p].map((c) => c.charCodeAt(0))));
  it("knows a file by its first bytes, not by its name", () => {
    expect(fileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(fileType(bytes(0x89, "PNG\r\n", 0x1a, "\n"))).toBe("image/png");
    expect(fileType(bytes("RIFF", 0, 0, 0, 0, "WEBP"))).toBe("image/webp");
    expect(fileType(bytes("RIFF", 0, 0, 0, 0, "WAVE"))).toBe("audio/wav");
    expect(fileType(bytes("ID3", 4))).toBe("audio/mpeg");
    expect(fileType(bytes(0, 0, 0, 32, "ftypM4A "))).toBe("audio/mp4");
    expect(fileType(bytes("OggS"))).toBe("audio/ogg");
    for (const s of ["<!doctype html><script>", "<svg onload=x>", "%PDF-1.7", "MZ", "", "GIF89a", "\0\0\0 ftypheic"]) expect(fileType(bytes(s)), s).toBeNull();
  });
  it("sends the part a player asks for", () => {
    expect(partOf("bytes=0-1", 100)).toEqual([0, 1]);
    expect(partOf("bytes=90-", 100)).toEqual([90, 99]);
    expect(partOf("bytes=-10", 100)).toEqual([90, 99]);
    for (const r of [null, "bytes=-", "bytes=200-", "lines=1-2"]) expect(partOf(r, 100)).toBeNull();
  });
});

describe("budget in another currency", () => {
  it("reads one clear amount", () => {
    expect(readBudget("INR 40,000")).toEqual({ amount: 40000, from: "INR" });
    expect(readBudget("₹2 lakh")).toEqual({ amount: 200000, from: "INR" });
    expect(readBudget("बजट 20 हज़ार रुपये")).toEqual({ amount: 20000, from: "INR" });
    expect(readBudget("$900 USD")).toEqual({ amount: 900, from: "USD" });
  });
  it("shows nothing when it is not sure", () => {
    for (const s of ["500", "$500", "₹40,000 to ₹50,000", "50% of ₹40,000", "€500 or £400", "rupees"]) expect(readBudget(s), s).toBeNull();
  });
  it("converts through the US dollar", () => {
    const rates = { date: "2027-01-02", perUsd: { USD: 1, INR: 90, EUR: 0.9, GBP: 0.8, AED: 3.6 } };
    expect(convert(9000, "INR", "EUR", rates)).toBeCloseTo(90);
    expect(convert(100, "USD", "USD", rates)).toBe(100);
  });
});

describe("translation", () => {
  const ai = vi.fn();
  const says = (translation: string) => Response.json({ choices: [{ message: { content: JSON.stringify({ translation }) } }] });
  beforeEach(() => { ai.mockReset(); vi.stubGlobal("fetch", ai); process.env.AI_API_KEY = "test"; });
  afterEach(() => vi.unstubAllGlobals());

  it("notices a lost, changed or invented number", () => {
    expect(sameNumbers("5 pages for ₹40,000", "₹40000 में 5 पेज")).toBe(true);
    expect(sameNumbers("पाँच पेज चाहिए", "I need 5 pages")).toBe(true);
    expect(sameNumbers("5 pages for ₹40,000", "₹4,000 में 5 पेज")).toBe(false);
    expect(sameNumbers("I will pay 500", "मैं पैसे दूँगा")).toBe(false);
    expect(sameNumbers("I will pay soon", "मैं 2 दिन में पैसे दूँगा")).toBe(false);
  });
  it("asks the second model when a number is wrong", async () => {
    ai.mockResolvedValueOnce(says("6 पेज")).mockResolvedValueOnce(says("5 पेज"));
    expect(await translate("5 pages", "hi")).toBe("5 पेज");
  });
  it("gives an error instead of a wrong translation", async () => {
    ai.mockImplementation(async () => says("6 पेज"));
    await expect(translate("5 pages", "hi")).rejects.toBeInstanceOf(AiUnavailable);
    ai.mockImplementation(async () => Response.json({}, { status: 429 }));
    await expect(translate("5 pages", "hi")).rejects.toBeInstanceOf(AiBusy);
  });
});

describe("chat and ratings in the database", () => {
  const ids = { client: "00000000-0000-4000-8000-000000000001", dev: "00000000-0000-4000-8000-000000000002", other: "00000000-0000-4000-8000-000000000003", project: "00000000-0000-4000-8000-00000000000a" };
  /** chat.sql runs on the database that is live now: the schema as it was before chat. */
  async function database() {
    const db = new PGlite();
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
      create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      grant usage on schema auth, public to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
    const schema = readFileSync("supabase/schema.sql", "utf8"), chat = readFileSync("supabase/chat.sql", "utf8"), more = readFileSync("supabase/more.sql", "utf8");
    const [before, rest] = schema.split("\n-- Chat ---"), [added, last] = rest.split("\n-- More ---");
    expect(last.slice(last.indexOf("-- Ratings after")).trim()).toBe(more.slice(more.indexOf("-- Ratings after"), more.lastIndexOf("commit;")).trim());
    expect(added.slice(added.indexOf("create table")).trim()).toBe(chat.slice(chat.indexOf("create table"), chat.lastIndexOf("commit;")).trim());
    await db.exec(before);
    await db.exec(chat);
    await db.exec(more);
    for (const [id, role] of [[ids.client, "client"], [ids.dev, "developer"], [ids.other, "developer"]]) await db.query("insert into auth.users values ($1, $2)", [id, { role, full_name: role }]);
    await db.query("insert into public.projects (id, client_id, developer_id, title, original_text, public_text, visibility, status) values ($1, $2, $3, 't', 'o', 'p', 'direct', 'requested')", [ids.project, ids.client, ids.dev]);
    return db;
  }
  const seenBy = (db: PGlite, uid: string, role = "authenticated") => db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [uid]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query("select * from public.messages")).rows.length;
  });

  it("keeps messages private, fixed and limited", async () => {
    const db = await database();
    const say = async (words: string) => (await db.query<{ say: boolean }>("select public.say($1, $2, $3)", [ids.project, ids.client, words])).rows[0].say;
    expect(await say("Namaste")).toBe(true);
    const chat = async () => (await db.query<{ chat: { id: string; text: string; translations: object }[] }>("select public.chat($1)", [ids.project])).rows[0].chat;
    const [m] = await chat();
    await db.query("select public.save_translation($1, $2, 'en', 'Hello')", [ids.project, m.id]);
    expect((await chat())[0]).toMatchObject({ text: "Namaste", translations: { en: "Hello" }, authorId: ids.client, name: "client" });
    await expect(db.query("update public.messages set text = 'x'")).rejects.toThrow("cannot be edited");
    expect(await seenBy(db, ids.client)).toBe(1);
    expect(await seenBy(db, ids.dev)).toBe(1);
    expect(await seenBy(db, ids.other)).toBe(0);
    await expect(seenBy(db, "", "anon")).rejects.toThrow("permission denied");
    await expect(db.transaction(async (tx) => { await tx.exec("set local role authenticated"); await tx.query("select public.say($1, $2, 'x')", [ids.project, ids.dev]); })).rejects.toThrow("permission denied");
    for (let i = 1; i < 30; i++) expect(await say("again")).toBe(true);
    expect(await say("too many")).toBe(false);
  }, 20_000);

  it("hides ratings until both have rated, and allows them only after approval", async () => {
    const db = await database();
    const ask = async <T>(sql: string, values: unknown[]) => (await db.query<{ r: T }>(`select ${sql} as r`, values)).rows[0].r;
    const rate = (uid: string, stars: number) => ask<boolean>("public.rate($1, $2, $3, 'ok')", [ids.project, uid, stars]);
    const seen = (uid: string) => ask<object>("public.project_ratings($1, $2)", [ids.project, uid]);
    const list = async () => (await ask<{ id: string; stars: number; ratings: number }[]>("public.developers()", [])).find((d) => d.id === ids.dev)!;
    expect(await rate(ids.client, 5)).toBe(false);
    await db.query("update public.projects set status = 'approved'");
    expect(await rate(ids.other, 1)).toBe(false);
    expect(await rate(ids.client, 4)).toBe(true);
    expect(await rate(ids.client, 1)).toBe(true); // the first one stays
    expect(await seen(ids.dev)).toEqual({ mine: null, theirs: null, waiting: true });
    expect(await list()).toMatchObject({ stars: null, ratings: 0 });
    expect(await rate(ids.dev, 5)).toBe(true);
    expect(await seen(ids.dev)).toEqual({ mine: { stars: 5, note: "ok" }, theirs: { stars: 4, note: "ok" }, waiting: true });
    expect(await list()).toMatchObject({ stars: 4, ratings: 1 });
    await expect(db.query("update public.ratings set stars = 1")).rejects.toThrow("cannot be edited");
  }, 20_000);

  it("keeps a file with its message, and refuses an empty message", async () => {
    const db = await database();
    const send = async (words: string, about: object | null) => (await db.query<{ say_file: boolean }>("select public.say_file($1, $2, gen_random_uuid(), $3, $4)", [ids.project, ids.dev, words, about])).rows[0].say_file;
    expect(await send("", { type: "image/png", name: "logo.png", size: 9 })).toBe(true);
    await expect(send("", null)).rejects.toThrow("messages_text_check");
    const { rows } = await db.query<{ chat: object[] }>("select public.chat($1)", [ids.project]);
    expect(rows[0].chat[0]).toMatchObject({ text: "", file: { type: "image/png", name: "logo.png" } });
  }, 20_000);
});
