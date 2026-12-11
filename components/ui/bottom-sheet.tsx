"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsDesktop, useViewportHeight } from "@/lib/hooks";
import { IconButton } from "./button";

export type SheetSnap = "peek" | "half" | "full";

const spring = { type: "spring", stiffness: 300, damping: 30 } as const;

interface BottomSheetProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  /** Hide the visible title (still read by screen readers) */
  hideTitle?: boolean;
  snaps?: SheetSnap[];
  defaultSnap?: SheetSnap;
  /** Modal sheets have a backdrop and can be dragged away. Non-modal sheets persist (map pattern). */
  modal?: boolean;
  peekHeight?: number;
  /** Space reserved below a non-modal sheet (tab bar) */
  bottomOffset?: number;
  /** How the sheet presents at >= 1024px */
  desktop?: "modal" | "side" | "panel";
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * iOS-style bottom sheet. Phone: drag handle with peek / half / full snap points and
 * drag-to-dismiss. Desktop: centered modal, right side panel, or floating left panel.
 */
export function BottomSheet(props: BottomSheetProps) {
  const desktop = useIsDesktop();
  const { modal = true } = props;
  if (desktop) return <DesktopSheet {...props} />;
  return modal ? <ModalMobileSheet {...props} /> : <PersistentMobileSheet {...props} />;
}

/* ---------------------------------------------------------------- */

function useSheetHeights(peekHeight: number, bottomOffset: number) {
  const vh = useViewportHeight();
  const avail = vh - bottomOffset;
  return {
    peek: peekHeight,
    half: Math.round(avail * 0.52),
    full: Math.round(avail - 48),
  } satisfies Record<SheetSnap, number>;
}

function SheetInner({
  heights,
  snaps,
  defaultSnap,
  dismissible,
  onDismiss,
  title,
  hideTitle,
  header,
  footer,
  children,
  titleAs,
}: {
  heights: Record<SheetSnap, number>;
  snaps: SheetSnap[];
  defaultSnap: SheetSnap;
  dismissible: boolean;
  onDismiss?: () => void;
  title: string;
  hideTitle?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  titleAs: "dialog" | "plain";
}) {
  const [snap, setSnap] = useState<SheetSnap>(defaultSnap);
  const h = useMotionValue(heights[defaultSnap]);
  const startH = useRef(0);
  const settle = (to: SheetSnap) => {
    setSnap(to);
    animate(h, heights[to], spring);
  };
  // Viewport height changed (rotation, URL bar): jump to the new height of the current snap.
  const target = heights[snap];
  useEffect(() => {
    h.set(target);
  }, [h, target]);

  const sortedSnaps = [...snaps].sort((a, b) => heights[a] - heights[b]);
  const lowest = heights[sortedSnaps[0]];

  const TitleTag = titleAs === "dialog" ? Dialog.Title : "h2";

  return (
    <motion.div
      style={{ height: h }}
      className="flex w-full flex-col overflow-hidden rounded-t-sheet bg-elevated shadow-sheet ring-1 ring-black/5 dark:ring-white/10"
    >
      <motion.div
        onPanStart={() => {
          startH.current = h.get();
        }}
        onPan={(_, info) => {
          const next = startH.current - info.offset.y;
          h.set(Math.max(dismissible ? 0 : lowest, Math.min(heights.full + 8, next)));
        }}
        onPanEnd={(_, info) => {
          const projected = h.get() - info.velocity.y * 0.18;
          if (dismissible && projected < lowest * 0.7) {
            onDismiss?.();
            return;
          }
          const nearest = sortedSnaps.reduce((best, s) =>
            Math.abs(heights[s] - projected) < Math.abs(heights[best] - projected) ? s : best,
          );
          settle(nearest);
        }}
        className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
      >
        <div className="flex h-6 items-center justify-center" aria-hidden>
          <span className="h-[5px] w-9 rounded-full bg-label-3" />
        </div>
        <div className={cn("gutter flex items-center justify-between gap-3 pb-2", hideTitle && "sr-only")}>
          <TitleTag className="min-w-0 flex-1 truncate text-title-3 text-label">{title}</TitleTag>
          {dismissible && (
            <IconButton label="Close" tone="gray" className="-mr-2 size-8" onClick={onDismiss}>
              <X className="size-4" aria-hidden />
            </IconButton>
          )}
        </div>
        {header}
      </motion.div>
      <div
        className={cn(
          "min-h-0 flex-1 overscroll-contain",
          snap === "peek" ? "overflow-hidden" : "overflow-y-auto",
        )}
      >
        {children}
      </div>
      {footer && (
        <div className="shrink-0 border-t border-separator bg-elevated px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          {footer}
        </div>
      )}
    </motion.div>
  );
}

function ModalMobileSheet({
  open,
  onOpenChange,
  title,
  hideTitle,
  snaps = ["half", "full"],
  defaultSnap,
  peekHeight = 132,
  header,
  footer,
  children,
}: BottomSheetProps) {
  const heights = useSheetHeights(peekHeight, 0);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-[var(--scrim)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className="fixed inset-x-0 bottom-0 z-50 flex justify-center outline-none"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={spring}
              >
                <div className="w-full max-w-xl">
                  <SheetInner
                    heights={heights}
                    snaps={snaps}
                    defaultSnap={defaultSnap ?? snaps[snaps.length - 1]}
                    dismissible
                    onDismiss={() => onOpenChange?.(false)}
                    title={title}
                    hideTitle={hideTitle}
                    header={header}
                    footer={footer}
                    titleAs="dialog"
                  >
                    {children}
                  </SheetInner>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function PersistentMobileSheet({
  open,
  title,
  hideTitle,
  snaps = ["peek", "half", "full"],
  defaultSnap = "peek",
  peekHeight = 132,
  bottomOffset = 0,
  header,
  footer,
  children,
}: BottomSheetProps) {
  const heights = useSheetHeights(peekHeight, bottomOffset);
  if (!open) return null;
  return (
    <motion.section
      aria-label={title}
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      transition={spring}
      className="fixed inset-x-0 z-30 flex justify-center"
      style={{ bottom: bottomOffset ? `calc(${bottomOffset}px + env(safe-area-inset-bottom))` : 0 }}
    >
      <div className="w-full max-w-xl">
        <SheetInner
          heights={heights}
          snaps={snaps}
          defaultSnap={defaultSnap}
          dismissible={false}
          title={title}
          hideTitle={hideTitle}
          header={header}
          footer={footer}
          titleAs="plain"
        >
          {children}
        </SheetInner>
      </div>
    </motion.section>
  );
}

/* ---------------------------------------------------------------- */

function DesktopSheet({
  open,
  onOpenChange,
  title,
  hideTitle,
  modal = true,
  desktop = "modal",
  header,
  footer,
  children,
  className,
}: BottomSheetProps) {
  const body = (Title: typeof Dialog.Title | "h2") => (
    <>
      <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-3 pt-5">
        <Title className={cn("min-w-0 flex-1 truncate text-title-2 text-label", hideTitle && "sr-only")}>
          {title}
        </Title>
        {modal && (
          <IconButton label="Close" tone="gray" className="size-8" onClick={() => onOpenChange?.(false)}>
            <X className="size-4" aria-hidden />
          </IconButton>
        )}
      </div>
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="shrink-0 border-t border-separator bg-elevated px-6 py-4">{footer}</div>}
    </>
  );

  if (!modal) {
    // floating left panel over a map
    return open ? (
      <motion.section
        aria-label={title}
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={spring}
        className={cn(
          "fixed bottom-4 left-[calc(var(--sidebar-w)+16px)] top-4 z-30 flex w-[400px] flex-col overflow-hidden rounded-sheet bg-elevated shadow-float ring-1 ring-black/5 dark:ring-white/10",
          className,
        )}
      >
        {body("h2")}
      </motion.section>
    ) : null;
  }

  const side = desktop === "side";
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-[var(--scrim)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <div
              className={cn(
                "pointer-events-none fixed inset-0 z-50 flex",
                side ? "justify-end" : "items-center justify-center p-6",
              )}
            >
              <Dialog.Content asChild forceMount aria-describedby={undefined}>
                <motion.div
                  initial={side ? { x: "100%" } : { opacity: 0, scale: 0.96, y: 12 }}
                  animate={side ? { x: 0 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={side ? { x: "100%" } : { opacity: 0, scale: 0.97 }}
                  transition={spring}
                  className={cn(
                    "pointer-events-auto flex flex-col overflow-hidden bg-elevated shadow-float outline-none ring-1 ring-black/5 dark:ring-white/10",
                    side
                      ? "h-full w-[460px] rounded-l-sheet"
                      : "max-h-[86vh] w-[560px] max-w-full rounded-sheet",
                    className,
                  )}
                >
                  {body(Dialog.Title)}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
