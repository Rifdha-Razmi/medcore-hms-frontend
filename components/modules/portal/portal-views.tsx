"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  CreditCard,
  Download,
  FlaskConical,
  Pill,
  Stethoscope,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { APPOINTMENT_STATUS, PRESCRIPTION_STATUS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useAppointments, useMedicalRecords } from "@/services/clinical";
import { usePdfDownload, useLabOrders, usePrescriptions } from "@/services/orders";
import { useInvoices } from "@/services/billing";
import { formatCurrency, formatDate, formatDayLabel, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LabOrder, MedicalRecord } from "@/types";
import { BookAppointmentForm } from "../appointments/book-appointment-form";
import { RecordView } from "../emr/record-view";
import { LabOrderSheet } from "../lab/lab-order-sheet";

export function PortalHome() {
  const pdf = usePdfDownload();
  const { user } = useAuth();
  const today = format(new Date(), "yyyy-MM-dd");
  const upcoming = useAppointments({ from: today, status: "PENDING,CONFIRMED", limit: 3 });
  const reports = useLabOrders({ limit: 3 });
  const rx = usePrescriptions({ limit: 3 });
  const due = useInvoices({ status: "FINALISED,PARTIALLY_PAID", limit: 5 });
  const next = upcoming.data?.data[0];
  const outstanding = (due.data?.data ?? []).reduce((s, i) => s + i.balance, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Hello, ${user?.firstName}`}
        description={user?.hospital?.name}
        actions={
          <Button asChild>
            <Link href="/portal/appointments?book=1">
              <CalendarPlus /> Book appointment
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="relative overflow-hidden p-5 lg:col-span-2">
          <div
            aria-hidden
            className="bg-primary/10 absolute -top-10 -right-10 size-40 rounded-full"
          />
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Next appointment
          </p>
          {upcoming.isLoading ? (
            <ListSkeleton rows={1} className="p-0 pt-3" />
          ) : next ? (
            <div className="relative mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-2xl font-semibold tracking-tight">
                  {formatDayLabel(next.startTime)} · {formatTime(next.startTime)}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm">
                  <Stethoscope className="text-primary size-4" /> {next.doctor.name} ·{" "}
                  {next.department.name}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">{next.reason}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge map={APPOINTMENT_STATUS} status={next.status} />
              </div>
            </div>
          ) : (
            <div className="relative mt-2">
              <p className="text-muted-foreground text-sm">No upcoming appointments.</p>
              <Button asChild size="sm" className="mt-3">
                <Link href="/portal/appointments?book=1">Book now</Link>
              </Button>
            </div>
          )}
        </Card>
        <Card className={cn("p-5", outstanding > 0 && "border-warning/50")}>
          <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            Amount due
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatCurrency(outstanding, true)}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {due.data?.meta.total ?? 0} unpaid invoice(s)
          </p>
          <Button
            asChild
            size="sm"
            variant={outstanding > 0 ? "default" : "outline"}
            className="mt-3"
          >
            <Link href="/portal/invoices?status=FINALISED%2CPARTIALLY_PAID">
              <CreditCard /> {outstanding > 0 ? "Pay now" : "View invoices"}
            </Link>
          </Button>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Latest lab reports"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/portal/reports">All</Link>
            </Button>
          }
        >
          {reports.isLoading ? (
            <ListSkeleton rows={3} />
          ) : reports.data?.data.length ? (
            <ul className="divide-y">
              {reports.data.data.map((o) => {
                const abnormal = o.results?.some((r) => r.values.some((v) => v.flag !== "NORMAL"));
                return (
                  <li key={o.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {o.tests.map((t) => t.name).join(", ")}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {formatDate(o.updatedAt)} · {o.doctor.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {abnormal && (
                        <TriangleAlert
                          className="text-critical size-4"
                          aria-label="Values outside range"
                        />
                      )}
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Download report"
                        onClick={() => pdf.labReport(o)}
                      >
                        <Download />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={FlaskConical} title="No reports yet" className="py-6" />
          )}
        </SectionCard>
        <SectionCard
          title="Prescriptions"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/portal/prescriptions">All</Link>
            </Button>
          }
        >
          {rx.isLoading ? (
            <ListSkeleton rows={3} />
          ) : rx.data?.data.length ? (
            <ul className="divide-y">
              {rx.data.data.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {p.items.map((i) => i.medicineName.split(" (")[0]).join(", ")}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(p.createdAt)} · {p.doctor.name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge map={PRESCRIPTION_STATUS} status={p.status} />
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Download prescription"
                      onClick={() => pdf.prescription(p)}
                    >
                      <Download />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Pill} title="No prescriptions" className="py-6" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function PortalAppointments({ initialBook }: { initialBook?: boolean }) {
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [book, setBook] = useState(!!initialBook);
  const today = format(new Date(), "yyyy-MM-dd");
  const q = useAppointments(
    tab === "upcoming"
      ? { from: today, status: "PENDING,CONFIRMED,IN_PROGRESS", limit: 50 }
      : { to: today, sort: "desc", limit: 50 },
  );
  const list = (q.data?.data ?? []).filter((a) =>
    tab === "past" ? parseISO(a.endTime) < new Date() : true,
  );
  return (
    <div>
      <PageHeader
        title="Appointments"
        actions={
          <Button onClick={() => setBook(true)}>
            <CalendarPlus /> Book appointment
          </Button>
        }
      />
      <FilterTabs
        className="mb-3 w-fit"
        value={tab}
        onChange={setTab}
        options={[
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
        ]}
      />
      <Card className="overflow-hidden">
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.isLoading ? (
          <ListSkeleton />
        ) : list.length ? (
          <ul className="divide-y">
            {list.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="bg-muted/40 flex w-20 shrink-0 flex-col items-center rounded-md border py-1.5">
                  <span className="text-primary text-[11px] font-semibold uppercase">
                    {format(parseISO(a.startTime), "MMM")}
                  </span>
                  <span className="text-xl font-semibold tabular-nums">
                    {format(parseISO(a.startTime), "d")}
                  </span>
                  <span className="text-muted-foreground text-[11px]">
                    {format(parseISO(a.startTime), "EEE")}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {a.doctor.name}{" "}
                    <span className="text-muted-foreground font-normal">· {a.department.name}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatTime(a.startTime)} – {formatTime(a.endTime)} · {a.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title={tab === "upcoming" ? "No upcoming appointments" : "No past appointments"}
            action={
              tab === "upcoming" ? (
                <Button size="sm" onClick={() => setBook(true)}>
                  Book one
                </Button>
              ) : undefined
            }
          />
        )}
      </Card>
      <Dialog open={book} onOpenChange={setBook}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Book an appointment</DialogTitle>
            <DialogDescription>
              Choose a department, doctor and an available slot.
            </DialogDescription>
          </DialogHeader>
          <BookAppointmentForm
            mode="patient"
            onBooked={() => {
              setBook(false);
              setTab("upcoming");
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PortalRecords() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useMedicalRecords(user?.patientId);
  const [sel, setSel] = useState<MedicalRecord | null>(null);
  const active = sel ?? data?.[0] ?? null;
  return (
    <div>
      <PageHeader title="Medical records" />
      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isLoading ? (
        <ListSkeleton />
      ) : data?.length ? (
        <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card className="h-fit overflow-hidden">
            <ul className="divide-y">
              {data.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => setSel(r)}
                    className={cn(
                      "hover:bg-muted/50 w-full px-4 py-3 text-left",
                      active?.id === r.id && "bg-accent",
                    )}
                  >
                    <p className="text-[13px] font-medium">{r.diagnoses[0]?.description}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(r.createdAt)} · {r.doctorName}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">{active && <RecordView record={active} />}</Card>
        </div>
      ) : (
        <EmptyState icon={ClipboardList} title="No medical records yet" />
      )}
    </div>
  );
}

export function PortalReports() {
  const pdf = usePdfDownload();
  const q = useLabOrders({ limit: 50 });
  const [open, setOpen] = useState<LabOrder | null>(null);
  return (
    <div>
      <PageHeader title="Lab reports" />
      <Card className="overflow-hidden">
        {q.isLoading ? (
          <ListSkeleton />
        ) : q.data?.data.length ? (
          <ul className="divide-y">
            {q.data.data.map((o) => {
              const flags =
                o.results?.flatMap((r) => r.values).filter((v) => v.flag !== "NORMAL").length ?? 0;
              return (
                <li
                  key={o.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button className="min-w-0 text-left" onClick={() => setOpen(o)}>
                    <p className="text-sm font-medium hover:underline">
                      {o.tests.map((t) => t.name).join(", ")}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      <span className="font-mono">{o.number}</span> · {formatDate(o.updatedAt)} ·{" "}
                      {o.doctor.name}
                    </p>
                  </button>
                  <div className="flex items-center gap-2">
                    {flags > 0 ? (
                      <span className="text-critical inline-flex items-center gap-1 text-xs font-medium">
                        <TriangleAlert className="size-3.5" /> {flags} outside range
                      </span>
                    ) : (
                      <span className="text-success text-xs">All within range</span>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setOpen(o)}>
                      View
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => pdf.labReport(o)}>
                      <Download /> PDF
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={FlaskConical} title="No reports yet" />
        )}
      </Card>
      <LabOrderSheet order={open} onOpenChange={(o) => !o && setOpen(null)} />
    </div>
  );
}

export function PortalInvoiceSummary() {
  const q = useInvoices({ limit: 50 });
  const totals = useMemo(() => {
    const list = q.data?.data ?? [];
    return {
      paid: list.reduce((s, i) => s + i.amountPaid, 0),
      due: list.reduce((s, i) => s + i.balance, 0),
    };
  }, [q.data]);
  return (
    <div className="mb-4 grid grid-cols-2 gap-3">
      <Card className="p-4">
        <p className="text-muted-foreground text-xs">Total paid</p>
        <p className="mt-1 text-xl font-semibold tabular-nums">{formatCurrency(totals.paid)}</p>
      </Card>
      <Card className="p-4">
        <p className="text-muted-foreground text-xs">Outstanding</p>
        <p
          className={cn(
            "mt-1 text-xl font-semibold tabular-nums",
            totals.due > 0 && "text-critical",
          )}
        >
          {formatCurrency(totals.due)}
        </p>
      </Card>
    </div>
  );
}
