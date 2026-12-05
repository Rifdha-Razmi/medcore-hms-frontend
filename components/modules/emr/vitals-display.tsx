import { bmiCategory, vitalTone } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { Vitals } from "@/types";

const toneClass = {
  normal: "",
  warning: "text-[oklch(0.55_0.13_65)] dark:text-warning",
  critical: "text-critical",
};

export function VitalsDisplay({ vitals, className }: { vitals: Vitals; className?: string }) {
  const bmi = bmiCategory(vitals.bmi);
  const items: {
    label: string;
    value: string | undefined;
    unit: string;
    tone: keyof typeof toneClass;
  }[] = [
    {
      label: "BP",
      value: vitals.bpSystolic ? `${vitals.bpSystolic}/${vitals.bpDiastolic ?? "–"}` : undefined,
      unit: "mmHg",
      tone: [
        vitalTone("bpSystolic", vitals.bpSystolic),
        vitalTone("bpDiastolic", vitals.bpDiastolic),
      ].includes("critical")
        ? "critical"
        : [
              vitalTone("bpSystolic", vitals.bpSystolic),
              vitalTone("bpDiastolic", vitals.bpDiastolic),
            ].includes("warning")
          ? "warning"
          : "normal",
    },
    {
      label: "Pulse",
      value: vitals.pulse?.toString(),
      unit: "bpm",
      tone: vitalTone("pulse", vitals.pulse),
    },
    {
      label: "Temp",
      value: vitals.temperature?.toFixed(1),
      unit: "°C",
      tone: vitalTone("temperature", vitals.temperature),
    },
    {
      label: "SpO₂",
      value: vitals.spo2?.toString(),
      unit: "%",
      tone: vitalTone("spo2", vitals.spo2),
    },
    {
      label: "Resp",
      value: vitals.respiratoryRate?.toString(),
      unit: "/min",
      tone: vitalTone("respiratoryRate", vitals.respiratoryRate),
    },
    { label: "Height", value: vitals.heightCm?.toString(), unit: "cm", tone: "normal" },
    { label: "Weight", value: vitals.weightKg?.toString(), unit: "kg", tone: "normal" },
    {
      label: "BMI",
      value: vitals.bmi?.toFixed(1),
      unit: bmi?.label ?? "",
      tone: bmi?.tone ?? "normal",
    },
  ];
  return (
    <dl
      className={cn(
        "bg-border grid grid-cols-4 gap-px overflow-hidden rounded-md border",
        className,
      )}
    >
      {items.map((i) => (
        <div key={i.label} className="bg-card px-2.5 py-2">
          <dt className="text-muted-foreground text-[10px] font-semibold tracking-wide uppercase">
            {i.label}
          </dt>
          <dd className={cn("mt-0.5 text-sm font-semibold tabular-nums", toneClass[i.tone])}>
            {i.value ?? "—"}
            {i.value && (
              <span className="text-muted-foreground ml-1 text-[10px] font-normal">{i.unit}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
