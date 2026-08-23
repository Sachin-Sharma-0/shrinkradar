"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface ShrinkScoreBadgeProps {
  score: number | null;
  size?: "small" | "medium" | "large";
}

export function ShrinkScoreBadge({ score, size = "medium" }: ShrinkScoreBadgeProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsMounted(true), 100);
    return () => clearTimeout(timeout);
  }, []);

  const scoreClass =
    score === null || score === 0
      ? "bg-ink-muted/20 text-ink-muted"
      : score > 0
      ? "bg-stamp-red/20 text-stamp-red"
      : "bg-stamp-green/20 text-stamp-green";

  const sizeClasses = {
    small: "w-12 h-6 text-xs",
    medium: "w-20 h-10 text-base",
    large: "w-32 h-16 text-2xl",
  };

  const formattedScore =
    score === null ? "N/A" : `${score > 0 ? "+" : ""}${score.toFixed(1)}%`;

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full font-data font-bold transform -rotate-2 transition-all duration-300",
        "border-2 border-current",
        "shadow-[2px_2px_0_0_currentColor,4px_4px_0_0_rgba(0,0,0,0.1)]",
        scoreClass,
        sizeClasses[size],
        isMounted
          ? "animate-stamp-thump"
          : "opacity-0 scale-110 -rotate-6"
      )}
      style={{
        textShadow: "1px 1px 0 rgba(0,0,0,0.1)",
      }}
    >
      {formattedScore}
    </div>
  );
}