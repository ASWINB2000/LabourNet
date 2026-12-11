import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/logo";

/** Centred single-column chrome shared by the sign-in, role and onboarding screens. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="relative min-h-dvh overflow-hidden px-safe pb-safe">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_at_50%_-10%,var(--primary-tint),transparent_70%)]"
      />
      <div className={`relative mx-auto w-full px-5 pb-10 pt-[max(40px,env(safe-area-inset-top))] sm:px-8 ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <LogoMark size={56} className="drop-shadow-[0_8px_20px_rgba(194,65,12,0.3)]" />
        <h1 className="mt-6 text-large-title text-label">{title}</h1>
        {subtitle && <p className="mt-2 text-body text-label-2">{subtitle}</p>}
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 text-center text-footnote text-label-2">{footer}</div>}
      </div>
    </main>
  );
}
