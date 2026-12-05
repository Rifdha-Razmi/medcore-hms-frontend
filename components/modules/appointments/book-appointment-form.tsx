"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format, isBefore, startOfDay } from "date-fns";
import { Loader2, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { SelectField, TextareaField } from "@/components/shared/form-fields";
import { MiniCalendar } from "@/components/shared/mini-calendar";
import { useDepartments, useDoctors } from "@/services/admin";
import { useBookAppointment } from "@/services/clinical";
import { appointmentSchema, type AppointmentInput } from "@/lib/validators/clinical";
import { formatCurrency } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { Appointment, Patient } from "@/types";
import { PatientPicker } from "../patients/patient-picker";
import { SlotPicker } from "./slot-picker";

export function BookAppointmentForm({
  mode,
  onBooked,
  defaultPatient,
}: {
  mode: "reception" | "patient";
  onBooked?: (a: Appointment) => void;
  defaultPatient?: Patient | null;
}) {
  const [patient, setPatient] = useState<Patient | null>(defaultPatient ?? null);
  const departments = useDepartments();
  const book = useBookAppointment();
  const form = useForm<AppointmentInput>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      patientId: mode === "patient" ? "self" : (defaultPatient?.id ?? ""),
      departmentId: "",
      doctorId: "",
      date: format(new Date(), "yyyy-MM-dd"),
      slotStart: undefined,
      type: "CONSULTATION",
      reason: "",
    },
  });
  const [departmentId, doctorId, date, type] = form.watch([
    "departmentId",
    "doctorId",
    "date",
    "type",
  ]);
  const doctors = useDoctors({ departmentId, active: true });
  const doctor = doctors.data?.data.find((d) => d.id === doctorId);
  const isEmergency = type === "EMERGENCY";

  useEffect(() => {
    form.setValue("slotStart", undefined);
  }, [doctorId, date, form]);

  const onSubmit = (v: AppointmentInput) =>
    book.mutate(
      {
        patientId: mode === "patient" ? undefined : v.patientId,
        doctorId: v.doctorId,
        departmentId: v.departmentId,
        startTime: isEmergency ? undefined : v.slotStart,
        type: v.type,
        reason: v.reason,
      },
      {
        onSuccess: (a) => {
          form.reset({ ...form.getValues(), slotStart: undefined, reason: "" });
          onBooked?.(a);
        },
        onError: (e) => {
          if (e instanceof ApiError && e.code === "SLOT_UNAVAILABLE")
            form.setError("slotStart", { message: e.message });
        },
      },
    );

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
        noValidate
      >
        <div className="space-y-4">
          {mode === "reception" && (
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
          )}
          {mode === "reception" && (
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Visit type</FormLabel>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup">
                    {(
                      [
                        ["CONSULTATION", "Consultation"],
                        ["FOLLOW_UP", "Follow-up"],
                        ["EMERGENCY", "Emergency"],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={field.value === v}
                        onClick={() => field.onChange(v)}
                        className={cn(
                          "hover:bg-accent flex h-9 items-center justify-center gap-1.5 rounded-md border text-[13px] font-medium transition-colors",
                          field.value === v &&
                            (v === "EMERGENCY"
                              ? "border-critical bg-critical hover:bg-critical text-white dark:bg-red-700"
                              : "border-primary bg-primary/5 text-primary"),
                        )}
                      >
                        {v === "EMERGENCY" && <Siren className="size-3.5" />}
                        {l}
                      </button>
                    ))}
                  </div>
                </FormItem>
              )}
            />
          )}
          {mode === "patient" && (
            <SelectField
              control={form.control}
              name="type"
              label="Visit type"
              options={[
                { value: "CONSULTATION", label: "New consultation" },
                { value: "FOLLOW_UP", label: "Follow-up visit" },
              ]}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              control={form.control}
              name="departmentId"
              label="Department"
              required
              placeholder={departments.isLoading ? "Loading…" : "Select department"}
              options={(departments.data ?? [])
                .filter((d) => d.isActive && d.doctorCount > 0)
                .map((d) => ({ value: d.id, label: d.name }))}
              onValueChange={() => form.setValue("doctorId", "")}
            />
            <SelectField
              control={form.control}
              name="doctorId"
              label="Doctor"
              required
              disabled={!departmentId}
              placeholder={
                !departmentId
                  ? "Pick a department first"
                  : doctors.isLoading
                    ? "Loading…"
                    : "Select doctor"
              }
              options={(doctors.data?.data ?? []).map((d) => ({
                value: d.id,
                label: `Dr. ${d.firstName} ${d.lastName}`,
              }))}
            />
          </div>
          {doctor && (
            <div className="bg-muted/40 rounded-md border px-3 py-2 text-xs">
              <p className="text-foreground font-medium">{doctor.specialisation}</p>
              <p className="text-muted-foreground">
                {doctor.qualification} · {doctor.experienceYears} yrs · Consultation{" "}
                {formatCurrency(doctor.consultationFee)}
              </p>
            </div>
          )}
          <TextareaField
            control={form.control}
            name="reason"
            label="Reason for visit"
            required
            rows={3}
            placeholder="Symptoms or purpose of the visit"
          />
        </div>

        <div className="space-y-4">
          {isEmergency ? (
            <div className="border-critical/30 bg-critical/5 rounded-lg border p-4 text-sm">
              <p className="text-critical flex items-center gap-2 font-semibold">
                <Siren className="size-4" /> Emergency booking
              </p>
              <p className="text-muted-foreground mt-1">
                Bypasses slot availability. The patient is added to the doctor&apos;s queue
                immediately and the doctor is alerted by in-app notification and SMS.
              </p>
            </div>
          ) : (
            <>
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <div className="rounded-md border p-3">
                      <MiniCalendar
                        selected={new Date(`${field.value}T00:00:00`)}
                        onSelect={(d) => field.onChange(format(d, "yyyy-MM-dd"))}
                        disabledDate={(d) =>
                          isBefore(d, startOfDay(new Date())) || d > addDays(new Date(), 60)
                        }
                      />
                    </div>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slotStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Time slot</FormLabel>
                    <FormControl>
                      <div>
                        <SlotPicker
                          doctorId={doctorId}
                          date={date}
                          value={field.value}
                          onChange={field.onChange}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          )}
          <Button
            type="submit"
            size="lg"
            className={cn("w-full", isEmergency && "bg-critical hover:bg-critical/90")}
            disabled={book.isPending}
          >
            {book.isPending && <Loader2 className="animate-spin" />}
            {isEmergency
              ? "Create emergency appointment"
              : mode === "patient"
                ? "Request appointment"
                : "Book appointment"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
