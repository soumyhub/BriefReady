import type { InputHTMLAttributes } from "react";

export function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="grid gap-1.5 font-semibold">{label}<input className="field hint min-h-[52px] low:min-h-[44px] font-normal" {...input} /></label>;
}
