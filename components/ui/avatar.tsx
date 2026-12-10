import { cn } from "@/lib/utils";

const palette = [
  ["#C2410C", "#FDBA74"],
  ["#0F766E", "#99F6E4"],
  ["#1D4ED8", "#BFDBFE"],
  ["#7E22CE", "#E9D5FF"],
  ["#BE123C", "#FECDD3"],
  ["#4D7C0F", "#D9F99D"],
  ["#A16207", "#FDE68A"],
  ["#0E7490", "#A5F3FC"],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(name: string) {
  const parts = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const sizes = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-caption",
  md: "size-11 text-subhead",
  lg: "size-14 text-title-3",
  xl: "size-20 text-title-1",
};
export type AvatarSize = keyof typeof sizes;

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: AvatarSize;
  className?: string;
}) {
  const [fg, bg] = palette[hash(name) % palette.length];
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-normal",
        sizes[size],
        className,
      )}
      style={{ background: bg, color: fg }}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({
  names,
  max = 4,
  size = "sm",
  className,
}: {
  names: string[];
  max?: number;
  size?: AvatarSize;
  className?: string;
}) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className={cn("inline-flex items-center", className)} aria-label={`${names.length} crew members`}>
      {shown.map((n, i) => (
        <Avatar
          key={n + i}
          name={n}
          size={size}
          className={cn("ring-2 ring-card", i > 0 && "-ml-2")}
        />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            "-ml-2 inline-flex items-center justify-center rounded-full bg-fill-strong font-semibold text-label-2 ring-2 ring-card",
            sizes[size],
          )}
        >
          +{extra}
        </span>
      )}
    </span>
  );
}
