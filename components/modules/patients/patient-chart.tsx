"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarPlus,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  Pill,
  Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable } from "@/components/shared/data-table";
import { KeyValue, KeyValueGrid } from "@/components/shared/key-value";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState, ListSkeleton, PageSkeleton } from "@/components/shared/states";
import {
  APPOINTMENT_STATUS,
  INVOICE_STATUS,
  LAB_STATUS,
  PRESCRIPTION_STATUS,
} from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useAppointments, useMedicalRecords, usePatient, useVitalsLog } from "@/services/clinical";
import { useLabOrders, usePrescriptions } from "@/services/orders";
import { useInvoices } from "@/services/billing";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Role, type LabOrder, type MedicalRecord, type Prescription } from "@/types";
import { PatientBanner } from "./patient-banner";
import { RecordView } from "../emr/record-view";
import { VitalsDisplay } from "../emr/vitals-display";
import { LabOrderSheet } from "../lab/lab-order-sheet";
import { PrescriptionSheet } from "../prescriptions/prescription-sheet";

export function PatientChart({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const role = user!.role;
  const clinical = role === Role.DOCTOR || role === Role.NURSE;
  const billing = role === Role.RECEPTIONIST || role === Role.HOSPITAL_ADMIN;
  const { data: patient, isLoading, error, refetch } = usePatient(patientId);
  const records = useMedicalRecords(clinical ? patientId : undefined);
  const appts = useAppointments({ patientId, sort: "desc", limit: 20 });
  const labs = useLabOrders({ patientId, limit: 20 }, { enabled: clinical });
  const rx = usePrescriptions(
    { patientId, limit: 20 },
    { enabled: clinical || role === Role.HOSPITAL_ADMIN },
  );
  const vitals = useVitalsLog({ patientId, limit: 10 }, clinical);
  const invoices = useInvoices({ patientId, limit: 20 }, billing);
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [lab, setLab] = useState<LabOrder | null>(null);
  const [presc, setPresc] = useState<Prescription | null>(null);

  if (isLoading) return <PageSkeleton />;
  if (error || !patient) return <ErrorState error={error} onRetry={() => refetch()} />;
  const activeRecord = record ?? records.data?.[0] ?? null;

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/patients">
          <ArrowLeft /> Patients
        </Link>
      </Button>
      <PatientBanner patient={patient}>
        {role === Role.RECEPTIONIST && (
          <Button asChild>
            <Link href={`/reception/appointments?new=1&patientId=${patient.id}`}>
              <CalendarPlus /> Book appointment
            </Link>
          </Button>
        )}
      </PatientBanner>

      <Tabs defaultValue={clinical ? "records" : "overview"}>
        <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
          {clinical && (
            <TabsTrigger value="records">
              <ClipboardList /> Medical records
            </TabsTrigger>
          )}
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {clinical && (
            <TabsTrigger value="labs">
              <FlaskConical /> Labs
            </TabsTrigger>
          )}
          {(clinical || role === Role.HOSPITAL_ADMIN) && (
            <TabsTrigger value="rx">
              <Pill /> Prescriptions
            </TabsTrigger>
          )}
          {clinical && (
            <TabsTrigger value="vitals">
              <HeartPulse /> Vitals
            </TabsTrigger>
          )}
          {billing && (
            <TabsTrigger value="billing">
              <Receipt /> Invoices
            </TabsTrigger>
          )}
        </TabsList>

        {clinical && (
          <TabsContent value="records">
            {records.isLoading ? (
              <ListSkeleton />
            ) : records.data?.length ? (
              <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
                <Card className="h-fit overflow-hidden">
                  <ul className="divide-y">
                    {records.data.map((r) => (
                      <li key={r.id}>
                        <button
                          onClick={() => setRecord(r)}
                          className={cn(
                            "hover:bg-muted/50 w-full px-4 py-3 text-left transition-colors",
                            activeRecord?.id === r.id && "bg-accent",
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
                <Card className="p-4">
                  {activeRecord && (
                    <RecordView
                      record={activeRecord}
                      canAppend={role === Role.DOCTOR && activeRecord.doctorId === user?.doctorId}
                    />
                  )}
                </Card>
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="No medical records yet" />
            )}
          </TabsContent>
        )}

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Demographics & contact">
              <KeyValueGrid className="sm:grid-cols-2">
                <KeyValue label="Email" value={patient.email} />
                <KeyValue label="Phone" value={patient.phone} />
                <KeyValue
                  label="Address"
                  value={`${patient.address.line1}, ${patient.address.city}`}
                  className="col-span-2"
                />
                <KeyValue
                  label="State / PIN"
                  value={`${patient.address.state} ${patient.address.postalCode}`}
                />
                <KeyValue label="Registered" value={formatDate(patient.createdAt)} />
              </KeyValueGrid>
            </SectionCard>
            <SectionCard title="Emergency contact & insurance">
              <KeyValueGrid className="sm:grid-cols-2">
                <KeyValue
                  label="Contact"
                  value={`${patient.emergencyContact.name} (${patient.emergencyContact.relation})`}
                />
                <KeyValue label="Contact phone" value={patient.emergencyContact.phone} />
                <KeyValue label="Insurer" value={patient.insurance?.provider ?? "Self-pay"} />
                <KeyValue
                  label="Policy"
                  value={
                    patient.insurance
                      ? `${patient.insurance.policyNumber} · till ${formatDate(patient.insurance.validTill)}`
                      : "—"
                  }
                />
              </KeyValueGrid>
            </SectionCard>
          </div>
          <SectionCard title="Appointments" flush>
            <DataTable
              rows={appts.data?.data}
              loading={appts.isLoading}
              rowKey={(a) => a.id}
              empty={{ title: "No appointments" }}
              columns={[
                {
                  key: "date",
                  header: "Date",
                  cell: (a) => `${formatDate(a.startTime)} · ${formatTime(a.startTime)}`,
                },
                { key: "doc", header: "Doctor", cell: (a) => a.doctor.name },
                {
                  key: "dept",
                  header: "Department",
                  cell: (a) => a.department.name,
                  hideBelow: "md",
                },
                {
                  key: "reason",
                  header: "Reason",
                  cell: (a) => (
                    <span className="text-muted-foreground line-clamp-1">{a.reason}</span>
                  ),
                  hideBelow: "lg",
                },
                {
                  key: "status",
                  header: "Status",
                  cell: (a) => <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />,
                },
              ]}
            />
          </SectionCard>
        </TabsContent>

        {clinical && (
          <TabsContent value="labs">
            <Card className="overflow-hidden">
              <DataTable
                rows={labs.data?.data}
                loading={labs.isLoading}
                rowKey={(l) => l.id}
                onRowClick={setLab}
                empty={{ title: "No lab orders", icon: FlaskConical }}
                columns={[
                  {
                    key: "n",
                    header: "Order",
                    cell: (l) => (
                      <span className="font-mono text-xs whitespace-nowrap">{l.number}</span>
                    ),
                  },
                  { key: "t", header: "Tests", cell: (l) => l.tests.map((t) => t.name).join(", ") },
                  {
                    key: "d",
                    header: "Date",
                    cell: (l) => formatDate(l.createdAt),
                    hideBelow: "sm",
                  },
                  {
                    key: "s",
                    header: "Status",
                    cell: (l) => <StatusBadge map={LAB_STATUS} status={l.status} />,
                  },
                ]}
              />
            </Card>
          </TabsContent>
        )}

        <TabsContent value="rx">
          <Card className="overflow-hidden">
            <DataTable
              rows={rx.data?.data}
              loading={rx.isLoading}
              rowKey={(r) => r.id}
              onRowClick={setPresc}
              empty={{ title: "No prescriptions", icon: Pill }}
              columns={[
                {
                  key: "n",
                  header: "Rx",
                  cell: (r) => (
                    <span className="font-mono text-xs whitespace-nowrap">{r.number}</span>
                  ),
                },
                {
                  key: "m",
                  header: "Medicines",
                  cell: (r) => (
                    <span className="line-clamp-1">
                      {r.items.map((i) => i.medicineName).join(", ")}
                    </span>
                  ),
                },
                { key: "d", header: "Doctor", cell: (r) => r.doctor.name, hideBelow: "md" },
                {
                  key: "dt",
                  header: "Date",
                  cell: (r) => formatDate(r.createdAt),
                  hideBelow: "sm",
                },
                {
                  key: "s",
                  header: "Status",
                  cell: (r) => <StatusBadge map={PRESCRIPTION_STATUS} status={r.status} />,
                },
              ]}
            />
          </Card>
        </TabsContent>

        {clinical && (
          <TabsContent value="vitals" className="space-y-3">
            {vitals.isLoading ? (
              <ListSkeleton />
            ) : vitals.data?.data.length ? (
              vitals.data.data.map((v) => (
                <Card key={v.id} className="p-3">
                  <p className="text-muted-foreground mb-2 text-xs">
                    {formatDateTime(v.recordedAt)} · {v.recordedBy}{" "}
                    {v.wardName && `· ${v.wardName} ${v.bedNumber}`}
                  </p>
                  <VitalsDisplay vitals={v.vitals} />
                </Card>
              ))
            ) : (
              <EmptyState icon={HeartPulse} title="No nursing vitals recorded" />
            )}
          </TabsContent>
        )}

        {billing && (
          <TabsContent value="billing">
            <Card className="overflow-hidden">
              <DataTable
                rows={invoices.data?.data}
                loading={invoices.isLoading}
                rowKey={(i) => i.id}
                empty={{ title: "No invoices", icon: Receipt }}
                columns={[
                  {
                    key: "n",
                    header: "Invoice",
                    cell: (i) => (
                      <Link
                        href={`/invoices/${i.id}`}
                        className="font-mono text-xs font-medium whitespace-nowrap hover:underline"
                      >
                        {i.number}
                      </Link>
                    ),
                  },
                  { key: "d", header: "Date", cell: (i) => formatDate(i.createdAt) },
                  {
                    key: "t",
                    header: "Total",
                    cell: (i) => <span className="tabular-nums">{formatCurrency(i.total)}</span>,
                  },
                  {
                    key: "b",
                    header: "Balance",
                    cell: (i) => <span className="tabular-nums">{formatCurrency(i.balance)}</span>,
                    hideBelow: "sm",
                  },
                  {
                    key: "s",
                    header: "Status",
                    cell: (i) => <StatusBadge map={INVOICE_STATUS} status={i.status} />,
                  },
                ]}
              />
            </Card>
          </TabsContent>
        )}
      </Tabs>
      <LabOrderSheet order={lab} onOpenChange={(o) => !o && setLab(null)} />
      <PrescriptionSheet rx={presc} onOpenChange={(o) => !o && setPresc(null)} />
    </div>
  );
}
