"use client";

import Link from "next/link";
import { forwardRef, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "filled" | "tinted" | "gray" | "plain" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

const MotionLink = motion.create(Link);

export const pressSpring = { type: "spring", stiffness: 400, damping: 30 } as const;

const variants: Record<ButtonVariant, string> = {
  filled: "bg-primary text-on-primary hover:bg-primary-pressed shadow-[0_1px_2px_rgba(0,0,0,0.12)]",
  tinted: "bg-primary-tint text-primary-ink",
  gray: "bg-fill text-label",
  plain: "bg-transparent text-primary-ink",
  destructive: "bg-danger/12 text-danger-ink",
};
const sizes: Record<ButtonSize, string> = {
  sm: "h-11 min-w-11 px-4 text-subhead font-semibold rounded-[12px]",
  md: "h-[52px] min-w-[52px] px-5 text-headline rounded-[14px]",
  lg: "h-14 min-w-14 px-6 text-headline rounded-[16px]",
};

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children" | "ref"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  href?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "filled",
    size = "md",
    fullWidth,
    loading,
    href,
    leading,
    trailing,
    className,
    disabled,
    children,
    type = "button",
    ...rest
  },
  ref,
) {
  const cls = cn(
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-colors outline-none",
    "disabled:opacity-40 disabled:pointer-events-none aria-disabled:opacity-40",
    variants[variant],
    sizes[size],
    fullWidth && "w-full",
    className,
  );
  const inner = (
    <>
      {loading ? <Loader2 className="size-5 ln-spin" aria-hidden /> : leading}
      <span className={cn("inline-flex items-center gap-2", loading && "opacity-70")}>{children}</span>
      {!loading && trailing}
    </>
  );

  if (href) {
    return (
      <MotionLink
        href={href}
        className={cls}
        whileTap={{ scale: 0.98 }}
        transition={pressSpring}
        aria-disabled={disabled || loading || undefined}
      >
        {inner}
      </MotionLink>
    );
  }
  return (
    <motion.button
      ref={ref}
      type={type}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      whileTap={{ scale: 0.98 }}
      transition={pressSpring}
      {...rest}
    >
      {inner}
    </motion.button>
  );
});

/** Round 44px icon button for nav bars. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<HTMLMotionProps<"button">, "children" | "ref"> & {
    label: string;
    children: ReactNode;
    tone?: "plain" | "gray";
  }
>(function IconButton({ label, children, className, tone = "plain", type = "button", ...rest }, ref) {
  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label}
      whileTap={{ scale: 0.92 }}
      transition={pressSpring}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full text-primary-ink outline-none",
        tone === "gray" && "bg-fill text-label",
        className,
      )}
      {...rest}
    >
      {children}
    </motion.button>
  );
});
