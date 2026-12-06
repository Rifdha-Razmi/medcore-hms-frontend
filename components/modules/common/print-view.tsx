"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorState, PageSkeleton } from "@/components/shared/states";
import { useAuth } from "@/hooks/use-auth";
import { usePrescription, useLabOrder } from "@/services/orders";
import { useInvoice } from "@/services/billing";
import { InvoiceDocument } from "../billing/invoice-document";
import { LabReportDocument } from "../lab/lab-report-document";
import { PrescriptionDocument } from "../prescriptions/prescription-document";

function Toolbar({ title }: { title: string }) {
  const router = useRouter();
  return (
    <div className="bg-card sticky top-0 z-10 flex items-center justify-between gap-2 border-b px-4 py-2 print:hidden">
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => router.back()}>
          <ArrowLeft /> Back
        </Button>
        <p className="text-sm font-medium">{title}</p>
      </div>
      <Button size="sm" onClick={() => window.print()}>
        <Printer /> Print / Save as PDF
      </Button>
    </div>
  );
}

export function PrintView({ kind, id }: { kind: "prescription" | "lab" | "invoice"; id: string }) {
  const { user } = useAuth();
  const rx = usePrescription(kind === "prescription" ? id : undefined);
  const lab = useLabOrder(kind === "lab" ? id : undefined);
  const inv = useInvoice(kind === "invoice" ? id : undefined);
  const q = kind === "prescription" ? rx : kind === "lab" ? lab : inv;
  if (q.isLoading)
    return (
      <div className="p-6">
        <PageSkeleton />
      </div>
    );
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="bg-muted/40 min-h-dvh print:bg-white">
      <Toolbar
        title={
          kind === "prescription"
            ? rx.data!.number
            : kind === "lab"
              ? lab.data!.number
              : inv.data!.number
        }
      />
      <div className="mx-auto my-6 max-w-[860px] overflow-hidden rounded-md border bg-white shadow-sm print:my-0 print:border-0 print:shadow-none">
        {kind === "prescription" && rx.data && <PrescriptionDocument rx={rx.data} />}
        {kind === "lab" && lab.data && (
          <LabReportDocument order={lab.data} hospitalName={user?.hospital?.name} />
        )}
        {kind === "invoice" && inv.data && (
          <InvoiceDocument invoice={inv.data} hospitalName={user?.hospital?.name} />
        )}
      </div>
    </div>
  );
}
