import { describe, expect, it } from "vitest";
import { generateSlots, overlaps, validateBlocks } from "@/lib/scheduling";
import type { AvailabilitySchedule } from "@/types";

const schedule: AvailabilitySchedule = {
  doctorId: "d1",
  slotDurationMinutes: 30,
  days: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    enabled: dayOfWeek !== 0,
    blocks: [{ start: "09:00", end: "11:00" }],
  })),
  updatedAt: "",
};

describe("doctor availability (PRD §7.2)", () => {
  const monday = new Date(2030, 0, 7); // Mon 7 Jan 2030

  it("expands a weekly block into fixed-length slots", () => {
    const slots = generateSlots(schedule, monday, [], new Date(2020, 0, 1));
    expect(slots).toHaveLength(4);
    expect(slots.every((s) => s.available)).toBe(true);
  });

  it("marks booked slots unavailable (conflict detection)", () => {
    const start = new Date(2030, 0, 7, 9, 30).toISOString();
    const end = new Date(2030, 0, 7, 10, 0).toISOString();
    const slots = generateSlots(
      schedule,
      monday,
      [{ startTime: start, endTime: end }],
      new Date(2020, 0, 1),
    );
    expect(slots.filter((s) => !s.available)).toHaveLength(1);
    expect(slots.find((s) => !s.available)!.start).toBe(start);
  });

  it("returns no slots on a day the doctor does not work", () => {
    expect(generateSlots(schedule, new Date(2030, 0, 6), [], new Date(2020, 0, 1))).toHaveLength(0); // Sunday
  });

  it("past slots are not bookable", () => {
    const slots = generateSlots(schedule, monday, [], new Date(2030, 0, 7, 10, 0));
    expect(slots.filter((s) => s.available)).toHaveLength(1);
  });

  it("detects interval overlap", () => {
    expect(
      overlaps(
        "2030-01-01T09:00:00Z",
        "2030-01-01T09:30:00Z",
        "2030-01-01T09:15:00Z",
        "2030-01-01T09:45:00Z",
      ),
    ).toBe(true);
    expect(
      overlaps(
        "2030-01-01T09:00:00Z",
        "2030-01-01T09:30:00Z",
        "2030-01-01T09:30:00Z",
        "2030-01-01T10:00:00Z",
      ),
    ).toBe(false);
  });

  it("validates time blocks", () => {
    expect(
      validateBlocks([
        { start: "09:00", end: "13:00" },
        { start: "14:00", end: "17:00" },
      ]),
    ).toBeNull();
    expect(
      validateBlocks([
        { start: "09:00", end: "13:00" },
        { start: "12:00", end: "14:00" },
      ]),
    ).toMatch(/overlap/);
    expect(validateBlocks([{ start: "13:00", end: "09:00" }])).toMatch(/end after/);
  });
});
