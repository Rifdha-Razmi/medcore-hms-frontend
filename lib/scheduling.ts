import { addMinutes, isBefore, parseISO, setHours, setMinutes, startOfDay } from "date-fns";
import type { AvailabilitySchedule, Slot } from "@/types";

const parseHm = (hm: string) => {
  const [h, m] = hm.split(":").map(Number);
  return { h: h ?? 0, m: m ?? 0 };
};

/** Expands a weekly schedule into concrete slots for a date (PRD §7.2). */
export function generateSlots(
  schedule: AvailabilitySchedule,
  date: Date,
  booked: { startTime: string; endTime: string }[] = [],
  now = new Date(),
): Slot[] {
  const day = schedule.days.find((d) => d.dayOfWeek === date.getDay());
  if (!day || !day.enabled) return [];

  const slots: Slot[] = [];
  for (const block of day.blocks) {
    const s = parseHm(block.start);
    const e = parseHm(block.end);
    let cursor = setMinutes(setHours(startOfDay(date), s.h), s.m);
    const end = setMinutes(setHours(startOfDay(date), e.h), e.m);
    while (isBefore(cursor, end)) {
      const next = addMinutes(cursor, schedule.slotDurationMinutes);
      if (next > end) break;
      const start = cursor.toISOString();
      const clash = booked.some((b) => overlaps(start, next.toISOString(), b.startTime, b.endTime));
      slots.push({ start, end: next.toISOString(), available: !clash && cursor > now });
      cursor = next;
    }
  }
  return slots;
}

/** Interval overlap — used for doctor and patient double-booking detection. */
export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return parseISO(aStart) < parseISO(bEnd) && parseISO(bStart) < parseISO(aEnd);
}

export function validateBlocks(blocks: { start: string; end: string }[]): string | null {
  const sorted = [...blocks].sort((a, b) => a.start.localeCompare(b.start));
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i]!;
    if (b.start >= b.end) return `Block ${b.start}–${b.end} must end after it starts.`;
    const next = sorted[i + 1];
    if (next && next.start < b.end)
      return `Blocks ${b.start}–${b.end} and ${next.start}–${next.end} overlap.`;
  }
  return null;
}

export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
