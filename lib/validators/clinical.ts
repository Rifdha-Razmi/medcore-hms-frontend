import { z } from "zod";
import { phoneSchema } from "./auth";

const optionalNumber = (min: number, max: number, label: string) =>
  z
    .number({ message: `${label} must be a number` })
    .min(min, `${label} must be ≥ ${min}`)
    .max(max, `${label} must be ≤ ${max}`)
    .optional();

export const vitalsSchema = z
  .object({
    bpSystolic: optionalNumber(50, 260, "Systolic BP"),
    bpDiastolic: optionalNumber(30, 160, "Diastolic BP"),
    pulse: optionalNumber(20, 250, "Pulse"),
    temperature: optionalNumber(30, 45, "Temperature"),
    spo2: optionalNumber(50, 100, "SpO₂"),
    respiratoryRate: optionalNumber(4, 60, "Respiratory rate"),
    heightCm: optionalNumber(30, 250, "Height"),
    weightKg: optionalNumber(1, 350, "Weight"),
  })
  .refine(
    (v) =>
      v.bpSystolic === undefined || v.bpDiastolic === undefined || v.bpSystolic > v.bpDiastolic,
    { path: ["bpDiastolic"], message: "Diastolic must be lower than systolic" },
  );
export type VitalsInput = z.infer<typeof vitalsSchema>;

export const addressSchema = z.object({
  line1: z.string().trim().min(3, "Required"),
  line2: z.string().optional(),
  city: z.string().trim().min(2, "Required"),
  state: z.string().trim().min(2, "Required"),
  postalCode: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z-\s]{4,10}$/, "Invalid postal code"),
  country: z.string().trim().min(2, "Required"),
});

export const patientSchema = z.object({
  firstName: z.string().trim().min(2, "Required").max(50),
  lastName: z.string().trim().min(1, "Required").max(50),
  dateOfBirth: z
    .string()
    .min(1, "Required")
    .refine((d) => new Date(d) <= new Date(), "Date of birth cannot be in the future"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"], { message: "Select gender" }),
  bloodGroup: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]).optional(),
  phone: phoneSchema,
  email: z.email("Invalid email").optional().or(z.literal("")),
  address: addressSchema,
  emergencyContact: z.object({
    name: z.string().trim().min(2, "Required"),
    relation: z.string().trim().min(2, "Required"),
    phone: phoneSchema,
  }),
  allergies: z.string().optional(),
  chronicConditions: z.string().optional(),
  insuranceProvider: z.string().optional(),
  insurancePolicy: z.string().optional(),
});
export type PatientInput = z.infer<typeof patientSchema>;

export const appointmentSchema = z
  .object({
    patientId: z.string().min(1, "Select a patient"),
    departmentId: z.string().min(1, "Select a department"),
    doctorId: z.string().min(1, "Select a doctor"),
    date: z.string().min(1, "Select a date"),
    slotStart: z.string().optional(),
    type: z.enum(["CONSULTATION", "FOLLOW_UP", "EMERGENCY"]),
    reason: z.string().trim().min(3, "Describe the reason for the visit").max(500),
  })
  .refine((d) => d.type === "EMERGENCY" || !!d.slotStart, {
    path: ["slotStart"],
    message: "Pick an available slot",
  });
export type AppointmentInput = z.infer<typeof appointmentSchema>;

export const diagnosisSchema = z.object({
  type: z.enum(["DIFFERENTIAL", "CONFIRMED"]),
  description: z.string().trim().min(2, "Required"),
  icd10Code: z.string().optional(),
});

export const emrSchema = z.object({
  vitals: vitalsSchema,
  chiefComplaint: z.string().trim().min(3, "Chief complaint is required").max(500),
  symptoms: z.array(z.string()).default([]),
  diagnoses: z.array(diagnosisSchema).min(1, "Add at least one diagnosis"),
  treatmentPlan: z.string().trim().min(3, "Treatment plan is required").max(4000),
  instructions: z.string().max(2000).optional().default(""),
  allergies: z
    .array(
      z.object({
        substance: z.string().trim().min(1, "Required"),
        reaction: z.string().trim().max(120).default(""),
        severity: z.enum(["MILD", "MODERATE", "SEVERE"]),
      }),
    )
    .default([]),
  medicationHistory: z.array(z.string()).default([]),
  vaccinations: z
    .array(
      z.object({
        date: z.string().min(1, "Required"),
        vaccine: z.string().trim().min(1, "Required"),
        batchNumber: z.string().trim().min(1, "Required"),
        nextDueDate: z.string().optional(),
      }),
    )
    .default([]),
  familyHistory: z.object({
    diabetes: z.boolean(),
    hypertension: z.boolean(),
    cancer: z.boolean(),
    cardiac: z.boolean(),
    notes: z.string().optional(),
  }),
});
export type EmrInput = z.input<typeof emrSchema>;
export type EmrOutput = z.output<typeof emrSchema>;

export const prescriptionItemSchema = z.object({
  medicineId: z.string().min(1, "Select a medicine"),
  medicineName: z.string().min(1),
  form: z.enum(["TABLET", "CAPSULE", "SYRUP", "INJECTION", "TOPICAL"]),
  dosage: z.string().trim().min(1, "Dosage is required").max(40),
  frequency: z.enum(["OD", "BD", "TDS", "QID", "SOS"]),
  durationDays: z
    .number({ message: "Required" })
    .int()
    .min(1, "Min 1 day")
    .max(365, "Max 365 days"),
  instructions: z.string().max(200).optional(),
});

export const prescriptionSchema = z.object({
  items: z.array(prescriptionItemSchema).min(1, "Add at least one medicine"),
  notes: z.string().max(1000).optional(),
});
export type PrescriptionInput = z.infer<typeof prescriptionSchema>;

export const labOrderSchema = z.object({
  testIds: z.array(z.string()).min(1, "Select at least one test"),
  priority: z.enum(["ROUTINE", "URGENT", "STAT"]),
  clinicalNotes: z.string().max(1000).optional(),
});
export type LabOrderInput = z.infer<typeof labOrderSchema>;

export const medicationAdminSchema = z.object({
  patientId: z.string().min(1, "Select a patient"),
  medicine: z.string().trim().min(2, "Required"),
  dose: z.string().trim().min(1, "Required"),
  route: z.enum(["ORAL", "IV", "IM", "SC", "TOPICAL", "INHALATION"]),
  administeredAt: z.string().min(1, "Required"),
  notes: z.string().max(500).optional(),
});
export type MedicationAdminInput = z.infer<typeof medicationAdminSchema>;
