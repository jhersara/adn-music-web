"use client";

import { useId } from "react";

export const inputClass = "h-10 w-full rounded-xl border border-line-strong bg-surface px-3 text-sm focus:border-paper focus:outline-none";

export function TextField({ label, name, type = "text", defaultValue, required, step, min, hint, className = "" }: {
  label: string;
  name: string;
  type?: string;
  defaultValue?: string | number;
  required?: boolean;
  step?: string;
  min?: number;
  hint?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`grid gap-1 ${className}`}>
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} step={step} min={min} aria-describedby={hint ? `${id}-hint` : undefined} className={inputClass} />
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-2">{hint}</p>}
    </div>
  );
}
