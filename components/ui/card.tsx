"use client";

import Link from "next/link";
import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";
import { pressSpring } from "./button";

export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function Card(
  { className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn("rounded-card bg-card p-4 shadow-card", className)}
      {...props}
    />
  );
});

const MotionLink = motion.create(Link);

/** A whole-card press target. Renders a link when `href` is given, otherwise a button. */
export function CardButton({
  href,
  className,
  children,
  ...props
}: Omit<HTMLMotionProps<"button">, "children" | "ref"> & { href?: string; children: ReactNode }) {
  const cls = cn(
    "block w-full rounded-card bg-card p-4 text-left shadow-card outline-none",
    className,
  );
  if (href) {
    return (
      <MotionLink href={href} className={cls} whileTap={{ scale: 0.98 }} transition={pressSpring}>
        {children}
      </MotionLink>
    );
  }
  return (
    <motion.button
      type="button"
      className={cls}
      whileTap={{ scale: 0.98 }}
      transition={pressSpring}
      {...props}
    >
      {children}
    </motion.button>
  );
}
