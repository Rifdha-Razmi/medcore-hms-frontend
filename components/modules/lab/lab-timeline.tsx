import { Check } from "lucide-react";
import { LAB_STATUS } from "@/constants/status";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LabOrder } from "@/types";

const STEPS = ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "RESULT_UPLOADED", "APPROVED"] as const;

/** Lab workflow stepper (PRD §7.5 — 5 steps). */
export function LabTimeline({ order }: { order: LabOrder }) {
  const reached = new Map(order.timeline.map((t) => [t.status, t]));
  const currentIdx = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  return (
    <ol className="grid grid-cols-5 gap-1">
      {STEPS.map((s, i) => {
        const done = reached.has(s) && (i <= currentIdx || order.status === "APPROVED");
        const entry = reached.get(s);
        return (
          <li key={s} className="min-w-0">
            <div className={cn("h-1 rounded-full", done ? "bg-primary" : "bg-muted")} />
            <div className="mt-1.5 flex items-center gap-1">
              {done && <Check className="text-primary size-3 shrink-0" />}
              <p
                className={cn("truncate text-[11px] font-medium", !done && "text-muted-foreground")}
              >
                {LAB_STATUS[s].label}
              </p>
            </div>
            {entry && (
              <p className="text-muted-foreground truncate text-[10px]">
                {formatDateTime(entry.at)}
              </p>
            )}
          </li>
        );
      })}
      {order.status === "REJECTED" && (
        <li className="bg-critical/10 text-critical col-span-5 mt-1 rounded px-2 py-1 text-xs">
          Returned for correction: {order.reviewRemarks}
        </li>
      )}
    </ol>
  );
}
