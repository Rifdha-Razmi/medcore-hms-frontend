"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CreditCard,
  FileCheck2,
  Loader2,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { NumberField, SelectField, TextField } from "@/components/shared/form-fields";
import { SectionCard } from "@/components/shared/section-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ErrorState, PageSkeleton } from "@/components/shared/states";
import {
  INVOICE_CATEGORY_LABELS,
  INVOICE_STATUS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS,
} from "@/constants/status";
import { useAuth } from "@/hooks/use-auth";
import {
  useAddInvoiceItem,
  useFinaliseInvoice,
  useInvoice,
  useRemoveInvoiceItem,
} from "@/services/billing";
import { useBillingConfig } from "@/services/admin";
import { invoiceItemSchema, type InvoiceItemInput } from "@/lib/validators/admin";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { Role, type PaymentMethod } from "@/types";
import { PaymentDialog } from "./payment-dialog";

function AddLineForm({ invoiceId }: { invoiceId: string }) {
  const add = useAddInvoiceItem();
  const form = useForm<InvoiceItemInput>({
    resolver: zodResolver(invoiceItemSchema),
    defaultValues: { category: "PROCEDURE", description: "", quantity: 1, unitPrice: 0 },
  });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((v) =>
          add.mutate(
            { invoiceId, ...v },
            {
              onSuccess: () =>
                form.reset({ category: v.category, description: "", quantity: 1, unitPrice: 0 }),
            },
          ),
        )}
        className="grid items-start gap-2 border-t p-3 sm:grid-cols-[150px_minmax(0,1fr)_80px_120px_auto]"
      >
        <SelectField
          control={form.control}
          name="category"
          options={Object.entries(INVOICE_CATEGORY_LABELS).map(([value, label]) => ({
            value,
            label,
          }))}
        />
        <TextField control={form.control} name="description" placeholder="Description" />
        <NumberField control={form.control} name="quantity" placeholder="Qty" step="1" min={1} />
        <NumberField control={form.control} name="unitPrice" placeholder="Rate" unit="₹" />
        <Button type="submit" variant="outline" disabled={add.isPending}>
          {add.isPending ? <Loader2 className="animate-spin" /> : <Plus />} Add
        </Button>
      </form>
    </Form>
  );
}

export function InvoiceDetail({ invoiceId, backHref }: { invoiceId: string; backHref: string }) {
  const { user } = useAuth();
  const isPatient = user?.role === Role.PATIENT;
  const isStaff = user?.role === Role.RECEPTIONIST || user?.role === Role.ACCOUNTANT;
  const { data: inv, isLoading, error, refetch } = useInvoice(invoiceId);
  const config = useBillingConfig(isStaff);
  const finalise = useFinaliseInvoice();
  const remove = useRemoveInvoiceItem();
  const [payOpen, setPayOpen] = useState(false);

  if (isLoading) return <PageSkeleton />;
  if (error || !inv) return <ErrorState error={error} onRetry={() => refetch()} />;
  const draft = inv.status === "DRAFT";
  const editable = draft && isStaff;
  const payable =
    (inv.status === "FINALISED" || inv.status === "PARTIALLY_PAID") &&
    inv.balance > 0 &&
    (isStaff || isPatient);
  const methods: PaymentMethod[] = isPatient
    ? ["STRIPE_CARD", "RAZORPAY_UPI", "RAZORPAY_NETBANKING"]
    : (config.data?.enabledMethods ?? ["CASH", "STRIPE_CARD", "RAZORPAY_UPI"]);

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={backHref}>
          <ArrowLeft /> Invoices
        </Link>
      </Button>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-mono text-xl font-semibold">{inv.number}</h1>
            <StatusBadge map={INVOICE_STATUS} status={inv.status} />
            {inv.insuranceClaimId && (
              <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                <ShieldCheck className="text-success size-3.5" /> Insurance claim filed
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {inv.patient.name} · <span className="font-mono">{inv.patient.mrn}</span>
            {inv.doctorName && ` · ${inv.doctorName}`} · Created {formatDate(inv.createdAt)} · Due{" "}
            {formatDate(inv.dueDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!draft && (
            <Button variant="outline" asChild>
              <Link href={`/print/invoices/${inv.id}`}>
                <Printer /> {inv.status === "PAID" ? "Receipt" : "Print"}
              </Link>
            </Button>
          )}
          {editable && (
            <ConfirmDialog
              trigger={
                <Button disabled={!inv.items.length}>
                  <FileCheck2 /> Finalise & share
                </Button>
              }
              title="Finalise this invoice?"
              description={`The total of ${formatCurrency(inv.total, true)} will be locked and the patient notified by email and in-app.`}
              confirmLabel="Finalise"
              onConfirm={() => finalise.mutateAsync(inv.id)}
            />
          )}
          {payable && (
            <Button onClick={() => setPayOpen(true)}>
              <CreditCard /> {isPatient ? "Pay now" : "Take payment"}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Description</TableHead>
                <TableHead className="hidden sm:table-cell">Category</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Rate</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                {editable && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {inv.items.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>{i.description}</TableCell>
                  <TableCell className="text-muted-foreground hidden sm:table-cell">
                    {INVOICE_CATEGORY_LABELS[i.category]}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{i.quantity}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {formatCurrency(i.unitPrice, true)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatCurrency(i.amount, true)}
                  </TableCell>
                  {editable && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove line"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ invoiceId: inv.id, itemId: i.id })}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {!inv.items.length && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                    No line items yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {editable && <AddLineForm invoiceId={inv.id} />}
        </Card>

        <div className="space-y-4">
          <SectionCard title="Summary">
            <dl className="space-y-2 text-[13px] tabular-nums">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd>{formatCurrency(inv.subtotal, true)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">GST ({inv.taxRate}%)</dt>
                <dd>{formatCurrency(inv.tax, true)}</dd>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatCurrency(inv.total, true)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Paid</dt>
                <dd className="text-success">{formatCurrency(inv.amountPaid, true)}</dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Balance due</dt>
                <dd className={inv.balance > 0 ? "text-critical" : undefined}>
                  {formatCurrency(inv.balance, true)}
                </dd>
              </div>
            </dl>
          </SectionCard>
          <SectionCard title="Payments" flush>
            {inv.payments.length ? (
              <ul className="divide-y">
                {inv.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium">{PAYMENT_METHOD_LABELS[p.method]}</p>
                      <p className="text-muted-foreground truncate text-[11px]">
                        {formatDateTime(p.createdAt)}{" "}
                        {p.gatewayReference && (
                          <span className="font-mono">· {p.gatewayReference}</span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[13px] font-semibold tabular-nums">
                        {formatCurrency(p.amount, true)}
                      </p>
                      <StatusBadge map={PAYMENT_STATUS} status={p.status} withDot={false} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground px-4 py-4 text-xs">
                {draft ? "Payments open once the invoice is finalised." : "No payments yet."}
              </p>
            )}
          </SectionCard>
        </div>
      </div>
      {(payable || payOpen) && (
        <PaymentDialog invoice={inv} open={payOpen} onOpenChange={setPayOpen} methods={methods} />
      )}
    </div>
  );
}
