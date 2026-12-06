"use client";

import type { ParticipationLevel } from "@/lib/partnership";

const LEVEL_STYLES: Record<
  ParticipationLevel,
  { wrapper: string; dot: string }
> = {
  green: {
    wrapper:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    dot: "bg-emerald-400",
  },
  yellow: {
    wrapper:
      "border-amber-400/35 bg-amber-400/10 text-amber-200",
    dot: "bg-amber-400",
  },
  red: {
    wrapper:
      "border-rose-500/30 bg-rose-500/10 text-rose-200",
    dot: "bg-rose-400",
  },
};

const LIGHT_LEVEL_STYLES: Record<
  ParticipationLevel,
  { wrapper: string; dot: string }
> = {
  green: {
    wrapper:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
    dot: "bg-emerald-500",
  },
  yellow: {
    wrapper:
      "border-amber-200 bg-amber-50 text-amber-800",
    dot: "bg-amber-500",
  },
  red: {
    wrapper:
      "border-rose-200 bg-rose-50 text-rose-700",
    dot: "bg-rose-500",
  },
};

export function ParticipationBadge({
  level,
  label,
  variant = "dark",
}: {
  level: ParticipationLevel;
  label: string;
  variant?: "dark" | "light";
}) {
  const styles =
    variant === "light" ? LIGHT_LEVEL_STYLES[level] : LEVEL_STYLES[level];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${styles.wrapper}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
      {label}
    </span>
  );
}
