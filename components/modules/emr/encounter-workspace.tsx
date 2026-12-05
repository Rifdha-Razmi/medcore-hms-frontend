"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  Pill,
  Play,
  Siren,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/shared/states";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { APPOINTMENT_STATUS, LAB_STATUS, PRESCRIPTION_STATUS } from "@/constants/status";
import { formatDate, formatDateTime, formatRelative, formatTime } from "@/lib/format";
import { useEncounter, useUpdateAppointmentStatus } from "@/services/clinical";
import { usePdfDownload } from "@/services/orders";
import { AppointmentStatus } from "@/types";
import { PatientBanner } from "../patients/patient-banner";
import { LabOrderForm } from "../lab/lab-order-form";
import { LabResultTable } from "../lab/lab-result-table";
import { LabTimeline } from "../lab/lab-timeline";
import { PrescriptionDocument } from "../prescriptions/prescription-document";
import { PrescriptionForm } from "../prescriptions/prescription-form";
import { EmrForm } from "./emr-form";
import { RecordView } from "./record-view";
import { VitalsDisplay } from "./vitals-display";

/** The doctor's encounter workspace: EMR → prescription → lab orders → complete. */
export function EncounterWorkspace({ appointmentId }: { appointmentId: string }) {
  const pdf = usePdfDownload();
  const { data, isLoading, error, refetch } = useEncounter(appointmentId);
  const update = useUpdateAppointmentStatus();
  const [tab, setTab] = useState("note");
  const [showLabForm, setShowLabForm] = useState(false);

  if (isLoading) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const { appointment: a, patient, record, prescription, labOrders, history, latestVitals } = data;
  const active = a.status === AppointmentStatus.IN_PROGRESS;
  const canEdit = active || a.status === AppointmentStatus.COMPLETED;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/doctor/appointments">
            <ArrowLeft /> Appointments
          </Link>
        </Button>
        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          {a.isEmergency && (
            <span className="bg-critical inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white uppercase dark:bg-red-700">
              <Siren className="size-3" /> Emergency
            </span>
          )}
          <span>
            {formatDate(a.startTime, "EEE dd MMM")} · {formatTime(a.startTime)} ·{" "}
            {a.department.name}
          </span>
          <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
        </div>
      </div>

      <PatientBanner patient={patient}>
        {a.status === AppointmentStatus.CONFIRMED && (
          <Button
            onClick={() =>
              update.mutate({ id: a.id, status: AppointmentStatus.IN_PROGRESS, version: a.version })
            }
            disabled={update.isPending}
          >
            <Play /> Start encounter
          </Button>
        )}
        {active && (
          <ConfirmDialog
            trigger={
              <Button disabled={!record}>
                <CheckCircle2 /> Complete encounter
              </Button>
            }
            title="Complete this encounter?"
            description="The appointment will be marked completed and a draft invoice sent to billing."
            confirmLabel="Complete"
            onConfirm={() =>
              update.mutateAsync({
                id: a.id,
                status: AppointmentStatus.COMPLETED,
                version: a.version,
              })
            }
          />
        )}
      </PatientBanner>

      <div className="bg-muted/30 rounded-md border border-dashed px-3 py-2 text-[13px]">
        <span className="font-medium">Reason for visit:</span>{" "}
        <span className="text-muted-foreground">{a.reason}</span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="min-w-0 p-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
              <TabsTrigger value="note">
                <ClipboardList /> Clinical note
              </TabsTrigger>
              <TabsTrigger value="rx" disabled={!record}>
                <Pill /> Prescription
              </TabsTrigger>
              <TabsTrigger value="lab" disabled={!record}>
                <FlaskConical /> Lab orders {labOrders.length > 0 && `(${labOrders.length})`}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="note" className="pt-2">
              {record ? (
                <RecordView record={record} canAppend={canEdit} />
              ) : active ? (
                <EmrForm
                  appointmentId={a.id}
                  patient={patient}
                  prefillVitals={latestVitals?.vitals}
                  onSaved={() => setTab("rx")}
                />
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title={
                    a.status === AppointmentStatus.CONFIRMED
                      ? "Start the encounter to document"
                      : "No clinical note"
                  }
                  description={
                    a.status === AppointmentStatus.CONFIRMED
                      ? "The medical record is created when the encounter starts (PENDING → CONFIRMED → IN PROGRESS)."
                      : "This appointment has no medical record."
                  }
                />
              )}
            </TabsContent>

            <TabsContent value="rx" className="pt-2">
              {prescription ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge map={PRESCRIPTION_STATUS} status={prescription.status} />
                      <span className="text-muted-foreground text-xs">
                        Sent to pharmacy {formatRelative(prescription.createdAt)}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => pdf.prescription(prescription)}
                    >
                      <Download /> Download PDF
                    </Button>
                  </div>
                  <div className="overflow-hidden rounded-md border">
                    <PrescriptionDocument rx={prescription} />
                  </div>
                </div>
              ) : record && canEdit ? (
                <PrescriptionForm
                  medicalRecordId={record.id}
                  allergies={patient.allergies}
                  onIssued={() => setTab("lab")}
                />
              ) : (
                <EmptyState icon={Pill} title="No prescription issued" />
              )}
            </TabsContent>

            <TabsContent value="lab" className="space-y-4 pt-2">
              {labOrders.map((o) => (
                <div key={o.id} className="rounded-md border p-3">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[13px] font-medium">
                        {o.tests.map((t) => t.name).join(", ")}
                      </p>
                      <p className="text-muted-foreground font-mono text-[11px]">
                        {o.number} · {o.priority}
                      </p>
                    </div>
                    <StatusBadge map={LAB_STATUS} status={o.status} />
                  </div>
                  <LabTimeline order={o} />
                  {o.status === "APPROVED" && o.results && (
                    <div className="mt-3">
                      <LabResultTable results={o.results} />
                    </div>
                  )}
                </div>
              ))}
              {record && canEdit && (showLabForm || labOrders.length === 0) ? (
                <div className="rounded-md border p-3">
                  <p className="mb-3 text-sm font-semibold">New lab order</p>
                  <LabOrderForm
                    medicalRecordId={record.id}
                    onCreated={() => setShowLabForm(false)}
                  />
                </div>
              ) : (
                record &&
                canEdit && (
                  <Button variant="outline" size="sm" onClick={() => setShowLabForm(true)}>
                    <FlaskConical /> Order more tests
                  </Button>
                )
              )}
            </TabsContent>
          </Tabs>
        </Card>

        <aside className="space-y-4">
          <SectionCard
            title="Latest nursing vitals"
            description={
              latestVitals
                ? `${latestVitals.recordedBy} · ${formatRelative(latestVitals.recordedAt)}`
                : undefined
            }
          >
            {latestVitals ? (
              <VitalsDisplay vitals={latestVitals.vitals} className="grid-cols-2" />
            ) : (
              <p className="text-muted-foreground text-xs">No nursing vitals recorded.</p>
            )}
          </SectionCard>
          <SectionCard title="Previous visits" flush>
            {history.length ? (
              <ul className="divide-y">
                {history.map((h) => (
                  <li key={h.id} className="px-4 py-2.5">
                    <p className="flex items-center justify-between text-[13px] font-medium">
                      {h.diagnoses[0]?.description}
                      {h.diagnoses[0]?.icd10Code && (
                        <span className="text-muted-foreground font-mono text-[11px]">
                          {h.diagnoses[0].icd10Code}
                        </span>
                      )}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(h.createdAt)} · {h.doctorName}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={History} title="First visit" className="py-6" />
            )}
            <div className="border-t p-2">
              <Button asChild variant="ghost" size="sm" className="w-full">
                <Link href={`/patients/${patient.id}`}>
                  <FileText /> Open full chart
                </Link>
              </Button>
            </div>
          </SectionCard>
          {record && (
            <SectionCard title="Encounter summary">
              <ul className="space-y-1.5 text-[13px]">
                <li className="flex items-center gap-2">
                  <HeartPulse className="text-success size-4" /> Clinical note signed{" "}
                  {formatDateTime(record.createdAt)}
                </li>
                <li className="flex items-center gap-2">
                  <Pill
                    className={
                      prescription ? "text-success size-4" : "text-muted-foreground size-4"
                    }
                  />{" "}
                  {prescription ? `Prescription ${prescription.number}` : "No prescription yet"}
                </li>
                <li className="flex items-center gap-2">
                  <FlaskConical
                    className={
                      labOrders.length ? "text-success size-4" : "text-muted-foreground size-4"
                    }
                  />{" "}
                  {labOrders.length} lab order(s)
                </li>
              </ul>
            </SectionCard>
          )}
        </aside>
      </div>
    </div>
  );
}
