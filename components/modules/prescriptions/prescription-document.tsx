import { FREQUENCY_LABELS } from "@/constants/status";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Prescription } from "@/types";

/**
 * Prescription document — the same HTML template the backend renders to PDF with Puppeteer
 * (PRD §7.4 hint). Used for on-screen view and print.
 */
export function PrescriptionDocument({ rx }: { rx: Prescription }) {
  return (
    <article className="mx-auto max-w-[780px] bg-white p-8 text-[13px] text-slate-900 print:p-0">
      <header className="flex items-start justify-between border-b-2 border-[#1d7286] pb-4">
        <div>
          <p className="text-lg font-bold text-[#1d7286]">{rx.hospitalName}</p>
          <p className="text-xs text-slate-500">Outpatient prescription</p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono font-semibold">{rx.number}</p>
          <p className="text-slate-500">{formatDateTime(rx.createdAt)}</p>
        </div>
      </header>
      <section className="grid grid-cols-2 gap-6 border-b py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Patient
          </p>
          <p className="mt-0.5 font-semibold">{rx.patient.name}</p>
          <p className="font-mono text-xs whitespace-nowrap text-slate-500">{rx.patient.mrn}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Prescriber
          </p>
          <p className="mt-0.5 font-semibold">{rx.doctor.name}</p>
          <p className="text-xs text-slate-500">
            {rx.doctor.qualification} · {rx.doctor.specialisation}
          </p>
          <p className="text-xs text-slate-500">Reg. no. {rx.doctor.registrationNumber}</p>
        </div>
      </section>
      <section className="border-b py-3">
        <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
          Diagnosis
        </p>
        <p className="mt-0.5">{rx.diagnosisSummary}</p>
      </section>
      <section className="py-4">
        <p className="mb-2 font-serif text-2xl font-bold text-[#1d7286] italic">℞</p>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b text-[10px] tracking-wider text-slate-500 uppercase">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Medicine</th>
              <th className="py-1.5 pr-2">Dosage</th>
              <th className="py-1.5 pr-2">Frequency</th>
              <th className="py-1.5 pr-2">Duration</th>
              <th className="py-1.5 text-right">Qty</th>
            </tr>
          </thead>
          <tbody>
            {rx.items.map((it, i) => (
              <tr key={it.id} className="border-b align-top last:border-0">
                <td className="py-2 pr-2 text-slate-500">{i + 1}</td>
                <td className="py-2 pr-2">
                  <p className="font-semibold">{it.medicineName}</p>
                  <p className="text-xs text-slate-500 capitalize">{it.form.toLowerCase()}</p>
                  {it.instructions && (
                    <p className="mt-0.5 text-xs text-slate-600 italic">{it.instructions}</p>
                  )}
                </td>
                <td className="py-2 pr-2">{it.dosage}</td>
                <td className="py-2 pr-2">
                  <span className="font-mono font-semibold">{it.frequency}</span>
                  <span className="block text-xs text-slate-500">
                    {FREQUENCY_LABELS[it.frequency]}
                  </span>
                </td>
                <td className="py-2 pr-2">{it.durationDays} days</td>
                <td className="py-2 text-right tabular-nums">{it.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rx.notes && <p className="mt-3 rounded bg-slate-50 p-2 text-xs">Note: {rx.notes}</p>}
      </section>
      <footer className="mt-6 flex items-end justify-between border-t pt-4">
        <p className="max-w-xs text-[11px] text-slate-500">
          Valid for 30 days from {formatDate(rx.createdAt)}. Dispense only against the original or
          the verified digital copy.
        </p>
        <div className="text-center">
          {rx.doctor.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={rx.doctor.signatureUrl} alt="Doctor's signature" className="mx-auto h-12" />
          ) : (
            <p className="font-serif text-xl text-[#1d7286] italic">
              {rx.doctor.name.replace("Dr. ", "")}
            </p>
          )}
          <p className="mt-1 border-t pt-1 text-xs font-medium">{rx.doctor.name}</p>
          <p className="text-[10px] text-slate-500">
            Digitally signed · {formatDateTime(rx.createdAt)}
          </p>
        </div>
      </footer>
    </article>
  );
}
