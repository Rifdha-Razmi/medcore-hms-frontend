"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Department occupancy heat map (PRD §09 Hospital Admin dashboard). */
export function HeatMap({
  rows,
  columns,
}: {
  rows: { label: string; values: number[] }[];
  columns: string[];
}) {
  const color = (v: number) => {
    if (v >= 85) return "var(--critical)";
    if (v >= 65) return "var(--warning)";
    return "var(--chart-1)";
  };
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full border-separate border-spacing-[3px] text-[11px]"
        role="grid"
        aria-label="Department occupancy by hour"
      >
        <thead>
          <tr>
            <th className="w-32" />
            {columns.map((c) => (
              <th
                key={c}
                className="text-muted-foreground px-0.5 text-center font-medium tabular-nums"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th
                scope="row"
                className="truncate pr-2 text-left text-xs font-medium whitespace-nowrap"
              >
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td key={i} className="p-0">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className="h-7 min-w-5 rounded-[3px]"
                        style={{ background: color(v), opacity: 0.12 + (v / 100) * 0.88 }}
                        aria-label={`${r.label} ${columns[i]}: ${v}%`}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      {r.label} · {columns[i]} — {v}% occupied
                    </TooltipContent>
                  </Tooltip>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="text-muted-foreground mt-2 flex items-center justify-end gap-3 text-[11px]">
        <span className="flex items-center gap-1">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: "var(--chart-1)", opacity: 0.5 }}
          />{" "}
          &lt;65%
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm" style={{ background: "var(--warning)" }} /> 65–84%
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm" style={{ background: "var(--critical)" }} /> ≥85%
        </span>
      </div>
    </div>
  );
}
