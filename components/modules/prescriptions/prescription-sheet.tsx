"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/shared/status-badge";
import { PRESCRIPTION_STATUS } from "@/constants/status";
import { usePdfDownload } from "@/services/orders";
import type { Prescription } from "@/types";
import { PrescriptionDocument } from "./prescription-document";

export function PrescriptionSheet({
  rx,
  onOpenChange,
  footer,
}: {
  rx: Prescription | null;
  onOpenChange: (o: boolean) => void;
  footer?: React.ReactNode;
}) {
  const pdf = usePdfDownload();
  return (
    <Sheet open={!!rx} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(96vw,820px)] gap-0 sm:max-w-none">
        {rx && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {rx.number} <StatusBadge map={PRESCRIPTION_STATUS} status={rx.status} />
              </SheetTitle>
              <SheetDescription>
                {rx.patient.name} · {rx.doctor.name}
              </SheetDescription>
            </SheetHeader>
            <div className="bg-muted/40 flex-1 overflow-y-auto p-4">
              <div className="overflow-hidden rounded-md border shadow-sm">
                <PrescriptionDocument rx={rx} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t p-3">
              {footer}
              <Button variant="outline" onClick={() => pdf.prescription(rx)}>
                <Download /> Download PDF
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
