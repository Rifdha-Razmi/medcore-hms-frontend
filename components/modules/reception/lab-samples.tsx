"use client";

import { useMemo } from "react";
import { FlaskConical, TestTube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { LAB_STATUS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import { useLabOrders, useLabTransition } from "@/services/orders";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LabOrder } from "@/types";

/** Sample collection desk — Receptionist or Lab Tech marks SAMPLE_COLLECTED (PRD §7.5 step 2). */
export function LabSamples({ title = "Sample collection" }: { title?: string }) {
  const defaults = useMemo(() => ({ status: "ORDERED", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useLabOrders(
    { status: params.status, search: params.search, sort: "priority", page, limit: 15 },
    { refetchInterval: 30_000 },
  );
  const transition = useLabTransition();
  const columns: Column<LabOrder>[] = [
    {
      key: "priority",
      header: "",
      cell: (r) => (
        <span
          className={cn(
            "block h-8 w-1 rounded-full",
            r.priority === "STAT"
              ? "bg-critical"
              : r.priority === "URGENT"
                ? "bg-warning"
                : "bg-muted",
          )}
          title={r.priority}
        />
      ),
      className: "w-3 pr-0",
    },
    {
      key: "patient",
      header: "Patient",
      cell: (r) => <PersonCell name={r.patient.name} sub={r.patient.mrn} />,
    },
    {
      key: "tests",
      header: "Tests & samples",
      cell: (r) => (
        <div>
          <p className="text-[13px]">{r.tests.map((t) => t.code).join(", ")}</p>
          <p className="text-muted-foreground text-xs">
            {Array.from(new Set(r.tests.map((t) => t.sampleType))).join(" · ")}
          </p>
        </div>
      ),
    },
    {
      key: "doctor",
      header: "Ordered by",
      cell: (r) => <span className="text-muted-foreground">{r.doctor.name}</span>,
      hideBelow: "lg",
    },
    {
      key: "when",
      header: "Ordered",
      cell: (r) => <span className="text-muted-foreground">{formatRelative(r.createdAt)}</span>,
      hideBelow: "md",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge map={LAB_STATUS} status={r.status} />,
      hideBelow: "sm",
    },
    {
      key: "act",
      header: "",
      cell: (r) =>
        r.status === "ORDERED" ? (
          <Button
            size="sm"
            disabled={transition.isPending}
            onClick={() => transition.mutate({ id: r.id, action: "collect" })}
          >
            <TestTube /> Collected
          </Button>
        ) : null,
      className: "text-right",
    },
  ];
  return (
    <div>
      <PageHeader title={title} />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "ORDERED", label: "To collect" },
            { value: "SAMPLE_COLLECTED", label: "Collected" },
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
          empty={{ title: "No samples pending", icon: FlaskConical }}
        />
      </Card>
    </div>
  );
}
