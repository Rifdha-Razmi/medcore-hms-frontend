"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { SelectField, TextField } from "@/components/shared/form-fields";
import { SectionCard } from "@/components/shared/section-card";
import { patientSchema, type PatientInput } from "@/lib/validators/clinical";
import { useRegisterPatient } from "@/services/clinical";
import { ApiError } from "@/lib/api-client";

const split = (s?: string) =>
  (s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/** Patient registration (Receptionist — PRD §06). */
export function PatientForm() {
  const router = useRouter();
  const register = useRegisterPatient();
  const form = useForm<PatientInput>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      gender: undefined as unknown as PatientInput["gender"],
      bloodGroup: undefined,
      phone: "",
      email: "",
      address: {
        line1: "",
        line2: "",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "",
        country: "India",
      },
      emergencyContact: { name: "", relation: "", phone: "" },
      allergies: "",
      chronicConditions: "",
      insuranceProvider: "",
      insurancePolicy: "",
    },
  });

  const onSubmit = (v: PatientInput) =>
    register.mutate(
      {
        firstName: v.firstName,
        lastName: v.lastName,
        dateOfBirth: v.dateOfBirth,
        gender: v.gender,
        bloodGroup: v.bloodGroup,
        phone: v.phone,
        email: v.email || undefined,
        address: v.address,
        emergencyContact: v.emergencyContact,
        allergies: split(v.allergies),
        chronicConditions: split(v.chronicConditions),
        insurance:
          v.insuranceProvider && v.insurancePolicy
            ? { provider: v.insuranceProvider, policyNumber: v.insurancePolicy, validTill: "" }
            : undefined,
      },
      {
        onSuccess: (p) => router.push(`/reception/appointments?new=1&patientId=${p.id}`),
        onError: (e) => {
          if (e instanceof ApiError && e.code === "DUPLICATE_PATIENT")
            form.setError("phone", { message: e.message });
        },
      },
    );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
        <SectionCard title="Identity">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField control={form.control} name="firstName" label="First name" required />
            <TextField control={form.control} name="lastName" label="Last name" required />
            <TextField
              control={form.control}
              name="dateOfBirth"
              label="Date of birth"
              type="date"
              required
            />
            <SelectField
              control={form.control}
              name="gender"
              label="Sex"
              required
              options={[
                { value: "FEMALE", label: "Female" },
                { value: "MALE", label: "Male" },
                { value: "OTHER", label: "Other" },
              ]}
            />
            <SelectField
              control={form.control}
              name="bloodGroup"
              label="Blood group"
              options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => ({
                value: b,
                label: b,
              }))}
            />
            <TextField
              control={form.control}
              name="phone"
              label="Mobile"
              type="tel"
              required
              placeholder="+91 98xxx xxxxx"
            />
            <TextField
              control={form.control}
              name="email"
              label="Email"
              type="email"
              className="sm:col-span-2"
            />
          </div>
        </SectionCard>
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard title="Address">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="address.line1"
                label="Address line 1"
                required
                className="sm:col-span-2"
              />
              <TextField
                control={form.control}
                name="address.line2"
                label="Address line 2"
                className="sm:col-span-2"
              />
              <TextField control={form.control} name="address.city" label="City" required />
              <TextField control={form.control} name="address.state" label="State" required />
              <TextField
                control={form.control}
                name="address.postalCode"
                label="PIN code"
                required
              />
              <TextField control={form.control} name="address.country" label="Country" required />
            </div>
          </SectionCard>
          <SectionCard title="Emergency contact & insurance">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="emergencyContact.name"
                label="Contact name"
                required
              />
              <TextField
                control={form.control}
                name="emergencyContact.relation"
                label="Relation"
                required
              />
              <TextField
                control={form.control}
                name="emergencyContact.phone"
                label="Contact phone"
                required
                className="sm:col-span-2"
              />
              <TextField
                control={form.control}
                name="insuranceProvider"
                label="Insurer (optional)"
              />
              <TextField control={form.control} name="insurancePolicy" label="Policy number" />
            </div>
          </SectionCard>
        </div>
        <SectionCard
          title="Clinical alerts"
          description="Comma-separated. Shown on the patient banner in every encounter."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              control={form.control}
              name="allergies"
              label="Known allergies"
              placeholder="Penicillin, Peanuts"
            />
            <TextField
              control={form.control}
              name="chronicConditions"
              label="Chronic conditions"
              placeholder="Hypertension, Asthma"
            />
          </div>
        </SectionCard>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" disabled={register.isPending}>
            {register.isPending ? <Loader2 className="animate-spin" /> : <UserPlus />} Register &
            book visit
          </Button>
        </div>
      </form>
    </Form>
  );
}
