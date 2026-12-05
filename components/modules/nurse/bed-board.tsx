"use client";

import { useState } from "react";
import { BedDouble, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { SectionCard } from "@/components/shared/section-card";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { BED_STATUS } from "@/constants/status";
import { useUpdateBed, useWards } from "@/services/admin";
import { formatCurrency, formatRelative } from "@/lib/format";
import { roomStayCharge } from "@/lib/billing";
import { cn } from "@/lib/utils";
import type { Bed, BedStatus, Patient, Ward } from "@/types";
import { PatientPicker } from "../patients/patient-picker";

const tone: Record<BedStatus, string> = {
  AVAILABLE: "border-success/40 bg-success/[0.07] hover:bg-success/15",
  OCCUPIED: "border-info/40 bg-info/[0.07] hover:bg-info/15",
  CLEANING: "border-warning/50 bg-warning/10 hover:bg-warning/20",
  MAINTENANCE: "border-border bg-muted hover:bg-muted/70",
};

/** Ward & bed management board (Nurse ward management / Admin beds). */
export function BedBoard() {
  const { data, isLoading, error, refetch } = useWards();
  const [sel, setSel] = useState<{ ward: Ward; bed: Bed } | null>(null);
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (isLoading) return <ListSkeleton rows={6} />;
  if (!data?.length) return <EmptyState icon={BedDouble} title="No wards configured" />;
  const all = data.flatMap((w) => w.beds);
  const count = (s: BedStatus) => all.filter((b) => b.status === s).length;
  // A patient can be in only one bed, so admitted patients are left out of the admit list.
  const admittedIds = all
    .filter((b) => b.status === "OCCUPIED" && b.patientId)
    .map((b) => b.patientId!);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {(Object.keys(BED_STATUS) as BedStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-sm", BED_STATUS[s].dot)} /> {BED_STATUS[s].label}{" "}
            <span className="font-semibold tabular-nums">{count(s)}</span>
          </span>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.map((w) => {
          const occ = w.beds.filter((b) => b.status === "OCCUPIED").length;
          return (
            <SectionCard
              key={w.id}
              title={w.name}
              description={`${w.departmentName} · ${w.floor} · ${w.type.replace("_", " ").toLowerCase()} · ${formatCurrency(w.dailyRate)}/day`}
              actions={
                <div className="w-28 text-right">
                  <p className="text-xs font-medium tabular-nums">
                    {occ}/{w.beds.length} occupied
                  </p>
                  <Progress
                    value={(occ / w.beds.length) * 100}
                    className="mt-1"
                    aria-label={`${w.name} occupancy`}
                  />
                </div>
              }
            >
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {w.beds.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSel({ ward: w, bed: b })}
                    className={cn(
                      "focus-visible:ring-ring/50 min-h-[62px] rounded-md border p-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none",
                      tone[b.status],
                    )}
                  >
                    <p className="font-mono text-[11px] font-semibold whitespace-nowrap">
                      {b.number}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight">
                      {b.patientName ?? (
                        <span className="text-muted-foreground">{BED_STATUS[b.status].label}</span>
                      )}
                      {b.patientName && (
                        <span className="sr-only">, {BED_STATUS[b.status].label}</span>
                      )}
                    </p>
                  </button>
                ))}
              </div>
            </SectionCard>
          );
        })}
      </div>
      <BedDialog sel={sel} admittedIds={admittedIds} onClose={() => setSel(null)} />
    </div>
  );
}

function BedDialog({
  sel,
  admittedIds,
  onClose,
}: {
  sel: { ward: Ward; bed: Bed } | null;
  admittedIds: string[];
  onClose: () => void;
}) {
  const update = useUpdateBed();
  const [patient, setPatient] = useState<Patient | null>(null);
  const bed = sel?.bed;
  const act = (status: BedStatus, patientId?: string) =>
    update.mutate(
      { wardId: sel!.ward.id, bedId: bed!.id, status, patientId },
      {
        onSuccess: () => {
          setPatient(null);
          onClose();
        },
      },
    );

  return (
    <Dialog open={!!sel} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        {bed && (
          <>
            <DialogHeader>
              <DialogTitle>
                Bed {bed.number} · {sel!.ward.name}
              </DialogTitle>
              <DialogDescription>
                {BED_STATUS[bed.status].label}
                {bed.patientName &&
                  ` — ${bed.patientName}, admitted ${formatRelative(bed.admittedAt!)}`}
              </DialogDescription>
            </DialogHeader>
            {bed.status === "AVAILABLE" && (
              <div className="space-y-2">
                <p className="text-[13px] font-medium">Admit patient</p>
                <PatientPicker value={patient} onChange={setPatient} excludeIds={admittedIds} />
              </div>
            )}
            {bed.status === "OCCUPIED" && bed.admittedAt && (
              <RoomChargePreview admittedAt={bed.admittedAt} dailyRate={sel!.ward.dailyRate} />
            )}
            <DialogFooter className="flex-wrap gap-2">
              {update.isPending && <Loader2 className="size-4 animate-spin self-center" />}
              {bed.status === "AVAILABLE" && (
                <>
                  <Button variant="outline" onClick={() => act("MAINTENANCE")}>
                    Maintenance
                  </Button>
                  <Button disabled={!patient} onClick={() => act("OCCUPIED", patient!.id)}>
                    Admit to bed
                  </Button>
                </>
              )}
              {bed.status === "OCCUPIED" && (
                <Button onClick={() => act("CLEANING")}>Discharge → cleaning</Button>
              )}
              {(bed.status === "CLEANING" || bed.status === "MAINTENANCE") && (
                <Button onClick={() => act("AVAILABLE")}>Mark available</Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Shows what discharge will bill before the nurse confirms (PRD §7.7 room charges). */
function RoomChargePreview({ admittedAt, dailyRate }: { admittedAt: string; dailyRate: number }) {
  const { days, amount } = roomStayCharge(admittedAt, new Date(), dailyRate);
  return (
    <div className="bg-muted/50 rounded-md px-3 py-2 text-[13px]">
      <p>
        Discharge bills <span className="font-semibold tabular-nums">{days}</span> day
        {days > 1 ? "s" : ""} × {formatCurrency(dailyRate)} ={" "}
        <span className="font-semibold tabular-nums">{formatCurrency(amount)}</span>
      </p>
    </div>
  );
}
