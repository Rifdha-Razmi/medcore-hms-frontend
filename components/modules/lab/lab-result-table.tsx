import { ArrowDown, ArrowUp, TriangleAlert } from "lucide-react";
import { formatRefRange } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { LabTestResult } from "@/types";

/** Results with out-of-range values flagged in red (PRD §7.5 hint). */
export function LabResultTable({
  results,
  compact,
}: {
  results: LabTestResult[];
  compact?: boolean;
}) {
  return (
    <div className="space-y-4">
      {results.map((r) => (
        <div key={r.testId}>
          {!compact && <p className="mb-1.5 text-[13px] font-semibold">{r.testName}</p>}
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-[13px]">
              <thead className="bg-muted/50 text-muted-foreground text-[11px] tracking-wide uppercase">
                <tr>
                  <th className="px-3 py-1.5 text-left font-semibold">Parameter</th>
                  <th className="px-3 py-1.5 text-right font-semibold">Result</th>
                  <th className="px-3 py-1.5 text-left font-semibold">Reference</th>
                  <th className="px-3 py-1.5 text-left font-semibold">Flag</th>
                </tr>
              </thead>
              <tbody>
                {r.values.map((v) => {
                  const abnormal = v.flag !== "NORMAL";
                  return (
                    <tr
                      key={v.key}
                      className={cn("border-t", v.flag === "CRITICAL" && "bg-critical/[0.07]")}
                    >
                      <td className="px-3 py-1.5">{v.name}</td>
                      <td
                        className={cn(
                          "px-3 py-1.5 text-right font-semibold tabular-nums",
                          abnormal && "text-critical",
                        )}
                      >
                        {v.value || "—"}{" "}
                        <span className="text-muted-foreground text-[11px] font-normal">
                          {v.unit}
                        </span>
                      </td>
                      <td className="text-muted-foreground px-3 py-1.5 text-xs tabular-nums">
                        {formatRefRange(v)}
                      </td>
                      <td className="px-3 py-1.5">
                        {v.flag === "HIGH" && (
                          <span className="text-critical inline-flex items-center gap-0.5 text-xs font-semibold">
                            <ArrowUp className="size-3" /> High
                          </span>
                        )}
                        {v.flag === "LOW" && (
                          <span className="text-critical inline-flex items-center gap-0.5 text-xs font-semibold">
                            <ArrowDown className="size-3" /> Low
                          </span>
                        )}
                        {v.flag === "CRITICAL" && (
                          <span className="bg-critical inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white uppercase dark:bg-red-700">
                            <TriangleAlert className="size-3" /> Critical
                          </span>
                        )}
                        {v.flag === "NORMAL" && (
                          <span className="text-muted-foreground text-xs">Normal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
