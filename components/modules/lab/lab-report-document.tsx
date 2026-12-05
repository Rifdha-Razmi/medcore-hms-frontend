import { formatRefRange } from "@/lib/clinical";
import { formatDateTime } from "@/lib/format";
import type { LabOrder } from "@/types";

/** Printable lab report with out-of-range values flagged. */
export function LabReportDocument({
  order,
  hospitalName,
}: {
  order: LabOrder;
  hospitalName?: string;
}) {
  const approved = order.timeline.find((t) => t.status === "APPROVED");
  const collected = order.timeline.find((t) => t.status === "SAMPLE_COLLECTED");
  return (
    <article className="mx-auto max-w-[780px] bg-white p-8 text-[13px] text-slate-900 print:p-0">
      <header className="flex items-start justify-between border-b-2 border-[#1d7286] pb-4">
        <div>
          <p className="text-lg font-bold text-[#1d7286]">{hospitalName ?? "MedCore HMS"}</p>
          <p className="text-xs text-slate-500">Department of Laboratory Medicine</p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono text-sm font-semibold">{order.number}</p>
          <p className="text-slate-500">Reported {approved ? formatDateTime(approved.at) : "—"}</p>
        </div>
      </header>
      <section className="grid grid-cols-3 gap-4 border-b py-3 text-xs">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Patient
          </p>
          <p className="mt-0.5 text-[13px] font-semibold">{order.patient.name}</p>
          <p className="font-mono text-slate-500">{order.patient.mrn}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Referred by
          </p>
          <p className="mt-0.5">{order.doctor.name}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Sample collected
          </p>
          <p className="mt-0.5">{collected ? formatDateTime(collected.at) : "—"}</p>
        </div>
      </section>
      {order.results?.map((r) => (
        <section key={r.testId} className="mt-4">
          <p className="mb-1 text-sm font-semibold">{r.testName}</p>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b text-[10px] tracking-wider text-slate-500 uppercase">
                <th className="py-1.5">Investigation</th>
                <th className="py-1.5 text-right">Result</th>
                <th className="py-1.5 pl-4">Unit</th>
                <th className="py-1.5">Reference range</th>
              </tr>
            </thead>
            <tbody>
              {r.values.map((v) => (
                <tr key={v.key} className="border-b">
                  <td className="py-1.5">{v.name}</td>
                  <td
                    className={`py-1.5 text-right tabular-nums ${v.flag !== "NORMAL" ? "font-bold text-red-600" : ""}`}
                  >
                    {v.value}{" "}
                    {v.flag === "HIGH"
                      ? "H"
                      : v.flag === "LOW"
                        ? "L"
                        : v.flag === "CRITICAL"
                          ? "!!"
                          : ""}
                  </td>
                  <td className="py-1.5 pl-4 text-slate-500">{v.unit}</td>
                  <td className="py-1.5 text-slate-500">{formatRefRange(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      {order.technicianRemarks && (
        <p className="mt-4 text-xs text-slate-600">Remarks: {order.technicianRemarks}</p>
      )}
      <footer className="mt-10 flex items-end justify-between border-t pt-3 text-xs text-slate-500">
        <p>H = high · L = low · !! = critical. Values in red are outside the reference range.</p>
        <div className="text-right">
          <p className="font-medium text-slate-900">{approved?.by ?? "—"}</p>
          <p>Approved by senior lab technologist</p>
        </div>
      </footer>
    </article>
  );
}
