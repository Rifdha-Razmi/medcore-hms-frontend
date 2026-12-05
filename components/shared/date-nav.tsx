"use client";

import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDayLabel } from "@/lib/format";

export function DateNav({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const d = parseISO(value);
  const shift = (n: number) => onChange(format(addDays(d, n), "yyyy-MM-dd"));
  const isToday = value === format(new Date(), "yyyy-MM-dd");
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Previous day">
        <ChevronLeft />
      </Button>
      <Input
        type="date"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="w-40"
        aria-label="Date"
      />
      <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Next day">
        <ChevronRight />
      </Button>
      {!isToday && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange(format(new Date(), "yyyy-MM-dd"))}
        >
          Today
        </Button>
      )}
      <span className="ml-1 hidden text-sm font-medium sm:inline">{formatDayLabel(d)}</span>
    </div>
  );
}
