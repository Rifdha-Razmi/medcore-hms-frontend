"use client";

import { useMemo } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { ROLE_LABELS } from "@/constants/roles";
import { useAuth } from "@/hooks/use-auth";
import { useListParams } from "@/hooks/use-list-params";
import { useAuditLogs, useHospitals } from "@/services/admin";
import { formatDateTime } from "@/lib/format";
import { Role, type AuditLog } from "@/types";

export const ACTION_VARIANT: Record<AuditLog["action"], BadgeVariant> = {
  CREATE: "success",
  UPDATE: "info",
  DELETE: "critical",
  LOGIN: "muted",
};

/** Audit log — every write operation with user, IP and timestamp (PRD §10). */
export function AuditLogPage() {
  const defaults = useMemo(() => ({ action: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useAuditLogs({
    action: params.action === "all" ? undefined : params.action,
    search: params.search,
    page,
    limit: 25,
  });
  // The Super Admin sees every hospital's log, so each row shows which hospital it came from.
  const { user } = useAuth();
  const platformWide = user?.role === Role.SUPER_ADMIN;
  const hospitals = useHospitals({ limit: 100 }, platformWide);
  const hospitalName = (id: string | null) =>
    id ? (hospitals.data?.data.find((h) => h.id === id)?.name ?? "—") : "Platform";
  return (
    <div>
      <PageHeader title="Audit log" />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.action}
          onChange={(action) => set({ action })}
          options={[
            { value: "all", label: "All" },
            { value: "CREATE", label: "Create" },
            { value: "UPDATE", label: "Update" },
            { value: "DELETE", label: "Delete" },
            { value: "LOGIN", label: "Sign-ins" },
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder={platformWide ? "User, hospital or action" : "User or action"}
        />
      </div>
      <Card className="overflow-hidden">
        <DataTable
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(l) => l.id}
          empty={{ title: "No entries", icon: ShieldCheck }}
          columns={[
            {
              key: "t",
              header: "Time",
              cell: (l) => (
                <span className="text-muted-foreground whitespace-nowrap tabular-nums">
                  {formatDateTime(l.timestamp)}
                </span>
              ),
            },
            {
              key: "u",
              header: "User",
              cell: (l) => (
                <div>
                  <p className="font-medium">{l.userName}</p>
                  <p className="text-muted-foreground text-xs">{ROLE_LABELS[l.userRole]}</p>
                </div>
              ),
            },
            ...(platformWide
              ? [
                  {
                    key: "h",
                    header: "Hospital",
                    cell: (l: AuditLog) => (
                      <span className="whitespace-nowrap">{hospitalName(l.hospitalId)}</span>
                    ),
                  },
                ]
              : []),
            {
              key: "a",
              header: "Action",
              cell: (l) => <Badge variant={ACTION_VARIANT[l.action]}>{l.action}</Badge>,
            },
            {
              key: "s",
              header: "Summary",
              cell: (l) => <span className="line-clamp-1">{l.summary}</span>,
            },
            {
              key: "e",
              header: "Entity",
              cell: (l) => (
                <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
                  {l.entity}
                </span>
              ),
              hideBelow: "lg",
            },
            {
              key: "ip",
              header: "IP",
              cell: (l) => (
                <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
                  {l.ip}
                </span>
              ),
              hideBelow: "md",
            },
          ]}
        />
      </Card>
    </div>
  );
}
