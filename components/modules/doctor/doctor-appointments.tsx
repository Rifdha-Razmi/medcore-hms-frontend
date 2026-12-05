"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { DateNav } from "@/components/shared/date-nav";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { useListParams } from "@/hooks/use-list-params";
import { useAppointments } from "@/services/clinical";
import { AppointmentRow } from "../appointments/appointment-row";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "PENDING,CONFIRMED", label: "Upcoming" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED,NO_SHOW", label: "Cancelled / no-show" },
];

export function DoctorAppointments() {
  const defaults = useMemo(() => ({ date: format(new Date(), "yyyy-MM-dd"), status: "all" }), []);
  const { params, set } = useListParams(defaults);
  const { data, isLoading, error, refetch, isFetching } = useAppointments(
    {
      doctorId: "me",
      date: params.date,
      status: params.status === "all" ? undefined : params.status,
      sort: "queue",
      limit: 100,
    },
    { refetchInterval: 30_000 },
  );
  const all = useAppointments({ doctorId: "me", date: params.date, limit: 100 });
  const count = (s: string) =>
    s === "all"
      ? all.data?.meta.total
      : all.data?.data.filter((a) => s.split(",").includes(a.status)).length;

  return (
    <div>
      <PageHeader title="Appointments" />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <DateNav value={params.date} onChange={(date) => set({ date })} />
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={STATUS_TABS.map((t) => ({ ...t, count: count(t.value) }))}
        />
      </div>
      <Card className={isFetching && !isLoading ? "p-2 opacity-90" : "p-2"}>
        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : isLoading ? (
          <ListSkeleton rows={8} />
        ) : data?.data.length ? (
          data.data.map((a) => (
            <AppointmentRow key={a.id} appointment={a} href={`/doctor/encounter/${a.id}`} />
          ))
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No appointments"
            description="Nothing matches this day and filter."
          />
        )}
      </Card>
    </div>
  );
}
