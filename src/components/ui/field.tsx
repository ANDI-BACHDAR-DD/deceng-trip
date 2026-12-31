import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const box = "h-12 w-full min-w-0 rounded-xl border border-line-strong bg-well px-3.5 text-[16px] font-semibold text-ink outline-none placeholder:font-normal placeholder:text-faint focus-visible:border-sky-ink aria-invalid:border-rose";

/** A box with its name above and, when something is wrong, the reason below. */
export function Field({ id, label, wrong, className, children }: { id: string; label: ReactNode; wrong?: string | null; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-muted">{label}</label>
      {children}
      {wrong ? <p id={`${id}-wrong`} role="alert" className="mt-1.5 text-[13px] font-semibold text-rose-ink">{wrong}</p> : null}
    </div>
  );
}
type InputProps = Omit<ComponentProps<"input">, "id"> & { id: string; label: ReactNode; wrong?: string | null; outer?: string };
export function Input({ id, label, wrong, outer, className, ...props }: InputProps) {
  return <Field id={id} label={label} wrong={wrong ?? null} {...(outer ? { className: outer } : {})}><input id={id} className={cn(box, className)} autoComplete="off" aria-invalid={wrong ? true : undefined} aria-describedby={wrong ? `${id}-wrong` : undefined} {...props} /></Field>;
}
export function Select({ id, label, outer, className, children, ...props }: Omit<ComponentProps<"select">, "id"> & { id: string; label: ReactNode; outer?: string }) {
  return <Field id={id} label={label} {...(outer ? { className: outer } : {})}><select id={id} className={cn(box, "[&>option]:bg-solid [&>optgroup]:bg-solid", className)} {...props}>{children}</select></Field>;
}
export function Area({ id, label, outer, className, ...props }: Omit<ComponentProps<"textarea">, "id"> & { id: string; label: ReactNode; outer?: string }) {
  return <Field id={id} label={label} {...(outer ? { className: outer } : {})}><textarea id={id} className={cn(box, "h-auto min-h-24 py-3 font-medium leading-relaxed", className)} {...props} /></Field>;
}
