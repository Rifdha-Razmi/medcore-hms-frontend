"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { ClipboardList, FlaskConical, ShieldCheck, TestTube, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ListSkeleton } from "@/components/shared/states";
import { LAB_STATUS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useListParams } from "@/hooks/use-list-params";
import { useLabOrders } from "@/services/orders";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LabOrder } from "@/types";

const priorityBar = (p: LabOrder["priority"]) =>
  p === "STAT" ? "bg-critical" : p === "URGENT" ? "bg-warning" : "bg-muted";

function orderColumns(): Column<LabOrder>[] {
  return [
    {
      key: "p",
      header: "",
      cell: (r) => (
        <span
          className={cn("block h-8 w-1 rounded-full", priorityBar(r.priority))}
          title={r.priority}
        />
      ),
      className: "w-3 pr-0",
    },
    {
      key: "n",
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
      cell: (r) => r.tests.map((t) => t.code).join(", "),
      hideBelow: "md",
    },
    {
      key: "age",
      header: "Waiting",
      cell: (r) => <span className="text-muted-foreground">{formatRelative(r.createdAt)}</span>,
      hideBelow: "lg",
    },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge map={LAB_STATUS} status={r.status} />,
    },
  ];
}

export function LabDashboard() {
  const router = useRouter();
  const { can } = useAuth();
  const ordered = useLabOrders({ status: "ORDERED", limit: 1 });
  const collected = useLabOrders(
    { status: "SAMPLE_COLLECTED,PROCESSING", sort: "priority", limit: 8 },
    { refetchInterval: 30_000 },
  );
  const awaiting = useLabOrders(
    { status: "RESULT_UPLOADED", limit: 5 },
    { refetchInterval: 30_000 },
  );
  const approved = useLabOrders({ status: "APPROVED", limit: 1 });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Laboratory"
        actions={
          <Button asChild>
            <Link href="/lab/orders">
              <ClipboardList /> Open worklist
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Awaiting sample"
          value={ordered.data?.meta.total ?? 0}
          icon={TestTube}
          tone="warning"
          loading={ordered.isLoading}
          index={0}
        />
        <StatCard
          label="In processing"
          value={collected.data?.meta.total ?? 0}
          icon={Timer}
          tone="info"
          loading={collected.isLoading}
          index={1}
        />
        <StatCard
          label="Awaiting approval"
          value={awaiting.data?.meta.total ?? 0}
          icon={ShieldCheck}
          tone={awaiting.data?.meta.total ? "critical" : "default"}
          loading={awaiting.isLoading}
          index={2}
        />
        <StatCard
          label="Reports released"
          value={approved.data?.meta.total ?? 0}
          icon={FlaskConical}
          tone="success"
          loading={approved.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <SectionCard title="Bench queue" description="Collected samples by priority" flush>
          <DataTable
            columns={orderColumns()}
            rows={collected.data?.data}
            loading={collected.isLoading}
            rowKey={(r) => r.id}
            onRowClick={(r) => router.push(`/lab/orders/${r.id}`)}
            empty={{ title: "Bench is clear", icon: TestTube }}
          />
        </SectionCard>
        <SectionCard
          title="Pending approval"
          flush
          actions={
            can("lab:approve") ? (
              <Button asChild variant="ghost" size="sm">
                <Link href="/lab/approvals">Review</Link>
              </Button>
            ) : undefined
          }
        >
          {awaiting.isLoading ? (
            <ListSkeleton rows={3} />
          ) : awaiting.data?.data.length ? (
            <ul className="divide-y">
              {awaiting.data.data.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/lab/orders/${o.id}`}
                    className="hover:bg-muted/50 flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium">
                        {o.patient.name}
                      </span>
                      <span className="text-muted-foreground block truncate text-xs">
                        {o.tests.map((t) => t.code).join(", ")} · {formatRelative(o.updatedAt)}
                      </span>
                    </span>
                    {o.results?.some((r) => r.values.some((v) => v.flag === "CRITICAL")) && (
                      <span className="bg-critical rounded px-1.5 text-[10px] font-bold text-white dark:bg-red-700">
                        CRITICAL
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={ShieldCheck} title="Nothing awaiting approval" className="py-6" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function LabWorklist({ approvals }: { approvals?: boolean }) {
  const router = useRouter();
  const { can } = useAuth();
  const defaults = useMemo(
    () => ({
      status: approvals ? "RESULT_UPLOADED" : "ORDERED,SAMPLE_COLLECTED,PROCESSING,REJECTED",
      search: "",
    }),
    [approvals],
  );
  const { params, page, set } = useListParams(defaults);
  const q = useLabOrders(
    { status: params.status, search: params.search, sort: "priority", page, limit: 15 },
    { refetchInterval: 30_000 },
  );
  return (
    <div>
      <PageHeader title={approvals ? "Approvals" : "Test orders"} />
      {approvals && !can("lab:approve") && (
        <div className="border-info/30 bg-info/10 mb-3 flex items-center gap-2 rounded-md border p-3 text-sm">
          <ShieldCheck className="text-info size-4" /> Only a senior lab technologist can approve
          reports. You can view what&apos;s pending.
        </div>
      )}
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {approvals ? (
          <FilterTabs
            value={params.status}
            onChange={(status) => set({ status })}
            options={[
              { value: "RESULT_UPLOADED", label: "Awaiting" },
              { value: "APPROVED", label: "Approved" },
              { value: "REJECTED", label: "Returned" },
            ]}
          />
        ) : (
          <FilterTabs
            value={params.status}
            onChange={(status) => set({ status })}
            options={[
              { value: "ORDERED,SAMPLE_COLLECTED,PROCESSING,REJECTED", label: "Open" },
              { value: "ORDERED", label: "To collect" },
              { value: "SAMPLE_COLLECTED", label: "Collected" },
              { value: "PROCESSING", label: "Processing" },
              { value: "REJECTED", label: "Returned" },
            ]}
          />
        )}
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Patient, MRN or order no."
        />
      </div>
      <Card className="overflow-hidden">
        <DataTable
          columns={orderColumns()}
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(r) => r.id}
          onRowClick={(r) => router.push(`/lab/orders/${r.id}`)}
          empty={{ title: "No orders here", icon: FlaskConical }}
        />
      </Card>
    </div>
  );
}
