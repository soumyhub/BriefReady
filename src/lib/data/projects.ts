"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { isCode, type ErrorCode } from "../errors";
import type { Project } from "../project/engine";
import type { Locale } from "../review/types";

/** The only file that talks to our project routes. */
type Reply<T> = { data: T; error?: undefined } | { data?: undefined; error: ErrorCode };

async function call<T>(path: string, method = "GET", body?: object): Promise<Reply<T>> {
  try {
    const response = await fetch(path, { method, headers: body && { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const data = await response.json();
    return response.ok ? { data } : { error: isCode(data?.error?.code) ? data.error.code : "FAILED" };
  } catch {
    return { error: "FAILED" };
  }
}

type ProjectReply = Promise<Reply<{ project: Project }>>;
const at = (id: string, rest = "") => `/api/projects/${id}${rest}`;
export const createProject = (body: { title: string; text: string; locale: Locale; developerId: string | null }): ProjectReply => call("/api/projects", "POST", body);
export const claimPost = (id: string): ProjectReply => call(at(id, "/claim"), "POST");
export const sendQuestions = (id: string, questions: { id: string; text: string }[]): ProjectReply => call(at(id, "/questions/send"), "POST", { questions });
export const reply = (id: string, questionId: string, text: string, locale: Locale): ProjectReply => call(at(id, `/questions/${questionId}/reply`), "POST", { text, locale });
export const editPoint = (id: string, pointId: string, value: string, locale: Locale): ProjectReply => call(at(id, `/points/${pointId}`), "PATCH", { value, locale });
export const approve = (id: string, version: number): ProjectReply => call(at(id, "/approve"), "POST", { version });

const EVERY_MS = 10_000;

/**
 * Reads one address, and reads it again every ten seconds and when the tab comes back, so both sides see each other's work.
 * A null path waits. An answer that started before a newer change is thrown away.
 */
export function useRemote<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ErrorCode }>({ path: null });
  const turn = useRef(0);

  const set = useCallback((data: T) => { turn.current++; setState({ path, data }); }, [path]);
  const refresh = useCallback(async () => {
    if (!path) return;
    const mine = ++turn.current;
    const { data, error } = await call<T>(path);
    if (mine !== turn.current) return;
    setState((old) => {
      const before = old.path === path ? old.data : undefined;
      // A short network problem keeps the last good copy on screen
      if (error) return { path, data: error === "FAILED" ? before : undefined, error };
      return before && !old.error && JSON.stringify(before) === JSON.stringify(data) ? old : { path, data };
    });
  }, [path]);

  useEffect(() => {
    void refresh();
    const look = () => { if (!document.hidden) void refresh(); };
    const timer = setInterval(look, EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { turn.current++; clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [refresh]);

  const fresh = state.path === path ? state : { data: undefined, error: undefined };
  return { data: fresh.data, error: fresh.error, set, refresh };
}
