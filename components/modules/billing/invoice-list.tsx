"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FilePlus2, Loader2, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { INVOICE_STATUS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useListParams } from "@/hooks/use-list-params";
import { useCreateInvoice, useInvoices } from "@/services/billing";
import { formatCurrency, formatDate } from "@/lib/format";
import { Role, type Invoice, type Patient } from "@/types";
import { PatientPicker } from "../patients/patient-picker";
import { PortalInvoiceSummary } from "../portal/portal-views";

export function InvoiceList({ portal }: { portal?: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const defaults = useMemo(() => ({ status: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const [newOpen, setNewOpen] = useState(false);
  const [patient, setPatient] = useState<Patient | null>(null);
  const create = useCreateInvoice();
  const q = useInvoices({
    status: params.status === "all" ? undefined : params.status,
    search: params.search,
    page,
    limit: 15,
  });
  const canCreate = user?.role === Role.RECEPTIONIST || user?.role === Role.ACCOUNTANT;
  const base = portal ? "/portal/invoices" : "/invoices";

  const columns: Column<Invoice>[] = [
    {
      key: "number",
      header: "Invoice",
      cell: (i) => (
        <span className="font-mono text-xs font-medium whitespace-nowrap">{i.number}</span>
      ),
    },
    ...(portal
      ? [
          {
            key: "doctor",
            header: "Visit",
            cell: (i: Invoice) => (
              <span className="text-muted-foreground">{i.doctorName ?? "—"}</span>
            ),
          },
        ]
      : [
          {
            key: "patient",
            header: "Patient",
            cell: (i: Invoice) => <PersonCell name={i.patient.name} sub={i.patient.mrn} />,
          },
        ]),
    {
      key: "date",
      header: "Date",
      cell: (i) => (
        <span className="text-muted-foreground whitespace-nowrap">{formatDate(i.createdAt)}</span>
      ),
      hideBelow: "sm",
    },
    {
      key: "total",
      header: "Total",
      cell: (i) => <span className="font-medium tabular-nums">{formatCurrency(i.total)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "balance",
      header: "Balance",
      cell: (i) => (
        <span
          className={
            i.balance > 0 && i.status !== "DRAFT"
              ? "text-critical font-medium tabular-nums"
              : "text-muted-foreground tabular-nums"
          }
        >
          {formatCurrency(i.balance)}
        </span>
      ),
      className: "text-right",
      headerClassName: "text-right",
      hideBelow: "md",
    },
    {
      key: "status",
      header: "Status",
      cell: (i) => <StatusBadge map={INVOICE_STATUS} status={i.status} />,
    },
  ];

  const tabs = portal
    ? [
        { value: "all", label: "All" },
        { value: "FINALISED,PARTIALLY_PAID", label: "To pay" },
        { value: "PAID", label: "Paid" },
      ]
    : [
        { value: "all", label: "All" },
        { value: "DRAFT", label: "Draft" },
        { value: "FINALISED,PARTIALLY_PAID", label: "Unpaid" },
        { value: "PAID", label: "Paid" },
      ];

  return (
    <div>
      <PageHeader
        title={portal ? "Invoices & payments" : "Invoices"}
        actions={
          canCreate && (
            <Button onClick={() => setNewOpen(true)}>
              <FilePlus2 /> New invoice
            </Button>
          )
        }
      />
      {portal && <PortalInvoiceSummary />}
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs value={params.status} onChange={(status) => set({ status })} options={tabs} />
        {!portal && (
          <SearchInput
            value={params.search}
            onChange={(search) => set({ search })}
            placeholder="Invoice no., patient or MRN"
          />
        )}
      </div>
      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(i) => i.id}
          onRowClick={(i) => router.push(`${base}/${i.id}`)}
          empty={{ title: "No invoices", icon: Receipt }}
        />
      </Card>
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New invoice</DialogTitle>
            <DialogDescription>
              Creates a draft invoice for walk-in services. Visit invoices are created automatically
              when an encounter completes.
            </DialogDescription>
          </DialogHeader>
          <PatientPicker value={patient} onChange={setPatient} />
          <DialogFooter>
            <Button
              disabled={!patient || create.isPending}
              onClick={() =>
                create.mutate(
                  { patientId: patient!.id },
                  { onSuccess: (inv) => router.push(`/invoices/${inv.id}`) },
                )
              }
            >
              {create.isPending && <Loader2 className="animate-spin" />} Create draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
