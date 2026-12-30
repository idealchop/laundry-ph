"use client";

import { cn } from "@river-apps/ui";
import { LEFTCORNER_PATH, RIGHTCORNER_PATH, SMILE_PATH, UNDERLINE_PATH } from "@/components/shell/river-logo-paths";

const PATHS = [SMILE_PATH, UNDERLINE_PATH, LEFTCORNER_PATH, RIGHTCORNER_PATH];

const SIZE_CLASS = {
  xs: "h-7 w-7",
  sm: "h-10 w-10",
  md: "h-12 w-12",
} as const;

const MARK_CLASS = {
  xs: "h-3 w-5",
  sm: "h-4 w-7",
  md: "h-5 w-8",
} as const;

/** River smile mark in a dark charcoal avatar — shown for River App customers only. */
export function RiverCustomerBadge({
  className,
  size = "sm",
  shape = "circle",
}: {
  className?: string;
  size?: keyof typeof SIZE_CLASS;
  shape?: "circle" | "rounded";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-slate-900",
        shape === "rounded" ? "rounded-xl" : "rounded-full",
        SIZE_CLASS[size],
        className,
      )}
      aria-label="River App customer"
      title="River App customer"
      data-testid="river-customer-badge"
    >
      <svg viewBox="-10 -6 472 256" fill="#fff" aria-hidden className={MARK_CLASS[size]}>
        {PATHS.map((d) => <path key={d} d={d} />)}
      </svg>
    </span>
  );
}
