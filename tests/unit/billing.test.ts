import { describe, expect, it } from "vitest";
import { calculateInvoiceTotals, lineAmount } from "@/lib/billing";

describe("billing integrity (PRD §11)", () => {
  it("invoice total equals the sum of all line items plus tax", () => {
    const items = [
      { quantity: 1, unitPrice: 1200 },
      { quantity: 2, unitPrice: 650 },
      { quantity: 30, unitPrice: 2.97 },
    ];
    const t = calculateInvoiceTotals(items, 5);
    const sum = items.reduce((s, i) => s + lineAmount(i), 0);
    expect(t.subtotal).toBeCloseTo(sum, 2);
    expect(t.tax).toBe(Math.round(sum * 0.05 * 100) / 100);
    expect(t.total).toBeCloseTo(t.subtotal + t.tax, 10);
  });

  it("adds tax from the billing config to the subtotal", () => {
    const t = calculateInvoiceTotals([{ quantity: 1, unitPrice: 1000 }], 10);
    expect(t).toEqual({ subtotal: 1000, tax: 100, total: 1100 });
  });

  it("rounds to two decimals", () => {
    expect(calculateInvoiceTotals([{ quantity: 3, unitPrice: 0.1 }], 0).total).toBe(0.3);
  });

  it("empty invoice totals zero", () => {
    expect(calculateInvoiceTotals([], 18).total).toBe(0);
  });
});

describe("room charges (PRD §7.7)", () => {
  it("bills every started day with a minimum of one", async () => {
    const { roomStayCharge } = await import("@/lib/billing");
    expect(roomStayCharge("2026-01-01T10:00:00Z", "2026-01-01T12:00:00Z", 2500)).toEqual({
      days: 1,
      amount: 2500,
    });
    expect(roomStayCharge("2026-01-01T10:00:00Z", "2026-01-03T09:00:00Z", 2500)).toEqual({
      days: 2,
      amount: 5000,
    });
    expect(roomStayCharge("2026-01-01T10:00:00Z", "2026-01-03T11:00:00Z", 2500)).toEqual({
      days: 3,
      amount: 7500,
    });
  });
});
