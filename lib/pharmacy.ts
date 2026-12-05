import { differenceInCalendarDays, parseISO } from "date-fns";
import type { MedicineBatch } from "@/types";

export const EXPIRY_WARNING_DAYS = 30;

export const isExpired = (batch: Pick<MedicineBatch, "expiryDate">, now = new Date()) =>
  parseISO(batch.expiryDate).getTime() < now.getTime();

export const daysToExpiry = (batch: Pick<MedicineBatch, "expiryDate">, now = new Date()) =>
  differenceInCalendarDays(parseISO(batch.expiryDate), now);

/** Dispensable = not expired and not quarantined (PRD §7.6). */
export const isDispensable = (batch: MedicineBatch, now = new Date()) =>
  !batch.quarantined && !isExpired(batch, now) && batch.quantity > 0;

export class DispenseError extends Error {
  constructor(
    public code: "EXPIRED_MEDICINE" | "INSUFFICIENT_STOCK",
    message: string,
  ) {
    super(message);
    this.name = "DispenseError";
  }
}

/**
 * FIFO allocation: consume the oldest dispensable batch first (by expiry, then received date).
 * Throws when only expired / quarantined stock would satisfy the request.
 */
export function allocateFifo(batches: MedicineBatch[], quantity: number, now = new Date()) {
  const usable = batches
    .filter((b) => isDispensable(b, now))
    .sort(
      (a, b) =>
        parseISO(a.expiryDate).getTime() - parseISO(b.expiryDate).getTime() ||
        parseISO(a.receivedAt).getTime() - parseISO(b.receivedAt).getTime(),
    );

  const available = usable.reduce((s, b) => s + b.quantity, 0);
  if (available < quantity) {
    const expiredQty = batches
      .filter((b) => isExpired(b, now) || b.quarantined)
      .reduce((s, b) => s + b.quantity, 0);
    if (expiredQty > 0 && available + expiredQty >= quantity) {
      throw new DispenseError(
        "EXPIRED_MEDICINE",
        "Remaining stock is expired or quarantined and cannot be dispensed.",
      );
    }
    throw new DispenseError(
      "INSUFFICIENT_STOCK",
      `Only ${available} units available in dispensable batches.`,
    );
  }

  const allocations: { batch: MedicineBatch; quantity: number }[] = [];
  let remaining = quantity;
  for (const batch of usable) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    allocations.push({ batch, quantity: take });
    remaining -= take;
  }
  return allocations;
}

export const totalDispensableStock = (batches: MedicineBatch[], now = new Date()) =>
  batches.filter((b) => isDispensable(b, now)).reduce((s, b) => s + b.quantity, 0);
