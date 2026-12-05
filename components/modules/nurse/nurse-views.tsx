"use client";

import Link from "next/link";
import { BedDouble, HeartPulse, Syringe, TriangleAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ListSkeleton } from "@/components/shared/states";
import { useMedicationLog, useVitalsLog } from "@/services/clinical";
import { useWards } from "@/services/admin";
import { vitalTone } from "@/lib/clinical";
import { formatDateTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VitalsEntry } from "@/types";
import { VitalsDisplay } from "../emr/vitals-display";
import { VitalsForm } from "./vitals-form";
import { MedicationForm } from "./medication-form";
import { BedBoard } from "./bed-board";

const isAbnormal = (v: VitalsEntry) =>
  (["bpSystolic", "bpDiastolic", "pulse", "temperature", "spo2", "respiratoryRate"] as const).some(
    (k) => vitalTone(k, v.vitals[k]) !== "normal",
  );

export function NurseDashboard() {
  const wards = useWards();
  const vitals = useVitalsLog({ limit: 60 });
  const meds = useMedicationLog({ limit: 6 });
  const beds = wards.data?.flatMap((w) => w.beds) ?? [];
  const latest = new Map<string, VitalsEntry>();
  vitals.data?.data.forEach((v) => !latest.has(v.patientId) && latest.set(v.patientId, v));
  const flagged = [...latest.values()].filter(isAbnormal);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nursing station"
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/nurse/medications">
                <Syringe /> Medication note
              </Link>
            </Button>
            <Button asChild>
              <Link href="/nurse/vitals">
                <HeartPulse /> Record vitals
              </Link>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Inpatients"
          value={beds.filter((b) => b.status === "OCCUPIED").length}
          icon={Users}
          loading={wards.isLoading}
          index={0}
        />
        <StatCard
          label="Beds available"
          value={beds.filter((b) => b.status === "AVAILABLE").length}
          icon={BedDouble}
          tone="success"
          loading={wards.isLoading}
          index={1}
        />
        <StatCard
          label="Abnormal vitals"
          value={flagged.length}
          icon={TriangleAlert}
          tone={flagged.length ? "critical" : "default"}
          loading={vitals.isLoading}
          index={2}
        />
        <StatCard
          label="Meds charted today"
          value={meds.data?.meta.total ?? 0}
          icon={Syringe}
          tone="info"
          loading={meds.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <SectionCard
          title="Early-warning watchlist"
          description="Latest vitals outside normal range"
          flush
        >
          {vitals.isLoading ? (
            <ListSkeleton />
          ) : flagged.length ? (
            <ul className="divide-y">
              {flagged.map((v) => (
                <li key={v.id} className="space-y-2 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/patients/${v.patientId}`}
                      className="text-[13px] font-medium hover:underline"
                    >
                      {v.patientName}
                    </Link>
                    <span className="text-muted-foreground text-xs">
                      {v.wardName} · {v.bedNumber} · {formatRelative(v.recordedAt)}
                    </span>
                  </div>
                  <VitalsDisplay
                    vitals={v.vitals}
                    className="grid-cols-3 sm:grid-cols-6 [&>div:nth-child(n+7)]:hidden"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={HeartPulse} title="All recorded vitals are within range" />
          )}
        </SectionCard>
        <SectionCard
          title="Recent medication notes"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/nurse/medications">All</Link>
            </Button>
          }
        >
          {meds.isLoading ? (
            <ListSkeleton rows={3} />
          ) : (
            <ul className="divide-y">
              {meds.data?.data.map((m) => (
                <li key={m.id} className="px-4 py-2.5">
                  <p className="text-[13px] font-medium">
                    {m.medicine}{" "}
                    <span className="text-muted-foreground text-xs font-normal">
                      · {m.dose} {m.route}
                    </span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {m.patientName} · {m.nurseName} · {formatRelative(m.administeredAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function NurseVitalsPage() {
  const log = useVitalsLog({ limit: 20 });
  return (
    <div>
      <PageHeader title="Record vitals" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-4">
          <VitalsForm />
        </Card>
        <SectionCard title="Recent entries" flush>
          <DataTable
            rows={log.data?.data}
            loading={log.isLoading}
            rowKey={(v) => v.id}
            rowClassName={(v) => (isAbnormal(v) ? "bg-critical/[0.04]" : undefined)}
            columns={[
              {
                key: "p",
                header: "Patient",
                cell: (v) => (
                  <div>
                    <p className="font-medium">{v.patientName}</p>
                    <p className="text-muted-foreground text-xs">
                      {v.wardName} {v.bedNumber}
                    </p>
                  </div>
                ),
              },
              {
                key: "bp",
                header: "BP",
                cell: (v) => (
                  <span
                    className={cn(
                      "tabular-nums",
                      vitalTone("bpSystolic", v.vitals.bpSystolic) !== "normal" &&
                        "text-critical font-semibold",
                    )}
                  >
                    {v.vitals.bpSystolic}/{v.vitals.bpDiastolic}
                  </span>
                ),
              },
              {
                key: "hr",
                header: "HR",
                cell: (v) => (
                  <span
                    className={cn(
                      "tabular-nums",
                      vitalTone("pulse", v.vitals.pulse) !== "normal" &&
                        "text-critical font-semibold",
                    )}
                  >
                    {v.vitals.pulse}
                  </span>
                ),
              },
              {
                key: "spo2",
                header: "SpO₂",
                cell: (v) => (
                  <span
                    className={cn(
                      "tabular-nums",
                      vitalTone("spo2", v.vitals.spo2) !== "normal" &&
                        "text-critical font-semibold",
                    )}
                  >
                    {v.vitals.spo2}%
                  </span>
                ),
              },
              {
                key: "t",
                header: "Temp",
                cell: (v) => (
                  <span
                    className={cn(
                      "tabular-nums",
                      vitalTone("temperature", v.vitals.temperature) !== "normal" &&
                        "text-critical font-semibold",
                    )}
                  >
                    {v.vitals.temperature?.toFixed(1)}
                  </span>
                ),
                hideBelow: "sm",
              },
              {
                key: "at",
                header: "Recorded",
                cell: (v) => (
                  <span className="text-muted-foreground text-xs">
                    {formatRelative(v.recordedAt)}
                  </span>
                ),
                hideBelow: "md",
              },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  );
}

export function NurseMedicationsPage() {
  const log = useMedicationLog({ limit: 25 });
  return (
    <div>
      <PageHeader title="Medication administration" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="p-4">
          <MedicationForm />
        </Card>
        <SectionCard title="Administration record" flush>
          <DataTable
            rows={log.data?.data}
            loading={log.isLoading}
            rowKey={(m) => m.id}
            empty={{ title: "No medication notes yet", icon: Syringe }}
            columns={[
              { key: "p", header: "Patient", cell: (m) => m.patientName },
              {
                key: "m",
                header: "Medicine",
                cell: (m) => (
                  <div>
                    <p className="font-medium">{m.medicine}</p>
                    <p className="text-muted-foreground text-xs">
                      {m.dose} · {m.route}
                    </p>
                  </div>
                ),
              },
              { key: "by", header: "Given by", cell: (m) => m.nurseName, hideBelow: "md" },
              {
                key: "at",
                header: "Time",
                cell: (m) => (
                  <span className="text-muted-foreground text-xs whitespace-nowrap">
                    {formatDateTime(m.administeredAt)}
                  </span>
                ),
              },
            ]}
          />
        </SectionCard>
      </div>
    </div>
  );
}

export function WardManagementPage() {
  return (
    <div>
      <PageHeader title="Ward management" />
      <BedBoard />
    </div>
  );
}
