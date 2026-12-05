"use client";

import { AlertTriangle, Loader2, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useDispense, useDispensePreview } from "@/services/orders";
import { formatCurrency, formatDate } from "@/lib/format";
import type { Prescription } from "@/types";

/** FIFO dispensing preview — oldest dispensable batch first; expired stock is never allocated. */
export function DispenseDialog({
  rx,
  onOpenChange,
}: {
  rx: Prescription | null;
  onOpenChange: (o: boolean) => void;
}) {
  const preview = useDispensePreview(rx?.id, !!rx);
  const dispense = useDispense();
  const lines = preview.data ?? [];
  const blocked = lines.filter((l) => l.code === "EXPIRED_MEDICINE");
  const okLines = lines.filter((l) => !l.error);
  const total = okLines.reduce(
    (s, l) => s + l.allocations.reduce((x, a) => x + a.quantity * a.mrp, 0),
    0,
  );

  return (
    <Dialog open={!!rx} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Dispense {rx?.number}</DialogTitle>
          <DialogDescription>
            {rx?.patient.name} · batches are allocated first-in, first-out by expiry.
          </DialogDescription>
        </DialogHeader>
        {preview.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : (
          <ul className="space-y-2">
            {lines.map((l) => (
              <li
                key={l.itemId}
                className={
                  l.error
                    ? "border-critical/40 bg-critical/5 rounded-md border p-3"
                    : "rounded-md border p-3"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium">{l.medicineName}</p>
                  <p className="text-muted-foreground text-xs tabular-nums">Qty {l.required}</p>
                </div>
                {l.error ? (
                  <p className="text-critical mt-1 flex items-center gap-1.5 text-xs font-medium">
                    <AlertTriangle className="size-3.5" /> {l.error}
                  </p>
                ) : (
                  <ul className="mt-1.5 space-y-0.5">
                    {l.allocations.map((a) => (
                      <li
                        key={a.batchId}
                        className="text-muted-foreground flex justify-between text-xs tabular-nums"
                      >
                        <span>
                          Batch <span className="text-foreground font-mono">{a.batchNumber}</span> ·
                          exp {formatDate(a.expiryDate, "MMM yyyy")}
                        </span>
                        <span>
                          {a.quantity} × {formatCurrency(a.mrp, true)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
        {blocked.length > 0 && (
          <p role="alert" className="bg-critical/10 text-critical rounded-md p-2.5 text-xs">
            Some items can only be filled from expired or quarantined stock. Dispense the remaining
            items, then receive fresh stock for the rest.
          </p>
        )}
        <DialogFooter className="items-center sm:justify-between">
          <p className="text-sm">
            Charge to visit invoice:{" "}
            <span className="font-semibold tabular-nums">{formatCurrency(total, true)}</span>
          </p>
          <Button
            disabled={!okLines.length || dispense.isPending}
            onClick={() =>
              dispense.mutate(
                { id: rx!.id, itemIds: okLines.map((l) => l.itemId) },
                { onSuccess: () => onOpenChange(false) },
              )
            }
          >
            {dispense.isPending ? <Loader2 className="animate-spin" /> : <PackageCheck />} Dispense{" "}
            {okLines.length} item(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
