import { describe, expect, it } from "vitest";
import { allocateFifo, DispenseError, isDispensable, totalDispensableStock } from "@/lib/pharmacy";
import type { MedicineBatch } from "@/types";

const now = new Date("2026-06-15T10:00:00Z");
const batch = (
  id: string,
  expiryDate: string,
  quantity: number,
  extra: Partial<MedicineBatch> = {},
): MedicineBatch => ({
  id,
  batchNumber: id.toUpperCase(),
  manufacturingDate: "2025-01-01",
  expiryDate,
  quantity,
  unitCost: 2,
  mrp: 3,
  quarantined: false,
  receivedAt: "2025-02-01T00:00:00Z",
  ...extra,
});

describe("FIFO dispensing (PRD §7.6)", () => {
  it("consumes the oldest-expiring batch first", () => {
    const allocs = allocateFifo(
      [batch("b2", "2027-01-01", 50), batch("b1", "2026-09-01", 20)],
      30,
      now,
    );
    expect(allocs.map((a) => [a.batch.id, a.quantity])).toEqual([
      ["b1", 20],
      ["b2", 10],
    ]);
  });

  it("an expired medicine cannot be dispensed — throws a validation error", () => {
    const batches = [batch("old", "2026-05-01", 100)];
    expect(() => allocateFifo(batches, 10, now)).toThrowError(DispenseError);
    try {
      allocateFifo(batches, 10, now);
    } catch (e) {
      expect((e as DispenseError).code).toBe("EXPIRED_MEDICINE");
    }
  });

  it("skips expired and quarantined batches even when they are oldest", () => {
    const allocs = allocateFifo(
      [
        batch("exp", "2026-01-01", 100),
        batch("q", "2026-07-01", 100, { quarantined: true }),
        batch("ok", "2027-03-01", 40),
      ],
      15,
      now,
    );
    expect(allocs).toHaveLength(1);
    expect(allocs[0]!.batch.id).toBe("ok");
  });

  it("reports insufficient stock", () => {
    expect(() => allocateFifo([batch("a", "2027-01-01", 5)], 10, now)).toThrowError(/Only 5 units/);
  });

  it("counts only dispensable stock", () => {
    const list = [
      batch("a", "2027-01-01", 5),
      batch("b", "2026-01-01", 50),
      batch("c", "2027-01-01", 7, { quarantined: true }),
    ];
    expect(totalDispensableStock(list, now)).toBe(5);
    expect(isDispensable(list[1]!, now)).toBe(false);
  });
});
