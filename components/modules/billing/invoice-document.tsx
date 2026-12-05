import { INVOICE_CATEGORY_LABELS, PAYMENT_METHOD_LABELS } from "@/constants/status";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import type { Invoice } from "@/types";

/** Printable invoice / receipt. */
export function InvoiceDocument({
  invoice: inv,
  hospitalName,
}: {
  invoice: Invoice;
  hospitalName?: string;
}) {
  return (
    <article className="mx-auto max-w-[780px] bg-white p-8 text-[13px] text-slate-900 print:p-0">
      <header className="flex items-start justify-between border-b-2 border-[#1d7286] pb-4">
        <div>
          <p className="text-lg font-bold text-[#1d7286]">{hospitalName ?? "MedCore HMS"}</p>
          <p className="text-xs text-slate-500">
            Tax invoice{inv.status === "PAID" ? " · Receipt" : ""}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="font-mono text-sm font-semibold">{inv.number}</p>
          <p className="text-slate-500">Issued {formatDate(inv.finalisedAt ?? inv.createdAt)}</p>
          <p className="text-slate-500">Due {formatDate(inv.dueDate)}</p>
        </div>
      </header>
      <section className="grid grid-cols-2 gap-6 border-b py-4">
        <div>
          <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Billed to
          </p>
          <p className="mt-0.5 font-semibold">{inv.patient.name}</p>
          <p className="font-mono text-xs whitespace-nowrap text-slate-500">{inv.patient.mrn}</p>
        </div>
        {inv.doctorName && (
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Consultant
            </p>
            <p className="mt-0.5">{inv.doctorName}</p>
          </div>
        )}
      </section>
      <table className="mt-4 w-full border-collapse text-left">
        <thead>
          <tr className="border-b text-[10px] tracking-wider text-slate-500 uppercase">
            <th className="py-1.5 pr-2">Description</th>
            <th className="py-1.5 pr-2">Category</th>
            <th className="py-1.5 pr-2 text-right">Qty</th>
            <th className="py-1.5 pr-2 text-right">Rate</th>
            <th className="py-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((i) => (
            <tr key={i.id} className="border-b">
              <td className="py-2 pr-2">{i.description}</td>
              <td className="py-2 pr-2 text-xs text-slate-500">
                {INVOICE_CATEGORY_LABELS[i.category]}
              </td>
              <td className="py-2 pr-2 text-right tabular-nums">{i.quantity}</td>
              <td className="py-2 pr-2 text-right tabular-nums">
                {formatCurrency(i.unitPrice, true)}
              </td>
              <td className="py-2 text-right tabular-nums">{formatCurrency(i.amount, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 ml-auto w-64 space-y-1 text-right tabular-nums">
        <p className="flex justify-between">
          <span className="text-slate-500">Subtotal</span>
          {formatCurrency(inv.subtotal, true)}
        </p>
        <p className="flex justify-between">
          <span className="text-slate-500">GST ({inv.taxRate}%)</span>
          {formatCurrency(inv.tax, true)}
        </p>
        <p className="flex justify-between border-t pt-1 text-base font-bold">
          <span>Total</span>
          {formatCurrency(inv.total, true)}
        </p>
        <p className="flex justify-between">
          <span className="text-slate-500">Paid</span>
          {formatCurrency(inv.amountPaid, true)}
        </p>
        <p className="flex justify-between font-semibold">
          <span>Balance due</span>
          {formatCurrency(inv.balance, true)}
        </p>
      </div>
      {inv.payments.length > 0 && (
        <section className="mt-6 border-t pt-3">
          <p className="mb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Payments
          </p>
          {inv.payments.map((p) => (
            <p key={p.id} className="flex justify-between text-xs">
              <span>
                {formatDateTime(p.createdAt)} · {PAYMENT_METHOD_LABELS[p.method]}{" "}
                {p.gatewayReference && (
                  <span className="font-mono text-slate-500">({p.gatewayReference})</span>
                )}
              </span>
              <span className="tabular-nums">{formatCurrency(p.amount, true)}</span>
            </p>
          ))}
        </section>
      )}
      <p className="mt-8 text-[11px] text-slate-500">
        This is a computer-generated invoice. For billing queries contact the accounts desk.
      </p>
    </article>
  );
}
