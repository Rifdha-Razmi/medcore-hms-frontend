"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Mini month view with event dots (Doctor dashboard follow-ups — PRD §09). */
export function MiniCalendar({
  events,
  selected,
  onSelect,
  disabledDate,
  className,
}: {
  events?: { date: string; tone?: "primary" | "warning" | "critical" }[];
  selected?: Date;
  onSelect?: (d: Date) => void;
  disabledDate?: (d: Date) => boolean;
  className?: string;
}) {
  const [month, setMonth] = useState(() => startOfMonth(selected ?? new Date()));
  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month)),
        end: endOfWeek(endOfMonth(month)),
      }),
    [month],
  );
  const byDay = useMemo(() => {
    const m = new Map<string, string[]>();
    events?.forEach((e) => {
      const key = e.date.slice(0, 10);
      m.set(key, [...(m.get(key) ?? []), e.tone ?? "primary"]);
    });
    return m;
  }, [events]);

  return (
    <div className={cn("select-none", className)}>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">{format(month, "MMMM yyyy")}</p>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setMonth(subMonths(month, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setMonth(addMonths(month, 1))}
            aria-label="Next month"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="text-muted-foreground grid grid-cols-7 text-center text-[11px] font-medium">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const dots = byDay.get(key) ?? [];
          const isSel = selected && isSameDay(d, selected);
          const disabled = disabledDate?.(d);
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => onSelect?.(d)}
              aria-label={format(d, "EEEE, d MMMM yyyy")}
              aria-pressed={isSel}
              className={cn(
                "hover:bg-accent relative flex h-9 flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-30",
                !isSameMonth(d, month) && "text-muted-foreground/50",
                isToday(d) && "text-primary font-semibold",
                isSel && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {format(d, "d")}
              {dots.length > 0 && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {dots.slice(0, 3).map((t, i) => (
                    <span
                      key={i}
                      className={cn(
                        "size-1 rounded-full",
                        isSel
                          ? "bg-primary-foreground"
                          : t === "critical"
                            ? "bg-critical"
                            : t === "warning"
                              ? "bg-warning"
                              : "bg-primary",
                      )}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
