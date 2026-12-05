"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { CalendarClock, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateNav } from "@/components/shared/date-nav";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { useListParams } from "@/hooks/use-list-params";
import { useAppointments, usePatient } from "@/services/clinical";
import { useDepartments } from "@/services/admin";
import { AppointmentRow } from "../appointments/appointment-row";
import { BookAppointmentForm } from "../appointments/book-appointment-form";

export function ReceptionAppointments() {
  const defaults = useMemo(
    () => ({
      date: format(new Date(), "yyyy-MM-dd"),
      status: "all",
      departmentId: "",
      search: "",
      new: "",
      patientId: "",
    }),
    [],
  );
  const { params, set } = useListParams(defaults);
  const departments = useDepartments();
  const preselected = usePatient(params.patientId || undefined);
  const q = useAppointments(
    {
      date: params.date,
      status: params.status === "all" ? undefined : params.status,
      departmentId: params.departmentId || undefined,
      search: params.search,
      sort: "queue",
      limit: 100,
    },
    { refetchInterval: 30_000 },
  );
  const open = params.new === "1";

  return (
    <div>
      <PageHeader
        title="Appointments"
        actions={
          <Button onClick={() => set({ new: "1" })}>
            <CalendarClock /> New appointment
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <DateNav value={params.date} onChange={(date) => set({ date })} />
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={params.departmentId || "all"}
            onValueChange={(v) => set({ departmentId: v === "all" ? undefined : v })}
          >
            <SelectTrigger className="w-48" aria-label="Department">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departments.data?.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchInput
            value={params.search}
            onChange={(search) => set({ search })}
            placeholder="Patient, MRN or doctor"
            className="sm:w-56"
          />
        </div>
      </div>
      <FilterTabs
        className="mb-3 w-fit"
        value={params.status}
        onChange={(status) => set({ status })}
        options={[
          { value: "all", label: "All" },
          { value: "PENDING", label: "Requests" },
          { value: "CONFIRMED", label: "Confirmed" },
          { value: "IN_PROGRESS", label: "With doctor" },
          { value: "COMPLETED", label: "Completed" },
          { value: "CANCELLED,NO_SHOW", label: "Cancelled / no-show" },
        ]}
      />
      <Card className="p-2">
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.isLoading ? (
          <ListSkeleton rows={8} />
        ) : q.data?.data.length ? (
          q.data.data.map((a) => <AppointmentRow key={a.id} appointment={a} showDoctor />)
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No appointments"
            description="Try another date or filter."
          />
        )}
      </Card>

      <Dialog open={open} onOpenChange={(o) => !o && set({ new: undefined, patientId: undefined })}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>New appointment</DialogTitle>
            <DialogDescription>
              Pick a slot, or mark the visit as an emergency to bypass availability.
            </DialogDescription>
          </DialogHeader>
          {(!params.patientId || preselected.data) && (
            <BookAppointmentForm
              key={preselected.data?.id ?? "none"}
              mode="reception"
              defaultPatient={preselected.data}
              onBooked={(a) =>
                set({
                  new: undefined,
                  patientId: undefined,
                  date: format(new Date(a.startTime), "yyyy-MM-dd"),
                })
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
