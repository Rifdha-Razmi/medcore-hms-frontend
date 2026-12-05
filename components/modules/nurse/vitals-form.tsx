"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { HeartPulse, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NumberField } from "@/components/shared/form-fields";
import { vitalsSchema, type VitalsInput } from "@/lib/validators/clinical";
import { bmiCategory, calculateBmi, vitalTone } from "@/lib/clinical";
import { useRecordVitals } from "@/services/clinical";
import type { Patient } from "@/types";
import { PatientPicker } from "../patients/patient-picker";

export function VitalsForm() {
  const [patient, setPatient] = useState<Patient | null>(null);
  const [notes, setNotes] = useState("");
  const record = useRecordVitals();
  const form = useForm<VitalsInput>({ resolver: zodResolver(vitalsSchema), defaultValues: {} });
  const v = useWatch({ control: form.control });
  const bmi = calculateBmi(v.heightCm, v.weightKg);
  const alerts = (
    ["bpSystolic", "bpDiastolic", "pulse", "temperature", "spo2", "respiratoryRate"] as const
  ).filter((k) => vitalTone(k, v[k]) === "critical");

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit(
          (vitals) =>
            patient &&
            record.mutate(
              { patientId: patient.id, vitals, notes: notes || undefined },
              {
                onSuccess: () => {
                  form.reset({});
                  setNotes("");
                },
              },
            ),
        )}
      >
        <div className="grid gap-1.5">
          <Label>Patient</Label>
          <PatientPicker value={patient} onChange={setPatient} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField control={form.control} name="bpSystolic" label="BP systolic" unit="mmHg" />
          <NumberField control={form.control} name="bpDiastolic" label="BP diastolic" unit="mmHg" />
          <NumberField control={form.control} name="pulse" label="Pulse" unit="bpm" />
          <NumberField
            control={form.control}
            name="temperature"
            label="Temp"
            unit="°C"
            step="0.1"
          />
          <NumberField control={form.control} name="spo2" label="SpO₂" unit="%" />
          <NumberField
            control={form.control}
            name="respiratoryRate"
            label="Resp. rate"
            unit="/min"
          />
          <NumberField control={form.control} name="heightCm" label="Height" unit="cm" />
          <NumberField control={form.control} name="weightKg" label="Weight" unit="kg" step="0.1" />
        </div>
        <p className="text-muted-foreground text-xs" aria-live="polite">
          BMI <span className="text-foreground font-semibold tabular-nums">{bmi ?? "—"}</span>{" "}
          {bmiCategory(bmi)?.label}
        </p>
        {alerts.length > 0 && (
          <p
            role="alert"
            className="bg-critical/10 text-critical rounded-md px-3 py-2 text-xs font-medium"
          >
            Critical values entered — escalate to the duty doctor after saving.
          </p>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="vnotes">Notes</Label>
          <Textarea
            id="vnotes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observations, position, on oxygen…"
          />
        </div>
        <Button type="submit" disabled={!patient || record.isPending}>
          {record.isPending ? <Loader2 className="animate-spin" /> : <HeartPulse />} Record vitals
        </Button>
      </form>
    </Form>
  );
}
