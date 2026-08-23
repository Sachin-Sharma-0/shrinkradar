"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface InfoTooltipProps {
  content: ReactNode;
  className?: string;
}

export function InfoTooltip({ content, className }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="More info"
        className={cn(
          "inline-flex items-center justify-center w-4 h-4 rounded-full",
          "border border-muted-foreground/40 text-muted-foreground text-[10px] font-bold",
          "hover:border-foreground/60 hover:text-foreground transition-colors",
          "focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-foreground/30",
          className
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 px-3 py-2 rounded-md text-xs leading-relaxed"
        >
          <span className="block bg-muted text-muted-foreground border border-muted-foreground/20 rounded-md px-3 py-2 shadow-lg">
            {content}
          </span>
        </span>
      )}
    </span>
  );
}
