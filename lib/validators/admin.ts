import { z } from "zod";
import { phoneSchema } from "./auth";
import { addressSchema } from "./clinical";

export const hospitalSchema = z.object({
  name: z.string().trim().min(3, "Hospital name is required").max(120),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z0-9]{3,8}$/, "3–8 uppercase letters or digits"),
  type: z.enum(["CLINIC", "GENERAL", "MULTI_SPECIALITY", "DIAGNOSTIC_CENTRE", "TELEHEALTH"]),
  registrationNumber: z.string().trim().min(4, "Registration number is required"),
  bedCount: z.number({ message: "Required" }).int().min(0).max(5000),
  email: z.email("Invalid email"),
  phone: phoneSchema,
  address: addressSchema,
  plan: z.enum(["STARTER", "PROFESSIONAL", "ENTERPRISE"]),
  adminName: z.string().trim().min(3, "Admin name is required"),
  adminEmail: z.email("Invalid email"),
});
export type HospitalInput = z.infer<typeof hospitalSchema>;

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Required").max(80),
  code: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,6}$/, "2–6 uppercase letters"),
  floor: z.string().trim().min(1, "Required"),
  description: z.string().max(300).optional(),
  headDoctorId: z.string().optional(),
  totalBeds: z.number({ message: "Required" }).int().min(0).max(1000),
});
export type DepartmentInput = z.infer<typeof departmentSchema>;

export const doctorSchema = z.object({
  firstName: z.string().trim().min(2, "Required"),
  lastName: z.string().trim().min(1, "Required"),
  email: z.email("Invalid email"),
  phone: phoneSchema,
  departmentIds: z.array(z.string()).min(1, "Assign at least one department"),
  specialisation: z.string().trim().min(2, "Required"),
  qualification: z.string().trim().min(2, "Required"),
  registrationNumber: z.string().trim().min(4, "Required"),
  experienceYears: z.number({ message: "Required" }).int().min(0).max(60),
  consultationFee: z.number({ message: "Required" }).min(0).max(100000),
  bio: z.string().max(600).optional(),
});
export type DoctorInput = z.infer<typeof doctorSchema>;

export const staffSchema = z.object({
  firstName: z.string().trim().min(2, "Required"),
  lastName: z.string().trim().min(1, "Required"),
  email: z.email("Invalid email"),
  phone: phoneSchema,
  role: z.enum(
    ["NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "PHARMACIST", "ACCOUNTANT", "HOSPITAL_ADMIN"],
    { message: "Select a role" },
  ),
  designation: z.string().trim().min(2, "Required"),
});
export type StaffInput = z.infer<typeof staffSchema>;

export const billingConfigSchema = z.object({
  currency: z.string().length(3),
  taxRate: z.number({ message: "Required" }).min(0).max(40),
  invoicePrefix: z
    .string()
    .trim()
    .regex(/^[A-Z]{2,5}$/, "2–5 uppercase letters"),
  paymentTermsDays: z.number({ message: "Required" }).int().min(0).max(90),
  enabledMethods: z
    .array(z.enum(["STRIPE_CARD", "RAZORPAY_UPI", "RAZORPAY_NETBANKING", "CASH"]))
    .min(1, "Enable at least one payment method"),
});
export type BillingConfigInput = z.infer<typeof billingConfigSchema>;

export const medicineBatchSchema = z
  .object({
    batchNumber: z.string().trim().min(3, "Required"),
    manufacturingDate: z.string().min(1, "Required"),
    expiryDate: z.string().min(1, "Required"),
    quantity: z.number({ message: "Required" }).int().min(1, "Min 1"),
    unitCost: z.number({ message: "Required" }).min(0),
    mrp: z.number({ message: "Required" }).min(0),
  })
  .refine((b) => b.expiryDate > b.manufacturingDate, {
    path: ["expiryDate"],
    message: "Expiry must be after manufacturing date",
  })
  .refine((b) => b.mrp >= b.unitCost, { path: ["mrp"], message: "MRP cannot be below unit cost" });
export type MedicineBatchInput = z.infer<typeof medicineBatchSchema>;

export const medicineSchema = z.object({
  name: z.string().trim().min(2, "Required"),
  genericName: z.string().trim().min(2, "Required"),
  form: z.enum(["TABLET", "CAPSULE", "SYRUP", "INJECTION", "TOPICAL"]),
  strength: z.string().trim().min(1, "Required"),
  manufacturer: z.string().trim().min(2, "Required"),
  category: z.string().trim().min(2, "Required"),
  unit: z.string().trim().min(1, "Required"),
  reorderLevel: z.number({ message: "Required" }).int().min(0),
});
export type MedicineInput = z.infer<typeof medicineSchema>;

export const invoiceItemSchema = z.object({
  category: z.enum(["CONSULTATION", "LAB", "PHARMACY", "ROOM", "PROCEDURE", "OTHER"]),
  description: z.string().trim().min(2, "Required"),
  quantity: z.number({ message: "Required" }).int().min(1),
  unitPrice: z.number({ message: "Required" }).min(0),
});
export type InvoiceItemInput = z.infer<typeof invoiceItemSchema>;

export const claimSchema = z.object({
  invoiceId: z.string().min(1, "Select an invoice"),
  tpaName: z.string().trim().min(2, "Required"),
  insurer: z.string().trim().min(2, "Required"),
  policyNumber: z.string().trim().min(4, "Required"),
  claimAmount: z.number({ message: "Required" }).min(1),
  remarks: z.string().max(500).optional(),
});
export type ClaimInput = z.infer<typeof claimSchema>;
