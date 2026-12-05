"use client";

import { useRef } from "react";
import { cn } from "@/lib/utils";

/** 6-digit OTP input (PRD §7.1 verify-email / verify-phone). */
export function OtpInput({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join("").slice(0, length));
  };

  return (
    <div className="flex gap-2" role="group" aria-label="One-time code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? length : 1}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid}
          className={cn(
            "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/40 h-12 w-full min-w-0 rounded-md border text-center font-mono text-lg font-semibold shadow-xs outline-none focus-visible:ring-[3px]",
            invalid && "border-destructive",
          )}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            if (!v) return setAt(i, "");
            if (v.length > 1 && i === 0 && v.length >= length - 1) {
              // SMS autofill / paste of the whole code into the first box
              onChange(v.slice(0, length));
              refs.current[Math.min(v.length, length) - 1]?.focus();
              return;
            }
            setAt(i, v[v.length - 1]!);
            refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d) refs.current[i - 1]?.focus();
            if (e.key === "ArrowLeft") refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight") refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
            if (text) {
              e.preventDefault();
              onChange(text);
              refs.current[Math.min(text.length, length - 1)]?.focus();
            }
          }}
        />
      ))}
    </div>
  );
}
