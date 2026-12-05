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
import { KeyValue, KeyValueGrid } from "@/components/shared/key-value";
import { LAB_STATUS } from "@/constants/status";
import { usePdfDownload } from "@/services/orders";
import { formatDateTime } from "@/lib/format";
import type { LabOrder } from "@/types";
import { LabResultTable } from "./lab-result-table";
import { LabTimeline } from "./lab-timeline";

export function LabOrderSheet({
  order,
  onOpenChange,
  children,
}: {
  order: LabOrder | null;
  onOpenChange: (o: boolean) => void;
  children?: React.ReactNode;
}) {
  const pdf = usePdfDownload();
  return (
    <Sheet open={!!order} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(96vw,720px)] gap-0 sm:max-w-none">
        {order && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                {order.number} <StatusBadge map={LAB_STATUS} status={order.status} />
              </SheetTitle>
              <SheetDescription>{order.tests.map((t) => t.name).join(", ")}</SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              <LabTimeline order={order} />
              <KeyValueGrid>
                <KeyValue label="Patient" value={`${order.patient.name} (${order.patient.mrn})`} />
                <KeyValue label="Ordered by" value={order.doctor.name} />
                <KeyValue label="Priority" value={order.priority} />
                <KeyValue label="Ordered" value={formatDateTime(order.createdAt)} />
                <KeyValue
                  label="Samples"
                  value={Array.from(new Set(order.tests.map((t) => t.sampleType))).join(", ")}
                />
                <KeyValue label="Updated" value={formatDateTime(order.updatedAt)} />
              </KeyValueGrid>
              {order.clinicalNotes && (
                <p className="bg-muted/50 rounded-md p-2.5 text-[13px]">
                  <span className="font-medium">Clinical notes:</span> {order.clinicalNotes}
                </p>
              )}
              {order.results && <LabResultTable results={order.results} />}
              {order.technicianRemarks && (
                <p className="text-muted-foreground text-xs">
                  Technician: {order.technicianRemarks}
                </p>
              )}
              {order.reviewRemarks && (
                <p className="text-muted-foreground text-xs">Reviewer: {order.reviewRemarks}</p>
              )}
              {order.reportFile && (
                <a
                  href={order.reportFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary text-sm font-medium hover:underline"
                >
                  View attached report ({order.reportFile.name})
                </a>
              )}
              {children}
            </div>
            {order.status === "APPROVED" && (
              <div className="flex justify-end border-t p-3">
                <Button variant="outline" onClick={() => pdf.labReport(order)}>
                  <Download /> Download report
                </Button>
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
