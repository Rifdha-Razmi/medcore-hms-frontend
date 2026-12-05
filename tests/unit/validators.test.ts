import { describe, expect, it } from "vitest";
import { loginSchema, passwordSchema, registerSchema } from "@/lib/validators/auth";
import { appointmentSchema, emrSchema, vitalsSchema } from "@/lib/validators/clinical";
import { hospitalSchema, medicineBatchSchema } from "@/lib/validators/admin";

describe("Zod schemas", () => {
  it("enforces password policy", () => {
    expect(passwordSchema.safeParse("Demo@1234").success).toBe(true);
    expect(passwordSchema.safeParse("demo1234").success).toBe(false);
  });

  it("validates login", () => {
    expect(loginSchema.safeParse({ email: "x", password: "" }).success).toBe(false);
  });

  it("requires matching passwords and consent on register", () => {
    const base = {
      firstName: "Asha",
      lastName: "R",
      email: "a@b.in",
      phone: "+91 9845012345",
      dateOfBirth: "1990-01-01",
      gender: "FEMALE",
      hospitalId: "h",
      password: "Demo@1234",
      confirmPassword: "Demo@1234",
      acceptTerms: true,
    };
    expect(registerSchema.safeParse(base).success).toBe(true);
    const r = registerSchema.safeParse({ ...base, confirmPassword: "nope" });
    expect(r.success).toBe(false);
    expect(registerSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
  });

  it("requires a slot unless the booking is an emergency", () => {
    const base = {
      patientId: "p",
      departmentId: "d",
      doctorId: "doc",
      date: "2030-01-01",
      type: "CONSULTATION" as const,
      reason: "Chest pain",
    };
    expect(appointmentSchema.safeParse(base).success).toBe(false);
    expect(
      appointmentSchema.safeParse({ ...base, slotStart: "2030-01-01T09:00:00Z" }).success,
    ).toBe(true);
    expect(appointmentSchema.safeParse({ ...base, type: "EMERGENCY" }).success).toBe(true);
  });

  it("checks vitals ranges and BP ordering", () => {
    expect(vitalsSchema.safeParse({ spo2: 120 }).success).toBe(false);
    expect(vitalsSchema.safeParse({ bpSystolic: 80, bpDiastolic: 90 }).success).toBe(false);
    expect(vitalsSchema.safeParse({ bpSystolic: 120, bpDiastolic: 80 }).success).toBe(true);
  });

  it("requires at least one diagnosis in the EMR", () => {
    const r = emrSchema.safeParse({
      vitals: {},
      chiefComplaint: "Cough",
      diagnoses: [],
      treatmentPlan: "Rest",
      familyHistory: { diabetes: false, hypertension: false, cancer: false, cardiac: false },
    });
    expect(r.success).toBe(false);
  });

  it("validates hospital onboarding and batch dates", () => {
    expect(hospitalSchema.shape.code.safeParse("ccmh").success).toBe(false);
    expect(
      medicineBatchSchema.safeParse({
        batchNumber: "ABC1",
        manufacturingDate: "2026-01-01",
        expiryDate: "2025-01-01",
        quantity: 1,
        unitCost: 1,
        mrp: 2,
      }).success,
    ).toBe(false);
  });
});
