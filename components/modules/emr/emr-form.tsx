"use client";

import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NumberField, TextField, TextareaField } from "@/components/shared/form-fields";
import { TagInput } from "@/components/shared/tag-input";
import { bmiCategory, calculateBmi } from "@/lib/clinical";
import { emrSchema, type EmrInput, type EmrOutput } from "@/lib/validators/clinical";
import { useCreateMedicalRecord } from "@/services/clinical";
import { cn } from "@/lib/utils";
import type { Patient, Vitals } from "@/types";
import { Icd10Combobox } from "./icd10-combobox";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 py-5 first:pt-0 lg:grid-cols-[200px_minmax(0,1fr)]">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="text-muted-foreground mt-0.5 text-xs">{description}</p>}
      </div>
      <div className="min-w-0 space-y-3">{children}</div>
    </section>
  );
}

/**
 * EMR encounter form (PRD §7.3). Once saved the record is append-only:
 * doctors can add addenda but cannot edit or delete past entries.
 */
export function EmrForm({
  appointmentId,
  patient,
  prefillVitals,
  onSaved,
}: {
  appointmentId: string;
  patient: Patient;
  prefillVitals?: Vitals;
  onSaved?: () => void;
}) {
  const create = useCreateMedicalRecord();
  const form = useForm<EmrInput, unknown, EmrOutput>({
    resolver: zodResolver(emrSchema),
    defaultValues: {
      vitals: {
        bpSystolic: prefillVitals?.bpSystolic,
        bpDiastolic: prefillVitals?.bpDiastolic,
        pulse: prefillVitals?.pulse,
        temperature: prefillVitals?.temperature,
        spo2: prefillVitals?.spo2,
        respiratoryRate: prefillVitals?.respiratoryRate,
        heightCm: undefined,
        weightKg: undefined,
      },
      chiefComplaint: "",
      symptoms: [],
      diagnoses: [{ type: "CONFIRMED", description: "", icd10Code: "" }],
      treatmentPlan: "",
      instructions: "",
      allergies: patient.allergies.map((a) => ({
        substance: a,
        reaction: "",
        severity: "MODERATE" as const,
      })),
      medicationHistory: [],
      vaccinations: [],
      familyHistory: {
        diabetes: false,
        hypertension: false,
        cancer: false,
        cardiac: false,
        notes: "",
      },
    },
  });
  const diagnoses = useFieldArray({ control: form.control, name: "diagnoses" });
  const allergies = useFieldArray({ control: form.control, name: "allergies" });
  const vaccinations = useFieldArray({ control: form.control, name: "vaccinations" });
  const [heightCm, weightKg] = useWatch({
    control: form.control,
    name: ["vitals.heightCm", "vitals.weightKg"],
  });
  const bmi = calculateBmi(heightCm, weightKg);
  const bmiCat = bmiCategory(bmi);

  const onSubmit = (v: EmrOutput) =>
    create.mutate(
      {
        appointmentId,
        ...v,
        diagnoses: v.diagnoses.map((d) => ({ ...d, icd10Code: d.icd10Code || undefined })),
      },
      { onSuccess: () => onSaved?.() },
    );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="divide-y">
        <Section
          title="Vitals"
          description={
            prefillVitals
              ? "Pre-filled from the latest nursing entry."
              : "BMI is calculated automatically."
          }
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <NumberField
              control={form.control}
              name="vitals.bpSystolic"
              label="BP systolic"
              unit="mmHg"
            />
            <NumberField
              control={form.control}
              name="vitals.bpDiastolic"
              label="BP diastolic"
              unit="mmHg"
            />
            <NumberField control={form.control} name="vitals.pulse" label="Pulse" unit="bpm" />
            <NumberField
              control={form.control}
              name="vitals.temperature"
              label="Temperature"
              unit="°C"
              step="0.1"
            />
            <NumberField control={form.control} name="vitals.spo2" label="SpO₂" unit="%" />
            <NumberField
              control={form.control}
              name="vitals.respiratoryRate"
              label="Resp. rate"
              unit="/min"
            />
            <NumberField control={form.control} name="vitals.heightCm" label="Height" unit="cm" />
            <NumberField
              control={form.control}
              name="vitals.weightKg"
              label="Weight"
              unit="kg"
              step="0.1"
            />
          </div>
          <div
            className="bg-muted/50 flex items-center gap-2 rounded-md px-3 py-2 text-[13px]"
            aria-live="polite"
          >
            <span className="text-muted-foreground">BMI</span>
            <span className="font-semibold tabular-nums">{bmi ?? "—"}</span>
            {bmiCat && (
              <span
                className={cn(
                  "text-xs font-medium",
                  bmiCat.tone === "normal"
                    ? "text-success"
                    : bmiCat.tone === "warning"
                      ? "dark:text-warning text-[oklch(0.55_0.13_65)]"
                      : "text-critical",
                )}
              >
                {bmiCat.label}
              </span>
            )}
          </div>
        </Section>

        <Section title="Presentation">
          <TextareaField
            control={form.control}
            name="chiefComplaint"
            label="Chief complaint"
            required
            rows={2}
          />
          <FormField
            control={form.control}
            name="symptoms"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Presenting symptoms</FormLabel>
                <FormControl>
                  <TagInput
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="e.g. chest pain, dyspnoea — press Enter"
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </Section>

        <Section
          title="Diagnosis"
          description="Differential and confirmed, mapped to ICD-10 where possible."
        >
          {diagnoses.fields.map((f, i) => (
            <div
              key={f.id}
              className="grid grid-cols-[110px_120px_minmax(0,1fr)_auto] items-start gap-2"
            >
              <FormField
                control={form.control}
                name={`diagnoses.${i}.type`}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Diagnosis type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                      <SelectItem value="DIFFERENTIAL">Differential</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              <FormField
                control={form.control}
                name={`diagnoses.${i}.icd10Code`}
                render={({ field }) => (
                  <Icd10Combobox
                    value={field.value}
                    onSelect={(c) => {
                      field.onChange(c.code);
                      if (!form.getValues(`diagnoses.${i}.description`))
                        form.setValue(`diagnoses.${i}.description`, c.description, {
                          shouldValidate: true,
                        });
                    }}
                  />
                )}
              />
              <TextField
                control={form.control}
                name={`diagnoses.${i}.description`}
                placeholder="Diagnosis"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={diagnoses.fields.length === 1}
                onClick={() => diagnoses.remove(i)}
                aria-label="Remove diagnosis"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {form.formState.errors.diagnoses?.root && (
            <p className="text-destructive text-xs">
              {form.formState.errors.diagnoses.root.message}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              diagnoses.append({ type: "DIFFERENTIAL", description: "", icd10Code: "" })
            }
          >
            <Plus /> Add diagnosis
          </Button>
        </Section>

        <Section title="Plan">
          <TextareaField
            control={form.control}
            name="treatmentPlan"
            label="Treatment plan"
            required
            rows={4}
          />
          <TextareaField
            control={form.control}
            name="instructions"
            label="Instructions to patient"
            rows={2}
            placeholder="Diet, activity, warning signs, follow-up"
          />
        </Section>

        <Section title="Allergies & ADRs" description="Synced to the patient's allergy list.">
          {allergies.fields.map((f, i) => (
            <div
              key={f.id}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_130px_auto] items-start gap-2"
            >
              <TextField
                control={form.control}
                name={`allergies.${i}.substance`}
                placeholder="Substance / drug"
              />
              <TextField
                control={form.control}
                name={`allergies.${i}.reaction`}
                placeholder="Reaction"
              />
              <FormField
                control={form.control}
                name={`allergies.${i}.severity`}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Severity">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MILD">Mild</SelectItem>
                      <SelectItem value="MODERATE">Moderate</SelectItem>
                      <SelectItem value="SEVERE">Severe</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => allergies.remove(i)}
                aria-label="Remove allergy"
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => allergies.append({ substance: "", reaction: "", severity: "MILD" })}
          >
            <Plus /> Add allergy
          </Button>
        </Section>

        <Section title="History">
          <FormField
            control={form.control}
            name="medicationHistory"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current / past medication</FormLabel>
                <FormControl>
                  <TagInput
                    value={field.value ?? []}
                    onChange={field.onChange}
                    placeholder="e.g. Metformin 500 mg BD"
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <div>
            <Label className="mb-2">Family history</Label>
            <div className="flex flex-wrap gap-4">
              {(["diabetes", "hypertension", "cancer", "cardiac"] as const).map((k) => (
                <FormField
                  key={k}
                  control={form.control}
                  name={`familyHistory.${k}`}
                  render={({ field }) => (
                    <label className="flex items-center gap-2 text-sm capitalize">
                      <Checkbox
                        checked={!!field.value}
                        onCheckedChange={(v) => field.onChange(!!v)}
                      />{" "}
                      {k}
                    </label>
                  )}
                />
              ))}
            </div>
            <TextField
              control={form.control}
              name="familyHistory.notes"
              placeholder="Notes (optional)"
              className="mt-2"
            />
          </div>
          <div>
            <Label className="mb-2">Vaccinations</Label>
            <div className="space-y-2">
              {vaccinations.fields.map((f, i) => (
                <div
                  key={f.id}
                  className="grid grid-cols-2 items-start gap-2 sm:grid-cols-[140px_minmax(0,1fr)_120px_140px_auto]"
                >
                  <TextField control={form.control} name={`vaccinations.${i}.date`} type="date" />
                  <TextField
                    control={form.control}
                    name={`vaccinations.${i}.vaccine`}
                    placeholder="Vaccine"
                  />
                  <TextField
                    control={form.control}
                    name={`vaccinations.${i}.batchNumber`}
                    placeholder="Batch no."
                  />
                  <FormField
                    control={form.control}
                    name={`vaccinations.${i}.nextDueDate`}
                    render={({ field }) => (
                      <Input
                        type="date"
                        {...field}
                        value={field.value ?? ""}
                        aria-label="Next due date"
                        title="Next due date"
                      />
                    )}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => vaccinations.remove(i)}
                    aria-label="Remove vaccination"
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  vaccinations.append({ date: "", vaccine: "", batchNumber: "", nextDueDate: "" })
                }
              >
                <Plus /> Add vaccination
              </Button>
            </div>
          </div>
        </Section>

        <div className="bg-card/95 sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t px-4 py-3 backdrop-blur">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? <Loader2 className="animate-spin" /> : <Save />}
            Save clinical note
          </Button>
        </div>
        {Object.keys(form.formState.errors).length > 0 && form.formState.submitCount > 0 && (
          <p role="alert" className="text-destructive pt-2 text-xs font-medium">
            Please fix the highlighted fields.
          </p>
        )}
      </form>
    </Form>
  );
}
