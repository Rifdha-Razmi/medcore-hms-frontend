"use client";

import Link from "next/link";
import { format } from "date-fns";
import {
  CalendarClock,
  CalendarDays,
  FlaskConical,
  Receipt,
  Siren,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ListSkeleton } from "@/components/shared/states";
import { useAppointments } from "@/services/clinical";
import { useLabOrders } from "@/services/orders";
import { useInvoices } from "@/services/billing";
import { formatCurrency, formatDayLabel, formatTime } from "@/lib/format";
import { AppointmentRow } from "../appointments/appointment-row";
import { AppointmentActions } from "../appointments/appointment-actions";

export function ReceptionDashboard() {
  const today = format(new Date(), "yyyy-MM-dd");
  const todays = useAppointments(
    { date: today, sort: "queue", limit: 100 },
    { refetchInterval: 30_000 },
  );
  const pending = useAppointments({ status: "PENDING", from: today, limit: 100 });
  const samples = useLabOrders({ status: "ORDERED", limit: 1 });
  const drafts = useInvoices({ status: "DRAFT", limit: 6 });
  const list = todays.data?.data ?? [];
  const queue = list.filter(
    (a) => a.status === "CONFIRMED" || a.status === "IN_PROGRESS" || a.status === "PENDING",
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={format(new Date(), "EEEE, d MMMM yyyy")}
        title="Front desk"
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/reception/patients/new">
                <UserPlus /> Register patient
              </Link>
            </Button>
            <Button asChild>
              <Link href="/reception/appointments?new=1">
                <CalendarClock /> New appointment
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Appointments today"
          value={list.filter((a) => a.status !== "CANCELLED").length}
          icon={CalendarDays}
          loading={todays.isLoading}
          index={0}
        />
        <StatCard
          label="In queue"
          value={queue.length}
          icon={Users}
          tone="info"
          loading={todays.isLoading}
          index={1}
        />
        <StatCard
          label="Booking requests"
          value={pending.data?.meta.total ?? 0}
          icon={CalendarClock}
          tone="warning"
          loading={pending.isLoading}
          index={2}
        />
        <StatCard
          label="Samples to collect"
          value={samples.data?.meta.total ?? 0}
          icon={FlaskConical}
          tone="default"
          loading={samples.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <SectionCard
          title="Today's queue"
          description="All doctors · live"
          contentClassName="p-2"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/reception/appointments">Open schedule</Link>
            </Button>
          }
        >
          {todays.isLoading ? (
            <ListSkeleton rows={6} />
          ) : queue.length ? (
            queue.map((a) => <AppointmentRow key={a.id} appointment={a} showDoctor />)
          ) : (
            <EmptyState icon={Users} title="Queue is clear" />
          )}
        </SectionCard>
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={
              <>
                Booking requests
                {!!pending.data?.meta.total && (
                  <span className="text-muted-foreground ml-1.5 font-normal tabular-nums">
                    {pending.data.meta.total}
                  </span>
                )}
              </>
            }
            description="Patient portal requests awaiting confirmation"
            flush
          >
            {pending.isLoading ? (
              <ListSkeleton rows={3} />
            ) : pending.data?.data.length ? (
              <ul className="max-h-[420px] divide-y overflow-y-auto">
                {pending.data.data.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {a.patient.name}{" "}
                        {a.isEmergency && <Siren className="text-critical inline size-3.5" />}
                      </p>
                      <p className="text-muted-foreground truncate text-xs">
                        {a.doctor.name} · {formatDayLabel(a.startTime)} {formatTime(a.startTime)}
                      </p>
                    </div>
                    <AppointmentActions appointment={a} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={CalendarClock} title="No pending requests" className="py-6" />
            )}
          </SectionCard>
          <SectionCard
            title="Visits to bill"
            description="Draft invoices from completed encounters"
            flush
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href="/invoices?status=DRAFT">All</Link>
              </Button>
            }
          >
            {drafts.isLoading ? (
              <ListSkeleton rows={3} />
            ) : drafts.data?.data.length ? (
              <ul className="divide-y">
                {drafts.data.data.map((i) => (
                  <li key={i.id}>
                    <Link
                      href={`/invoices/${i.id}`}
                      className="hover:bg-muted/50 flex items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-medium">
                          {i.patient.name}
                        </span>
                        <span className="text-muted-foreground block font-mono text-[11px]">
                          {i.number}
                        </span>
                      </span>
                      <span className="text-[13px] font-semibold tabular-nums">
                        {formatCurrency(i.total)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Receipt} title="Nothing to bill" className="py-6" />
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
