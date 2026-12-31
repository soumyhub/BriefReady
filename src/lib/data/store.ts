"use client";
import { useSyncExternalStore } from "react";

/** A small value kept in browser storage. It is undefined until the page has loaded in the browser. */
export function createStore<T>(key: string, storage: () => Storage, empty: T) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const read = () => {
    if (value === undefined) {
      try { value = { ...empty, ...JSON.parse(storage().getItem(key) ?? "{}") }; } catch { value = empty; }
    }
    return value as T;
  };
  const set = (next: T) => {
    value = next;
    // Private windows can refuse storage. The page still works until it is closed.
    try { storage().setItem(key, JSON.stringify(next)); } catch { /* kept in memory only */ }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    const other = (e: StorageEvent) => { if (e.key === key) { value = undefined; l(); } };
    listeners.add(l);
    window.addEventListener("storage", other);
    return () => { listeners.delete(l); window.removeEventListener("storage", other); };
  };
  return { read, set, use: () => useSyncExternalStore<T | undefined>(subscribe, read, () => undefined) };
}
