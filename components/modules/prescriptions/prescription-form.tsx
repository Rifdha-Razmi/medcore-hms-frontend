"use client";

import Link from "next/link";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, PenLine, Pill, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormField } from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NumberField, TextField, TextareaField } from "@/components/shared/form-fields";
import { FREQUENCY_LABELS, FREQUENCY_PER_DAY } from "@/constants/status";
import { prescriptionSchema, type PrescriptionInput } from "@/lib/validators/clinical";
import { useCreatePrescription } from "@/services/orders";
import { MedicineCombobox } from "./medicine-combobox";
import { useAuth } from "@/hooks/use-auth";
import { useDoctor } from "@/services/admin";

const EMPTY = {
  medicineId: "",
  medicineName: "",
  form: "TABLET" as const,
  dosage: "",
  frequency: "BD" as const,
  durationDays: 5,
  instructions: "",
};

export function PrescriptionForm({
  medicalRecordId,
  allergies,
  onIssued,
}: {
  medicalRecordId: string;
  allergies: string[];
  onIssued?: () => void;
}) {
  const create = useCreatePrescription();
  const { user } = useAuth();
  const doctor = useDoctor(user?.doctorId);
  const noSignature = doctor.isSuccess && !doctor.data.signatureUrl;
  const form = useForm<PrescriptionInput>({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: { items: [EMPTY], notes: "" },
  });
  const items = useFieldArray({ control: form.control, name: "items" });
  const watched = useWatch({ control: form.control, name: "items" });

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((v) =>
          create.mutate({ medicalRecordId, ...v }, { onSuccess: () => onIssued?.() }),
        )}
        className="space-y-4"
      >
        {noSignature && (
          <p className="bg-warning/10 border-warning/30 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs">
            <PenLine className="size-3.5" /> You have no signature on file — the PDF will show your
            printed name only.
            <Link href="/profile" className="text-primary font-medium hover:underline">
              Add signature
            </Link>
          </p>
        )}
        <div className="space-y-3">
          {items.fields.map((f, i) => {
            const it = watched?.[i];
            const allergyHit =
              it?.medicineName &&
              allergies.some((a) =>
                it.medicineName.toLowerCase().includes(a.toLowerCase().slice(0, 5)),
              );
            const qty =
              it && (it.form === "TABLET" || it.form === "CAPSULE")
                ? FREQUENCY_PER_DAY[it.frequency] * (it.durationDays || 0)
                : 1;
            return (
              <div key={f.id} className="rounded-md border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold">
                    <Pill className="size-3.5" /> Item {i + 1}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={items.fields.length === 1}
                    onClick={() => items.remove(i)}
                    aria-label="Remove item"
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <FormField
                      control={form.control}
                      name={`items.${i}.medicineId`}
                      render={({ fieldState }) => (
                        <div className="grid gap-1.5">
                          <span className="text-[13px] font-medium">Medicine</span>
                          <MedicineCombobox
                            value={it?.medicineName}
                            invalid={!!fieldState.error}
                            onSelect={(m) => {
                              form.setValue(`items.${i}.medicineId`, m.id, {
                                shouldValidate: true,
                              });
                              form.setValue(`items.${i}.medicineName`, `${m.name} (${m.strength})`);
                              form.setValue(`items.${i}.form`, m.form);
                              if (!form.getValues(`items.${i}.dosage`))
                                form.setValue(`items.${i}.dosage`, m.strength);
                            }}
                          />
                          {fieldState.error && (
                            <p className="text-destructive text-xs">{fieldState.error.message}</p>
                          )}
                        </div>
                      )}
                    />
                  </div>
                  <TextField
                    control={form.control}
                    name={`items.${i}.dosage`}
                    label="Dosage"
                    placeholder="500 mg"
                    className="sm:col-span-2"
                  />
                  <div className="grid gap-1.5 sm:col-span-3">
                    <span className="text-[13px] font-medium">Frequency</span>
                    <FormField
                      control={form.control}
                      name={`items.${i}.frequency`}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger aria-label="Frequency">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(FREQUENCY_LABELS).map(([k, l]) => (
                              <SelectItem key={k} value={k}>
                                <span className="font-mono text-xs font-semibold whitespace-nowrap">
                                  {k}
                                </span>{" "}
                                — {l}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <NumberField
                    control={form.control}
                    name={`items.${i}.durationDays`}
                    label="Days"
                    step="1"
                    min={1}
                    className="sm:col-span-2"
                  />
                  <TextField
                    control={form.control}
                    name={`items.${i}.instructions`}
                    label="Special instructions"
                    placeholder="Take after food, avoid sunlight…"
                    className="sm:col-span-9"
                  />
                  <div className="flex items-end sm:col-span-3">
                    <p className="bg-muted/60 text-muted-foreground w-full rounded-md px-3 py-2 text-xs">
                      Form{" "}
                      <span className="text-foreground font-medium capitalize">
                        {it?.form.toLowerCase()}
                      </span>{" "}
                      · Qty{" "}
                      <span className="text-foreground font-semibold tabular-nums">{qty}</span>
                    </p>
                  </div>
                </div>
                {allergyHit && (
                  <p
                    role="alert"
                    className="bg-critical/10 text-critical mt-2 rounded px-2 py-1 text-xs font-medium"
                  >
                    Possible allergy conflict: patient is allergic to {allergies.join(", ")}.
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => items.append(EMPTY)}>
          <Plus /> Add medicine
        </Button>
        <TextareaField control={form.control} name="notes" label="Notes to pharmacist" rows={2} />
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>
            {create.isPending && <Loader2 className="animate-spin" />} Sign & issue prescription
          </Button>
        </div>
      </form>
    </Form>
  );
}
