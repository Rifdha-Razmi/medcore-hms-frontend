import type { LabParameter, ResultFlag, Vitals } from "@/types";

/** BMI auto-calculation (PRD §7.3). Returns undefined when inputs are missing. */
export function calculateBmi(heightCm?: number, weightKg?: number): number | undefined {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return undefined;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export function bmiCategory(
  bmi?: number,
): { label: string; tone: "normal" | "warning" | "critical" } | null {
  if (bmi === undefined) return null;
  if (bmi < 18.5) return { label: "Underweight", tone: "warning" };
  if (bmi < 25) return { label: "Normal", tone: "normal" };
  if (bmi < 30) return { label: "Overweight", tone: "warning" };
  return { label: "Obese", tone: "critical" };
}

/** Flags lab values against the reference range modelled per test parameter (PRD §7.5 hint). */
export function flagLabValue(
  raw: string,
  param: Pick<LabParameter, "refLow" | "refHigh">,
): ResultFlag {
  const value = Number(raw);
  if (raw.trim() === "" || Number.isNaN(value)) return "NORMAL";
  const { refLow, refHigh } = param;
  if (refLow !== undefined && value < refLow) {
    return value < refLow * 0.7 ? "CRITICAL" : "LOW";
  }
  if (refHigh !== undefined && value > refHigh) {
    return value > refHigh * 1.3 ? "CRITICAL" : "HIGH";
  }
  return "NORMAL";
}

export function formatRefRange(p: Pick<LabParameter, "refLow" | "refHigh" | "refText" | "unit">) {
  if (p.refText) return p.refText;
  if (p.refLow !== undefined && p.refHigh !== undefined)
    return `${p.refLow} – ${p.refHigh} ${p.unit}`;
  if (p.refLow !== undefined) return `> ${p.refLow} ${p.unit}`;
  if (p.refHigh !== undefined) return `< ${p.refHigh} ${p.unit}`;
  return "—";
}

export type VitalTone = "normal" | "warning" | "critical";

/** Simple adult early-warning thresholds to colour vitals on screen. */
export function vitalTone(key: keyof Vitals, value?: number): VitalTone {
  if (value === undefined) return "normal";
  switch (key) {
    case "bpSystolic":
      return value >= 180 || value < 90 ? "critical" : value >= 140 ? "warning" : "normal";
    case "bpDiastolic":
      return value >= 120 || value < 60 ? "critical" : value >= 90 ? "warning" : "normal";
    case "pulse":
      return value > 130 || value < 45
        ? "critical"
        : value > 100 || value < 60
          ? "warning"
          : "normal";
    case "temperature":
      return value >= 39.5 || value < 35 ? "critical" : value >= 37.8 ? "warning" : "normal";
    case "spo2":
      return value < 90 ? "critical" : value < 95 ? "warning" : "normal";
    case "respiratoryRate":
      return value > 28 || value < 8 ? "critical" : value > 20 || value < 12 ? "warning" : "normal";
    default:
      return "normal";
  }
}
