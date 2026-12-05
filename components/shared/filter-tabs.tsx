"use client";

import { cn } from "@/lib/utils";

export function FilterTabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("bg-muted flex flex-wrap items-center gap-1 rounded-lg p-1", className)}
    >
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
            value === o.value && "bg-card text-foreground shadow-xs",
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className="bg-background/70 rounded px-1 text-[11px] tabular-nums">
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
