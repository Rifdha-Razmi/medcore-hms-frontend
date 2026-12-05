"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Clock,
  FlaskConical,
  Pill,
  Siren,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { MiniCalendar } from "@/components/shared/mini-calendar";
import { SearchInput } from "@/components/shared/search-input";
import { LAB_STATUS, PRESCRIPTION_STATUS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useAppointments, usePatients } from "@/services/clinical";
import { useLabOrders, usePrescriptions } from "@/services/orders";
import {
  ageFromDob,
  formatDate,
  formatDayLabel,
  formatRelative,
  formatTime,
  fullName,
} from "@/lib/format";
import { AppointmentRow } from "../appointments/appointment-row";

function PatientLookup() {
  const [q, setQ] = useState("");
  const router = useRouter();
  const { data, isFetching } = usePatients({ search: q, limit: 5 }, q.length >= 2);
  return (
    <div className="relative">
      <SearchInput
        value={q}
        onChange={setQ}
        placeholder="Quick patient lookup — name, MRN or phone"
        className="sm:w-full"
      />
      {q.length >= 2 && (
        <div className="bg-popover absolute inset-x-0 top-10 z-20 overflow-hidden rounded-md border shadow-lg">
          {isFetching && !data ? (
            <p className="text-muted-foreground p-3 text-xs">Searching…</p>
          ) : data?.data.length ? (
            data.data.map((p) => (
              <button
                key={p.id}
                onClick={() => router.push(`/patients/${p.id}`)}
                className="hover:bg-accent flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{fullName(p)}</span>
                  <span className="text-muted-foreground block truncate text-xs">
                    {p.mrn} · {ageFromDob(p.dateOfBirth)}y {p.gender[0]} · {p.phone}
                  </span>
                </span>
                <ArrowRight className="text-muted-foreground size-4" />
              </button>
            ))
          ) : (
            <p className="text-muted-foreground p-3 text-xs">No patients match “{q}”.</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Doctor dashboard — PRD §09. */
export function DoctorDashboard() {
  const { user } = useAuth();
  const today = format(new Date(), "yyyy-MM-dd");
  const todays = useAppointments(
    { doctorId: "me", date: today, limit: 50 },
    { refetchInterval: 30_000 },
  );
  const upcoming = useAppointments({
    doctorId: "me",
    from: format(addDays(new Date(), 1), "yyyy-MM-dd"),
    to: format(addDays(new Date(), 45), "yyyy-MM-dd"),
    status: "PENDING,CONFIRMED",
    limit: 100,
  });
  const labs = useLabOrders({
    doctorId: "me",
    status: "ORDERED,SAMPLE_COLLECTED,PROCESSING,RESULT_UPLOADED",
    limit: 6,
  });
  const approved = useLabOrders({ doctorId: "me", status: "APPROVED", limit: 4 });
  const rx = usePrescriptions({ doctorId: "me", limit: 6 });
  const [selected, setSelected] = useState<Date | undefined>();

  const list = useMemo(() => todays.data?.data ?? [], [todays.data]);
  const stats = useMemo(
    () => ({
      total: list.filter((a) => a.status !== "CANCELLED").length,
      done: list.filter((a) => a.status === "COMPLETED").length,
      waiting: list.filter((a) => a.status === "CONFIRMED" || a.status === "PENDING").length,
      emergency: list.filter((a) => a.isEmergency && a.status !== "COMPLETED").length,
    }),
    [list],
  );
  const followUps = (upcoming.data?.data ?? []).filter((a) => a.type === "FOLLOW_UP");
  const calendarEvents = (upcoming.data?.data ?? []).map((a) => ({
    date: format(parseISO(a.startTime), "yyyy-MM-dd"),
    tone: a.type === "FOLLOW_UP" ? ("primary" as const) : ("warning" as const),
  }));
  const selectedList = selected
    ? (upcoming.data?.data ?? []).filter(
        (a) => format(parseISO(a.startTime), "yyyy-MM-dd") === format(selected, "yyyy-MM-dd"),
      )
    : followUps.slice(0, 5);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={format(new Date(), "EEEE, d MMMM yyyy")}
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, Dr. ${user?.lastName}`}
        actions={
          <Button asChild variant="outline">
            <Link href="/doctor/availability">
              <CalendarDays /> My availability
            </Link>
          </Button>
        }
      />
      <PatientLookup />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Today's appointments"
          value={stats.total}
          icon={Users}
          loading={todays.isLoading}
          index={0}
        />
        <StatCard
          label="Completed"
          value={stats.done}
          icon={CalendarCheck}
          tone="success"
          loading={todays.isLoading}
          index={1}
        />
        <StatCard
          label="Waiting"
          value={stats.waiting}
          icon={Clock}
          tone="info"
          loading={todays.isLoading}
          index={2}
        />
        <StatCard
          label="Emergency"
          value={stats.emergency}
          icon={Siren}
          tone={stats.emergency ? "critical" : "default"}
          loading={todays.isLoading}
          index={3}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <SectionCard
          title="Today's appointments"
          description="Sorted by time · colour-coded by status"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/doctor/appointments">View all</Link>
            </Button>
          }
          contentClassName="p-2"
        >
          {todays.error ? (
            <ErrorState error={todays.error} onRetry={() => todays.refetch()} />
          ) : todays.isLoading ? (
            <ListSkeleton rows={6} />
          ) : list.length ? (
            <div>
              {list.map((a) => (
                <AppointmentRow key={a.id} appointment={a} href={`/doctor/encounter/${a.id}`} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="No appointments today"
              description="Enjoy the quiet — new bookings will appear here in real time."
            />
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard
            title="Lab results"
            description="Pending approval and recently released"
            flush
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href="/doctor/lab-orders">All</Link>
              </Button>
            }
          >
            {labs.isLoading ? (
              <ListSkeleton rows={3} />
            ) : (
              <ul className="divide-y">
                {[...(approved.data?.data ?? []).slice(0, 2), ...(labs.data?.data ?? [])]
                  .slice(0, 6)
                  .map((o) => (
                    <li key={o.id}>
                      <Link
                        href={`/doctor/lab-orders?focus=${o.id}`}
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
                        <span className="flex shrink-0 items-center gap-1.5">
                          {o.results?.some((r) => r.values.some((v) => v.flag !== "NORMAL")) &&
                            o.status === "APPROVED" && (
                              <span
                                className="bg-critical size-2 rounded-full"
                                title="Abnormal values"
                              />
                            )}
                          <StatusBadge map={LAB_STATUS} status={o.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                {!labs.data?.data.length && !approved.data?.data.length && (
                  <EmptyState icon={FlaskConical} title="No pending lab results" className="py-6" />
                )}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Upcoming follow-ups">
            <MiniCalendar
              events={calendarEvents}
              selected={selected}
              onSelect={(d) =>
                setSelected((s) =>
                  s && format(s, "yyyy-MM-dd") === format(d, "yyyy-MM-dd") ? undefined : d,
                )
              }
            />
            <div className="mt-3 border-t pt-3">
              <p className="text-muted-foreground mb-1.5 text-[11px] font-semibold tracking-wide uppercase">
                {selected ? formatDayLabel(selected) : "Next follow-ups"}
              </p>
              {selectedList.length ? (
                <ul className="space-y-1.5">
                  {selectedList.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="truncate">{a.patient.name}</span>
                      <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                        {formatDate(a.startTime, "dd MMM")} · {formatTime(a.startTime)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-xs">Nothing scheduled.</p>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <SectionCard
        title="Recent prescriptions"
        flush
        actions={
          <Button asChild variant="ghost" size="sm">
            <Link href="/doctor/prescriptions">All</Link>
          </Button>
        }
      >
        {rx.isLoading ? (
          <ListSkeleton rows={3} />
        ) : rx.data?.data.length ? (
          <ul className="grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {rx.data.data.map((p) => (
              <li key={p.id} className="border-b px-4 py-3 sm:border-r">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-medium">{p.patient.name}</p>
                  <StatusBadge map={PRESCRIPTION_STATUS} status={p.status} />
                </div>
                <p className="text-muted-foreground mt-0.5 flex items-center gap-1 truncate text-xs">
                  <Pill className="size-3" />{" "}
                  {p.items.map((i) => i.medicineName.split(" (")[0]).join(", ")}
                </p>
                <p className="text-muted-foreground mt-0.5 font-mono text-[11px]">
                  {p.number} · {formatRelative(p.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Pill} title="No prescriptions yet" />
        )}
      </SectionCard>
    </div>
  );
}
