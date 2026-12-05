import type { InvoiceItem } from "@/types";

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface InvoiceTotals {
  subtotal: number;
  tax: number;
  total: number;
}

/**
 * Billing integrity (PRD §11): the invoice total is always derived from line items —
 * never typed in by hand. Tax comes from the hospital's billing config.
 */
export function calculateInvoiceTotals(
  items: Pick<InvoiceItem, "quantity" | "unitPrice">[],
  taxRate = 0,
): InvoiceTotals {
  const subtotal = round2(items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0));
  const tax = round2((subtotal * taxRate) / 100);
  return { subtotal, tax, total: round2(subtotal + tax) };
}

export const lineAmount = (i: Pick<InvoiceItem, "quantity" | "unitPrice">) =>
  round2(i.quantity * i.unitPrice);

const DAY_MS = 86_400_000;

/**
 * Room charges for an inpatient stay (PRD §7.7): every started day is billed at the ward's
 * daily rate, with a minimum of one day.
 */
export function roomStayCharge(
  admittedAt: string | Date,
  dischargedAt: string | Date,
  dailyRate: number,
) {
  const ms = new Date(dischargedAt).getTime() - new Date(admittedAt).getTime();
  const days = Math.max(1, Math.ceil(ms / DAY_MS));
  return { days, amount: round2(days * dailyRate) };
}
