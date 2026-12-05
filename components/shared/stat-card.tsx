"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  delta,
  hint,
  tone = "default",
  loading,
  index = 0,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  delta?: number;
  hint?: React.ReactNode;
  tone?: "default" | "success" | "warning" | "critical" | "info";
  loading?: boolean;
  index?: number;
}) {
  const toneClass = {
    default: "bg-primary/10 text-primary",
    success: "bg-success/12 text-success",
    warning: "bg-warning/15 text-[oklch(0.5_0.12_65)] dark:text-warning",
    critical: "bg-critical/10 text-critical",
    info: "bg-info/10 text-info",
  }[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.04 }}
      className="bg-card rounded-lg border p-4 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs font-medium">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-24" />
          ) : (
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
          )}
        </div>
        {Icon && (
          <span
            className={cn("flex size-9 shrink-0 items-center justify-center rounded-md", toneClass)}
          >
            <Icon className="size-[18px]" />
          </span>
        )}
      </div>
      {(delta !== undefined || hint) && !loading && (
        <div className="text-muted-foreground mt-2 flex items-center gap-2 text-xs">
          {delta !== undefined && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium",
                delta >= 0 ? "text-success" : "text-critical",
              )}
            >
              {delta >= 0 ? (
                <ArrowUpRight className="size-3.5" />
              ) : (
                <ArrowDownRight className="size-3.5" />
              )}
              {Math.abs(delta)}%
            </span>
          )}
          {hint}
        </div>
      )}
    </motion.div>
  );
}
