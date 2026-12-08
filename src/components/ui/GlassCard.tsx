import React from "react";
import { clsx } from "clsx";

export function GlassCard({
  children,
  className,
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return (
    <div
      className={clsx(
        "glass-panel rounded-2xl",
        hover && "glass-panel-hover",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "violet" | "cyan" | "success" | "warning" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "bg-white/5 text-slate-300 border-white/10",
    violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    cyan: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    success: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    warning: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    danger: "bg-red-500/15 text-red-300 border-red-500/30",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function ScorePill({ score }: { score: number | null | undefined }) {
  if (score === null || score === undefined) {
    return <StatusBadge tone="warning">Pending Score</StatusBadge>;
  }
  const rounded = Math.round(score);
  const tone =
    rounded >= 85
      ? "success"
      : rounded >= 70
        ? "cyan"
        : rounded >= 50
          ? "warning"
          : "danger";
  const desc =
    rounded >= 85
      ? "Strong evidence match"
      : rounded >= 70
        ? "Good evidence match"
        : rounded >= 50
          ? "Partial evidence match"
          : "Limited evidence match";

  return (
    <div className="inline-flex items-center gap-2">
      <StatusBadge tone={tone}>
        <span className="font-mono font-semibold">{rounded}%</span>
        <span className="hidden sm:inline opacity-85">· {desc}</span>
      </StatusBadge>
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-14 rounded-2xl bg-white/[0.04] border border-white/[0.06]"
        />
      ))}
    </div>
  );
}
