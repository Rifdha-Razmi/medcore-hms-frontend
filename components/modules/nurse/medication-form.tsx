"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { Loader2, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { SelectField, TextField, TextareaField } from "@/components/shared/form-fields";
import { medicationAdminSchema, type MedicationAdminInput } from "@/lib/validators/clinical";
import { useRecordMedication } from "@/services/clinical";
import type { Patient } from "@/types";
import { PatientPicker } from "../patients/patient-picker";

/** Medication administration note (Nurse — PRD §06). */
export function MedicationForm() {
  const [patient, setPatient] = useState<Patient | null>(null);
  const record = useRecordMedication();
  const form = useForm<MedicationAdminInput>({
    resolver: zodResolver(medicationAdminSchema),
    defaultValues: {
      patientId: "",
      medicine: "",
      dose: "",
      route: "ORAL",
      administeredAt: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      notes: "",
    },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((v) =>
          record.mutate(
            { ...v, administeredAt: new Date(v.administeredAt).toISOString() },
            {
              onSuccess: () => {
                form.reset({
                  ...form.getValues(),
                  medicine: "",
                  dose: "",
                  notes: "",
                  administeredAt: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
                });
              },
            },
          ),
        )}
      >
        <FormField
          control={form.control}
          name="patientId"
          render={({ fieldState }) => (
            <FormItem>
              <FormLabel>Patient</FormLabel>
              <PatientPicker
                value={patient}
                invalid={!!fieldState.error}
                onChange={(p) => {
                  setPatient(p);
                  form.setValue("patientId", p.id, { shouldValidate: true });
                }}
              />
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            control={form.control}
            name="medicine"
            label="Medicine"
            required
            placeholder="Paracetamol 650 mg"
          />
          <TextField
            control={form.control}
            name="dose"
            label="Dose given"
            required
            placeholder="650 mg"
          />
          <SelectField
            control={form.control}
            name="route"
            label="Route"
            options={["ORAL", "IV", "IM", "SC", "TOPICAL", "INHALATION"].map((r) => ({
              value: r,
              label: r,
            }))}
          />
          <TextField
            control={form.control}
            name="administeredAt"
            label="Time given"
            type="datetime-local"
            required
          />
        </div>
        <TextareaField
          control={form.control}
          name="notes"
          label="Administration notes"
          rows={2}
          placeholder="Site, reaction, patient response…"
        />
        <Button type="submit" disabled={record.isPending}>
          {record.isPending ? <Loader2 className="animate-spin" /> : <Syringe />} Save note
        </Button>
      </form>
    </Form>
  );
}
