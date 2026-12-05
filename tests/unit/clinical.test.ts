import { describe, expect, it } from "vitest";
import { bmiCategory, calculateBmi, flagLabValue, formatRefRange, vitalTone } from "@/lib/clinical";
import { validateUpload } from "@/lib/files";
import { ageFromDob, initials } from "@/lib/format";
import { sanitizePayload, sanitizeText } from "@/lib/sanitize";

describe("clinical helpers", () => {
  it("auto-calculates BMI (PRD §7.3)", () => {
    expect(calculateBmi(175, 70)).toBe(22.9);
    expect(calculateBmi(undefined, 70)).toBeUndefined();
    expect(bmiCategory(31)?.label).toBe("Obese");
  });

  it("flags lab values against reference ranges", () => {
    const hb = { refLow: 13, refHigh: 17.5 };
    expect(flagLabValue("14.2", hb)).toBe("NORMAL");
    expect(flagLabValue("12.1", hb)).toBe("LOW");
    expect(flagLabValue("18.0", hb)).toBe("HIGH");
    expect(flagLabValue("8.0", hb)).toBe("CRITICAL");
    expect(flagLabValue("", hb)).toBe("NORMAL");
    expect(formatRefRange({ refLow: 13, refHigh: 17.5, unit: "g/dL" })).toBe("13 – 17.5 g/dL");
  });

  it("grades vitals", () => {
    expect(vitalTone("spo2", 88)).toBe("critical");
    expect(vitalTone("pulse", 105)).toBe("warning");
    expect(vitalTone("temperature", 36.8)).toBe("normal");
  });
});

describe("security helpers (PRD §10)", () => {
  it("rejects executables and mismatched extensions", () => {
    expect(validateUpload({ name: "virus.exe", size: 10, type: "application/pdf" })).toMatch(
      /Executable/,
    );
    expect(validateUpload({ name: "scan.png", size: 10, type: "application/pdf" })).toMatch(
      /extension/,
    );
    expect(
      validateUpload({ name: "scan.pdf", size: 21 * 1024 * 1024, type: "application/pdf" }),
    ).toMatch(/20 MB/);
    expect(validateUpload({ name: "scan.pdf", size: 1024, type: "application/pdf" })).toBeNull();
  });

  it("strips HTML from user input with DOMPurify", () => {
    expect(sanitizeText('<img src=x onerror="alert(1)">Fever')).toBe("Fever");
    expect(
      sanitizePayload({ note: "<script>alert(1)</script>ok", n: 3, list: ["<b>a</b>"] }),
    ).toEqual({ note: "ok", n: 3, list: ["a"] });
  });
});

describe("formatters", () => {
  it("computes age and initials", () => {
    expect(ageFromDob("2000-06-15", new Date("2026-06-14"))).toBe(25);
    expect(initials("Dr. Rohan Mehta")).toBe("RM");
  });
});
