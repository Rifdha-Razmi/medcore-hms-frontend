import { AlertTriangle, Droplet, Phone, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ageFromDob, formatDate, fullName, initials, titleCase } from "@/lib/format";
import type { Patient } from "@/types";

/** Patient identification banner — always visible during an encounter (Epic-style). */
export function PatientBanner({
  patient,
  children,
}: {
  patient: Patient;
  children?: React.ReactNode;
}) {
  const name = fullName(patient);
  return (
    <div className="bg-card rounded-lg border p-4 shadow-xs">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 gap-3">
          <Avatar className="size-12">
            <AvatarFallback className="text-base">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight">{name}</h2>
              <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
                {patient.mrn}
              </span>
            </div>
            <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              <span>
                {ageFromDob(patient.dateOfBirth)} yrs · {titleCase(patient.gender)}
              </span>
              <span>DOB {formatDate(patient.dateOfBirth)}</span>
              {patient.bloodGroup && (
                <span className="inline-flex items-center gap-1">
                  <Droplet className="text-critical size-3.5" /> {patient.bloodGroup}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Phone className="size-3.5" /> {patient.phone}
              </span>
              {patient.insurance && (
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="text-success size-3.5" /> {patient.insurance.provider}
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {patient.allergies.length > 0 ? (
                patient.allergies.map((a) => (
                  <Badge key={a} variant="critical">
                    <AlertTriangle /> Allergy: {a}
                  </Badge>
                ))
              ) : (
                <Badge variant="muted">No known allergies</Badge>
              )}
              {patient.chronicConditions.map((c) => (
                <Badge key={c} variant="outline">
                  {c}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
