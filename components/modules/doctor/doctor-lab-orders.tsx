"use client";

import { useEffect, useMemo, useState } from "react";
import { FlaskConical, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { LAB_STATUS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import { useLabOrder, useLabOrders } from "@/services/orders";
import { formatRelative } from "@/lib/format";
import type { LabOrder } from "@/types";
import { LabOrderSheet } from "../lab/lab-order-sheet";

export function DoctorLabOrders() {
  const defaults = useMemo(() => ({ status: "all", search: "", focus: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const [open, setOpen] = useState<LabOrder | null>(null);
  const focused = useLabOrder(params.focus || undefined);
  useEffect(() => {
    if (focused.data) setOpen(focused.data);
  }, [focused.data]);
  const q = useLabOrders({
    doctorId: "me",
    status: params.status === "all" ? undefined : params.status,
    search: params.search,
    page,
    limit: 15,
  });
  const columns: Column<LabOrder>[] = [
    {
      key: "number",
      header: "Order",
      cell: (r) => (
        <span className="font-mono text-xs font-medium whitespace-nowrap">{r.number}</span>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      cell: (r) => <PersonCell name={r.patient.name} sub={r.patient.mrn} />,
    },
    {
      key: "tests",
      header: "Tests",
      cell: (r) => (
        <span className="text-muted-foreground">{r.tests.map((t) => t.code).join(", ")}</span>
      ),
      hideBelow: "md",
    },
    {
      key: "flag",
      header: "Flags",
      cell: (r) => {
        const n =
          r.results?.flatMap((x) => x.values).filter((v) => v.flag !== "NORMAL").length ?? 0;
        return r.status === "APPROVED" && n ? (
          <span className="text-critical inline-flex items-center gap-1 text-xs font-semibold">
            <TriangleAlert className="size-3.5" /> {n} abnormal
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        );
      },
      hideBelow: "sm",
    },
    {
      key: "priority",
      header: "Priority",
      cell: (r) => (
        <span
          className={
            r.priority !== "ROUTINE"
              ? "text-critical text-xs font-semibold"
              : "text-muted-foreground text-xs"
          }
        >
          {r.priority}
        </span>
      ),
      hideBelow: "lg",
    },
    {
      key: "updated",
      header: "Updated",
      cell: (r) => <span className="text-muted-foreground">{formatRelative(r.updatedAt)}</span>,
      hideBelow: "lg",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge map={LAB_STATUS} status={r.status} />,
    },
  ];
  return (
    <div>
      <PageHeader title="Lab orders" />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            { value: "ORDERED,SAMPLE_COLLECTED,PROCESSING", label: "In lab" },
            { value: "RESULT_UPLOADED", label: "Awaiting approval" },
            { value: "APPROVED", label: "Approved" },
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Patient, MRN or order no."
        />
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
          empty={{ title: "No lab orders", icon: FlaskConical }}
        />
      </Card>
      <LabOrderSheet
        order={open}
        onOpenChange={(o) => {
          if (!o) {
            setOpen(null);
            if (params.focus) set({ focus: undefined });
          }
        }}
      />
    </div>
  );
}
