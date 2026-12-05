"use client";

import Link from "next/link";
import { Siren } from "lucide-react";
import { APPOINTMENT_STATUS } from "@/constants/status";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Appointment } from "@/types";
import { AppointmentActions } from "./appointment-actions";

/** Timeline row — colour-coded by status (PRD §09 Doctor dashboard). */
export function AppointmentRow({
  appointment: a,
  showDoctor,
  actions = true,
  href,
}: {
  appointment: Appointment;
  showDoctor?: boolean;
  actions?: boolean;
  href?: string;
}) {
  const s = APPOINTMENT_STATUS[a.status];
  const body = (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <div className="w-16 shrink-0 pt-0.5 text-right">
        <p className="text-[13px] font-semibold tabular-nums">{formatTime(a.startTime)}</p>
        <p className="text-muted-foreground text-[11px] tabular-nums">{formatTime(a.endTime)}</p>
      </div>
      <div className="relative flex flex-col items-center self-stretch">
        <span
          className={cn(
            "ring-card mt-1.5 size-2.5 rounded-full ring-4",
            a.isEmergency ? "bg-critical" : s.dot,
          )}
        />
        <span className="bg-border w-px flex-1" />
      </div>
      <div className="min-w-0 flex-1 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-[13px] font-medium">{a.patient.name}</p>
          <span className="text-muted-foreground font-mono text-[11px]">{a.patient.mrn}</span>
          {a.isEmergency && (
            <span className="bg-critical inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase dark:bg-red-700">
              <Siren className="size-3" /> Emergency
            </span>
          )}
          {a.type === "FOLLOW_UP" && (
            <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px] font-medium">
              Follow-up
            </span>
          )}
        </div>
        <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
          {showDoctor ? `${a.doctor.name} · ${a.department.name} · ` : ""}
          {a.reason}
        </p>
      </div>
    </div>
  );
  return (
    <div
      className={cn(
        "group hover:bg-muted/50 flex items-start gap-3 rounded-md px-2 py-2 transition-colors",
        a.status === "IN_PROGRESS" && "bg-chart-4/[0.06]",
        a.isEmergency && a.status !== "COMPLETED" && "bg-critical/[0.05]",
      )}
    >
      {href ? (
        <Link
          href={href}
          className="focus-visible:ring-ring/50 flex min-w-0 flex-1 rounded-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          {body}
        </Link>
      ) : (
        body
      )}
      <div className="flex shrink-0 items-center gap-2">
        <StatusBadge map={APPOINTMENT_STATUS} status={a.status} className="hidden sm:inline-flex" />
        {actions && <AppointmentActions appointment={a} />}
      </div>
    </div>
  );
}
