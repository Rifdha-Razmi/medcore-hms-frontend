"use client";

import { useMemo, useState } from "react";
import { Pill } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { PRESCRIPTION_STATUS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import { usePrescriptions } from "@/services/orders";
import { formatDateTime } from "@/lib/format";
import type { Prescription } from "@/types";
import { PrescriptionSheet } from "../prescriptions/prescription-sheet";

export function PrescriptionList({ scope }: { scope: "doctor" | "patient" }) {
  const defaults = useMemo(() => ({ status: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const [open, setOpen] = useState<Prescription | null>(null);
  const q = usePrescriptions({
    doctorId: scope === "doctor" ? "me" : undefined,
    status: params.status === "all" ? undefined : params.status,
    search: params.search,
    page,
    limit: 15,
  });
  const columns: Column<Prescription>[] = [
    {
      key: "number",
      header: "Prescription",
      cell: (r) => (
        <span className="font-mono text-xs font-medium whitespace-nowrap">{r.number}</span>
      ),
    },
    scope === "doctor"
      ? {
          key: "patient",
          header: "Patient",
          cell: (r) => <PersonCell name={r.patient.name} sub={r.patient.mrn} />,
        }
      : {
          key: "doctor",
          header: "Doctor",
          cell: (r) => <PersonCell name={r.doctor.name} sub={r.doctor.specialisation} />,
        },
    {
      key: "items",
      header: "Medicines",
      cell: (r) => (
        <span className="text-muted-foreground line-clamp-1">
          {r.items.map((i) => i.medicineName.split(" (")[0]).join(", ")}
        </span>
      ),
      hideBelow: "md",
    },
    {
      key: "dx",
      header: "Diagnosis",
      cell: (r) => <span className="text-muted-foreground line-clamp-1">{r.diagnosisSummary}</span>,
      hideBelow: "lg",
    },
    {
      key: "date",
      header: "Issued",
      cell: (r) => (
        <span className="text-muted-foreground whitespace-nowrap">
          {formatDateTime(r.createdAt)}
        </span>
      ),
      hideBelow: "sm",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge map={PRESCRIPTION_STATUS} status={r.status} />,
    },
  ];
  return (
    <div>
      <PageHeader title="Prescriptions" />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            { value: "ISSUED,VERIFIED", label: "At pharmacy" },
            { value: "DISPENSED,PARTIALLY_DISPENSED", label: "Dispensed" },
          ]}
        />
        {scope === "doctor" && (
          <SearchInput
            value={params.search}
            onChange={(search) => set({ search })}
            placeholder="Patient, MRN or Rx number"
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
          rowKey={(r) => r.id}
          onRowClick={setOpen}
          empty={{ title: "No prescriptions", icon: Pill }}
        />
      </Card>
      <PrescriptionSheet rx={open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  );
}
