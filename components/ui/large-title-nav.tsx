"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * iOS large-title navigation. The compact bar is sticky and translucent; the large title
 * scrolls away with the page and the compact title fades in as it disappears.
 */
export function LargeTitleNav({
  title,
  subtitle,
  back,
  right,
  children,
  large = true,
  containerClassName = "max-w-[1120px]",
}: {
  title: string;
  subtitle?: string;
  back?: { href: string; label?: string };
  right?: ReactNode;
  /** Content under the large title (search field, segmented control...) */
  children?: ReactNode;
  large?: boolean;
  containerClassName?: string;
}) {
  const { scrollY } = useScroll();
  const bgOpacity = useTransform(scrollY, [0, 28], [0, 1]);
  const titleOpacity = useTransform(scrollY, [large ? 34 : 0, large ? 58 : 1], [0, 1]);

  return (
    <>
      <div className="sticky top-0 z-30 pt-safe">
        <motion.div
          aria-hidden
          style={{ opacity: bgOpacity }}
          className="glass absolute inset-0 border-b border-separator"
        />
        <div className={cn("gutter relative mx-auto flex h-11 w-full items-center", containerClassName)}>
          <div className="flex min-w-0 flex-1 items-center justify-start">
            {back && (
              <Link
                href={back.href}
                className="-ml-2.5 inline-flex h-11 items-center gap-0.5 rounded-full pr-2 text-body text-primary-ink outline-none"
              >
                <ChevronLeft className="size-7" strokeWidth={2.25} aria-hidden />
                <span className="-ml-0.5">{back.label ?? "Back"}</span>
              </Link>
            )}
          </div>
          <motion.h1
            style={{ opacity: titleOpacity }}
            className="pointer-events-none max-w-[50%] truncate text-headline"
          >
            {title}
          </motion.h1>
          <div className="-mr-2 flex min-w-0 flex-1 items-center justify-end gap-1">{right}</div>
        </div>
      </div>
      {large && (
        <div className={cn("gutter mx-auto w-full pb-3 pt-1", containerClassName)}>
          <h1 className="text-large-title text-label">{title}</h1>
          {subtitle && <p className="mt-0.5 text-callout text-label-2">{subtitle}</p>}
          {children && <div className="mt-3">{children}</div>}
        </div>
      )}
    </>
  );
}
