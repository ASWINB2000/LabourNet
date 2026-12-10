import { cn, formatIndian } from "@/lib/utils";

const sizes = {
  sm: { main: "text-callout font-semibold", unit: "text-footnote" },
  md: { main: "text-headline", unit: "text-footnote" },
  lg: { main: "text-title-2", unit: "text-subhead" },
  xl: { main: "text-title-1", unit: "text-callout" },
};

/** Rupee amount with Indian digit grouping (12,34,567). */
export function PriceText({
  amount,
  unit,
  size = "md",
  tone = "default",
  className,
}: {
  amount: number;
  unit?: string;
  size?: keyof typeof sizes;
  tone?: "default" | "teal" | "primary";
  className?: string;
}) {
  const s = sizes[size];
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 tabular-nums",
        tone === "teal" && "text-teal-ink",
        tone === "primary" && "text-primary-ink",
        className,
      )}
    >
      <span className={cn(s.main, "font-bold")}>₹{formatIndian(amount)}</span>
      {unit && <span className={cn(s.unit, "font-medium text-label-2")}>{unit}</span>}
    </span>
  );
}
