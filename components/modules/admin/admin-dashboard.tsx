"use client";

import Link from "next/link";
import { Activity, BedDouble, IndianRupee, PackageX, Stethoscope, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChartCard, CHART_COLORS } from "@/components/shared/charts";
import { HeatMap } from "@/components/shared/heat-map";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { useAuth } from "@/hooks/use-auth";
import { useHospitalDashboard } from "@/services/admin";
import { formatCurrency, formatRelative } from "@/lib/format";
import { ACTION_VARIANT } from "./audit-log-table";

/** Hospital Admin dashboard — PRD §09. */
export function AdminDashboard() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useHospitalDashboard();
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  const hours = Array.from(
    { length: 12 },
    (_, i) => `${(8 + i) % 12 || 12}${8 + i < 12 ? "a" : "p"}`,
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title={user?.hospital?.name ?? "Hospital overview"}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/analytics">Full analytics</Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Patients today"
          value={data?.patientsToday ?? 0}
          delta={data?.patientsTodayDelta}
          hint="vs yesterday"
          icon={Users}
          loading={isLoading}
          index={0}
        />
        <StatCard
          label="Revenue today"
          value={formatCurrency(data?.revenueToday ?? 0)}
          delta={data?.revenueTodayDelta}
          hint="vs yesterday"
          icon={IndianRupee}
          tone="success"
          loading={isLoading}
          index={1}
        />
        <StatCard
          label="Occupied beds"
          value={data ? `${data.occupiedBeds}/${data.totalBeds}` : ""}
          hint={
            data
              ? `${Math.round((data.occupiedBeds / Math.max(1, data.totalBeds)) * 100)}% occupancy`
              : undefined
          }
          icon={BedDouble}
          tone="info"
          loading={isLoading}
          index={2}
        />
        <StatCard
          label="Active doctors"
          value={data ? `${data.activeDoctors}/${data.totalDoctors}` : ""}
          hint="with appointments today"
          icon={Stethoscope}
          tone="default"
          loading={isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <SectionCard title="Appointment volume" description="Last 7 days">
          {data ? (
            <BarChartCard
              data={data.appointmentVolume.map((d) => ({
                ...d,
                other: d.value - Number(d.completed) - Number(d.cancelled),
              }))}
              series={[
                { key: "completed", name: "Completed", color: CHART_COLORS[0]! },
                { key: "other", name: "Scheduled", color: CHART_COLORS[1]! },
                { key: "cancelled", name: "Cancelled / no-show", color: CHART_COLORS[4]! },
              ]}
              stacked
              height={260}
            />
          ) : (
            <Skeleton className="h-[260px]" />
          )}
        </SectionCard>
        <SectionCard title="Department occupancy" description="Load by hour of day (last 7 days)">
          {data ? (
            <HeatMap
              rows={data.departmentOccupancy.map((d) => ({ label: d.department, values: d.hours }))}
              columns={hours}
            />
          ) : (
            <Skeleton className="h-[260px]" />
          )}
        </SectionCard>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <SectionCard
          title="Low-stock pharmacy alerts"
          flush
          actions={
            <Badge variant={data?.lowStock.length ? "critical" : "muted"}>
              {data?.lowStock.length ?? 0}
            </Badge>
          }
        >
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : data?.lowStock.length ? (
            <ul className="divide-y">
              {data.lowStock.map((m) => (
                <li key={m.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex items-center gap-2 font-medium">
                      <PackageX className="text-critical size-4" />
                      {m.name}{" "}
                      <span className="text-muted-foreground font-normal">{m.strength}</span>
                    </span>
                    <span className="text-critical text-xs tabular-nums">
                      {m.totalStock} / {m.reorderLevel}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, (m.totalStock / m.reorderLevel) * 100)}
                    aria-label={`${m.name} stock against reorder level`}
                    className="mt-1.5"
                    indicatorClassName="bg-critical"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={PackageX} title="All medicines above reorder level" />
          )}
        </SectionCard>
        <SectionCard
          title="Recent activity"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/audit-logs">Audit log</Link>
            </Button>
          }
        >
          {isLoading ? (
            <ListSkeleton rows={6} />
          ) : (
            <ul className="divide-y">
              {data?.recentActivity.map((l) => (
                <li key={l.id} className="flex items-start gap-3 px-4 py-2.5">
                  <Activity className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px]">
                      <span className="font-medium">{l.userName}</span> · {l.summary}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {formatRelative(l.timestamp)} · {l.ip}
                    </p>
                  </div>
                  <Badge variant={ACTION_VARIANT[l.action]}>{l.action}</Badge>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
