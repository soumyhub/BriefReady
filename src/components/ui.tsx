"use client";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { WINDOWS, fieldStatus } from "@/lib/review/fields";
import type { Point, Status } from "@/lib/review/types";

const ARCH = "M3 38V17C3 9 9 8 15 2C21 8 27 9 27 17V38z";

/** Window sign: lit and open, half open, or shut. The status word is always written next to it. */
export function Sign({ status, width = 26 }: { status: Status; width?: number }) {
  return (
    <svg width={width} height={width * 1.36} viewBox="0 0 30 41" aria-hidden="true" className="block flex-none">
      <path d={ARCH} fill={status === "confirmed" ? "#FFC23D" : "#2C1330"} />
      {status === "confirmed" ? (
        <><circle cx="15" cy="20" r="4.2" fill="#FFF6D6" /><path d="M15 4v12" stroke="#A65B10" strokeWidth="1.4" /></>
      ) : (
        <>
          <path d="M3 38V17C3 9 9 8 15 2V38z" fill="#127A86" />
          {status === "missing" && <><path d="M27 38V17C27 9 21 8 15 2V38z" fill="#127A86" /><path d="M15 3V38" stroke="#0A4650" strokeWidth="1.6" /></>}
          <path d={`M6 20h6M6 25h6M6 30h6${status === "missing" ? "M18 20h6M18 25h6M18 30h6" : ""}`} stroke="#0A4650" strokeWidth="2" />
        </>
      )}
      <path d={ARCH} fill="none" stroke="#C4593F" strokeWidth="2.6" />
      <path d="M0 39.4h30" stroke="#C4593F" strokeWidth="3" />
    </svg>
  );
}

export const TONE: Record<Status, string> = { confirmed: "text-ok", unclear: "text-unclear", missing: "text-missing" };

export function StatusWord({ status }: { status: Status }) {
  const t = useTranslations("status");
  return <b className={`${TONE[status]} whitespace-nowrap`}>{t(status)}</b>;
}

/** The seven windows as small signs, with one sentence for screen readers. */
export function Signs({ points, width = 26 }: { points: Point[]; width?: number }) {
  const t = useTranslations();
  const all = WINDOWS.map((k) => ({ k, s: fieldStatus(points, k) }));
  return (
    <div role="img" aria-label={all.map(({ k, s }) => `${t(`field.${k}`)}: ${t(`status.${s}`)}`).join(", ")} className="flex gap-[7px]">
      {all.map(({ k, s }) => <Sign key={k} status={s} width={width} />)}
    </div>
  );
}

export function CopyButton({ text, children, className = "btn" }: { text: () => string; children: ReactNode; className?: string }) {
  const t = useTranslations("brief");
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      await navigator.clipboard.writeText(text());
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    }}><span aria-live="polite">{done ? t("copied") : children}</span></button>
  );
}

/** Tabs that follow the arrow keys. */
export function Tabs<T extends string>({ items, value, onChange, label, className = "" }: { items: { id: T; label: string; phoneOnly?: boolean }[]; value: T; onChange: (id: T) => void; label: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={`flex gap-6 overflow-x-auto ${className}`} onKeyDown={(e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")].filter((b) => b.offsetParent);
      const next = tabs[(tabs.indexOf(document.activeElement as HTMLElement) + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    }}>
      {items.map((i) => (
        <button key={i.id} type="button" role="tab" aria-selected={i.id === value} tabIndex={i.id === value ? 0 : -1} onClick={() => onChange(i.id)} className={`tab ${i.phoneOnly ? "desk:hidden" : ""}`}>{i.label}</button>
      ))}
    </div>
  );
}
