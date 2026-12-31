"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A native dialog: the browser keeps the keyboard inside it and closes it with Escape. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`dialog card ${wide ? "max-w-[720px]" : "max-w-[520px]"}`}>
      <div className="max-h-[86svh] overflow-y-auto p-6 desk:p-8"><h2 className="text-[30px]">{title}</h2>{children}</div>
    </dialog>
  );
}
