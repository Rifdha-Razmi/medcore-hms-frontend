"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, MoreHorizontal, Play, Stethoscope, UserX, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { APPOINTMENT_TRANSITIONS } from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import { useUpdateAppointmentStatus } from "@/services/clinical";
import { AppointmentStatus, Role, type Appointment } from "@/types";

/** Status lifecycle actions — PENDING → CONFIRMED → IN_PROGRESS → COMPLETED | CANCELLED | NO_SHOW. */
export function AppointmentActions({
  appointment: a,
  compact = true,
}: {
  appointment: Appointment;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const update = useUpdateAppointmentStatus();
  const allowed = APPOINTMENT_TRANSITIONS[a.status];
  const isDoctor = user?.role === Role.DOCTOR;

  // mutateAsync resolves even if this row unmounts (e.g. it leaves a filtered list after the update).
  const set = (status: AppointmentStatus, after?: () => void) =>
    update
      .mutateAsync({ id: a.id, status, version: a.version })
      .then(() => after?.())
      .catch(() => undefined);

  const canStart = isDoctor && allowed.includes(AppointmentStatus.IN_PROGRESS);
  const openEncounter = () => router.push(`/doctor/encounter/${a.id}`);

  const primary =
    isDoctor && a.status === AppointmentStatus.IN_PROGRESS ? (
      <Button size="sm" onClick={openEncounter}>
        <Stethoscope /> Open
      </Button>
    ) : canStart ? (
      <Button
        size="sm"
        disabled={update.isPending}
        onClick={() => set(AppointmentStatus.IN_PROGRESS, openEncounter)}
      >
        <Play /> Start
      </Button>
    ) : !isDoctor && allowed.includes(AppointmentStatus.CONFIRMED) ? (
      <Button
        size="sm"
        variant="outline"
        disabled={update.isPending}
        onClick={() => set(AppointmentStatus.CONFIRMED)}
      >
        <CheckCircle2 /> Confirm
      </Button>
    ) : isDoctor && a.status === AppointmentStatus.COMPLETED ? (
      <Button size="sm" variant="ghost" onClick={openEncounter}>
        View
      </Button>
    ) : null;

  const menuItems = [
    isDoctor &&
      allowed.includes(AppointmentStatus.CONFIRMED) && {
        label: "Confirm",
        icon: CheckCircle2,
        status: AppointmentStatus.CONFIRMED,
      },
    allowed.includes(AppointmentStatus.NO_SHOW) && {
      label: "Mark no-show",
      icon: UserX,
      status: AppointmentStatus.NO_SHOW,
    },
    allowed.includes(AppointmentStatus.CANCELLED) && {
      label: "Cancel appointment",
      icon: XCircle,
      status: AppointmentStatus.CANCELLED,
      destructive: true,
    },
  ].filter(Boolean) as {
    label: string;
    icon: typeof XCircle;
    status: AppointmentStatus;
    destructive?: boolean;
  }[];

  return (
    <div className="flex items-center gap-1">
      {primary}
      {menuItems.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="More actions"
              disabled={update.isPending}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {menuItems.map((m, i) => (
              <div key={m.status}>
                {m.destructive && i > 0 && <DropdownMenuSeparator />}
                <DropdownMenuItem
                  variant={m.destructive ? "destructive" : "default"}
                  onSelect={() => set(m.status)}
                >
                  <m.icon /> {m.label}
                </DropdownMenuItem>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {!compact && null}
    </div>
  );
}
