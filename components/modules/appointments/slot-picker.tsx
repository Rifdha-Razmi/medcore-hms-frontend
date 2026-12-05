"use client";

import { format, parseISO } from "date-fns";
import { CalendarX } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useSlots } from "@/services/admin";
import { cn } from "@/lib/utils";

export function SlotPicker({
  doctorId,
  date,
  value,
  onChange,
}: {
  doctorId?: string;
  date?: string;
  value?: string;
  onChange: (start: string) => void;
}) {
  const { data, isLoading, isFetching } = useSlots(doctorId, date);
  if (!doctorId || !date)
    return (
      <p className="text-muted-foreground text-xs">
        Choose a doctor and date to see available slots.
      </p>
    );
  if (isLoading)
    return (
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} className="h-9" />
        ))}
      </div>
    );
  if (!data?.length)
    return (
      <div className="text-muted-foreground flex items-center gap-2 rounded-md border border-dashed p-3 text-sm">
        <CalendarX className="size-4" /> The doctor isn&apos;t available on this day.
      </div>
    );
  const morning = data.filter((s) => parseISO(s.start).getHours() < 13);
  const afternoon = data.filter((s) => parseISO(s.start).getHours() >= 13);
  const free = data.filter((s) => s.available).length;
  return (
    <div className={cn("space-y-3", isFetching && "opacity-70")}>
      <p className="text-muted-foreground text-xs">
        {free} of {data.length} slots available
      </p>
      {[
        ["Morning", morning],
        ["Afternoon", afternoon],
      ].map(([label, slots]) =>
        (slots as typeof data).length ? (
          <div key={label as string}>
            <p className="text-muted-foreground mb-1.5 text-[11px] font-semibold tracking-wide uppercase">
              {label as string}
            </p>
            <div
              className="grid grid-cols-3 gap-1.5 sm:grid-cols-5"
              role="radiogroup"
              aria-label={`${label} slots`}
            >
              {(slots as typeof data).map((s) => (
                <button
                  key={s.start}
                  type="button"
                  role="radio"
                  aria-checked={value === s.start}
                  disabled={!s.available}
                  onClick={() => onChange(s.start)}
                  className={cn(
                    "hover:border-primary hover:bg-accent disabled:bg-muted disabled:text-muted-foreground/50 h-9 rounded-md border text-[13px] font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:border-transparent disabled:line-through",
                    value === s.start &&
                      "border-primary bg-primary text-primary-foreground hover:bg-primary",
                  )}
                >
                  {format(parseISO(s.start), "h:mm a")}
                </button>
              ))}
            </div>
          </div>
        ) : null,
      )}
    </div>
  );
}
