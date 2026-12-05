"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

/** One heartbeat (P wave, QRS complex, T wave) starting at x, on a baseline at y. */
function beat(x: number, y: number) {
  return [
    `L${x + 30} ${y}`,
    `Q${x + 38} ${y - 9} ${x + 46} ${y}`, // P wave
    `L${x + 56} ${y}`,
    `L${x + 60} ${y + 6}`, // Q
    `L${x + 66} ${y - 52}`, // R
    `L${x + 72} ${y + 16}`, // S
    `L${x + 77} ${y}`,
    `L${x + 92} ${y}`,
    `Q${x + 104} ${y - 16} ${x + 116} ${y}`, // T wave
  ].join(" ");
}

function tracePath(width: number, y: number, spacing: number) {
  let d = `M0 ${y}`;
  for (let x = 20; x + 120 < width; x += spacing) d += ` ${beat(x, y)}`;
  return `${d} L${width} ${y}`;
}

/** Seconds between sweeps, like a bedside monitor redrawing its trace. */
const SWEEP_SECONDS = 5;

/**
 * Rhythm strip that sweeps across every few seconds: a bright point draws the trace,
 * it holds, fades, and the next sweep begins. A faint copy stays underneath so the
 * strip is never empty. Reduced-motion users get the still trace.
 */
export function RhythmStrip({ className, compact }: { className?: string; compact?: boolean }) {
  const reduce = useReducedMotion();
  const width = compact ? 600 : 900;
  const d = tracePath(width, 70, compact ? 150 : 180);
  const line = {
    d,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    vectorEffect: "non-scaling-stroke" as const,
    pathLength: 1,
  };
  const loop = {
    duration: SWEEP_SECONDS,
    repeat: Infinity,
    ease: "linear" as const,
  };
  return (
    <svg
      viewBox={`0 0 ${width} 100`}
      preserveAspectRatio="none"
      className={cn("w-full", className)}
      aria-hidden
    >
      <path {...line} strokeWidth={2} opacity={reduce ? 1 : 0.14} />
      {!reduce && (
        <>
          <motion.path
            {...line}
            strokeWidth={2}
            strokeDasharray="1 1"
            initial={{ strokeDashoffset: 1, opacity: 1 }}
            animate={{ strokeDashoffset: [1, 0, 0, 0], opacity: [1, 1, 1, 0] }}
            transition={{ ...loop, times: [0, 0.45, 0.85, 1] }}
          />
          <motion.path
            {...line}
            stroke="white"
            strokeWidth={4}
            strokeDasharray="0.004 2"
            style={{ filter: "drop-shadow(0 0 6px var(--sidebar-primary))" }}
            initial={{ strokeDashoffset: 0.004, opacity: 1 }}
            animate={{ strokeDashoffset: [0.004, -1, -1], opacity: [1, 1, 0] }}
            transition={{ ...loop, times: [0, 0.45, 0.46] }}
          />
        </>
      )}
    </svg>
  );
}

/** Brand side of the sign-in screens, styled like a bedside monitor. */
export function AuthPanel() {
  return (
    <aside className="brand-dark bg-sidebar text-sidebar-foreground relative hidden overflow-hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
      {/* Monitor grid: small squares with a heavier line every fifth, as on ECG paper. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage: [
            "linear-gradient(var(--sidebar-border) 1px, transparent 1px)",
            "linear-gradient(90deg, var(--sidebar-border) 1px, transparent 1px)",
            "linear-gradient(color-mix(in oklch, var(--sidebar-border) 45%, transparent) 1px, transparent 1px)",
            "linear-gradient(90deg, color-mix(in oklch, var(--sidebar-border) 45%, transparent) 1px, transparent 1px)",
          ].join(","),
          backgroundSize: "80px 80px, 80px 80px, 16px 16px, 16px 16px",
        }}
      />
      <div className="relative flex flex-1 flex-col px-12 py-10 xl:px-16">
        <Logo inverted />

        <div className="text-sidebar-primary -mx-12 mt-auto xl:-mx-16">
          <RhythmStrip className="h-28 drop-shadow-[0_0_6px_currentColor]" />
        </div>

        <motion.div
          className="mx-auto mt-10 text-center"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
        >
          <h2 className="text-[34px] leading-[1.1] font-semibold tracking-tight">
            Welcome to MedCore
          </h2>
          <p className="text-sidebar-muted mt-3 text-[15px]">Hospital Management Platform</p>
        </motion.div>

        <p className="text-sidebar-muted mt-auto pt-10 text-center text-xs">
          © {new Date().getFullYear()} MedCore
        </p>
      </div>
    </aside>
  );
}
