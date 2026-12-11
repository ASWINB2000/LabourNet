"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "prefix" | "size"> & {
  label?: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
  hint?: ReactNode;
  error?: string;
  multiline?: boolean;
  rows?: number;
};

export const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, prefix, suffix, hint, error, multiline, rows = 3, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const describedBy = error || hint ? `${fid}-desc` : undefined;
  const shell = cn(
    "flex w-full rounded-[12px] bg-card text-body text-label ring-1 ring-inset transition-shadow",
    "focus-within:ring-2 focus-within:ring-primary",
    error ? "ring-danger" : "ring-separator",
  );
  return (
    <div className={cn("w-full", className)}>
      {label && (
        <label htmlFor={fid} className="mb-1.5 block px-1 text-footnote font-medium text-label-2">
          {label}
        </label>
      )}
      <div className={cn(shell, multiline ? "items-start" : "h-[52px] items-center")}>
        {prefix && (
          <span className="flex h-full select-none items-center border-r border-separator pl-4 pr-3 text-body font-medium text-label-2">
            {prefix}
          </span>
        )}
        {multiline ? (
          <textarea
            id={fid}
            rows={rows}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            className="min-h-[88px] w-full resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
            {...(rest as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
          />
        ) : (
          <input
            id={fid}
            ref={ref}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            className="h-full min-w-0 flex-1 bg-transparent px-4 text-[17px] outline-none placeholder:text-label-3"
            {...rest}
          />
        )}
        {suffix && (
          <span className="select-none pr-4 text-callout text-label-2">{suffix}</span>
        )}
      </div>
      {(error || hint) && (
        <p
          id={describedBy}
          className={cn("mt-1.5 px-1 text-footnote", error ? "text-danger-ink" : "text-label-2")}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
});
