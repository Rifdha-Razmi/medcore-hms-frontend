"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import {
  CheckCircle2,
  CircleDashed,
  CreditCard,
  FilePlus2,
  FileText,
  IndianRupee,
  Loader2,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import {
  NumberField,
  SelectField,
  TextField,
  TextareaField,
} from "@/components/shared/form-fields";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ListSkeleton } from "@/components/shared/states";
import { CLAIM_STATUS, PAYMENT_METHOD_LABELS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import {
  useClaims,
  useCreateClaim,
  useInvoices,
  usePayments,
  useReconcilePayment,
  useUpdateClaim,
} from "@/services/billing";
import { useRevenueReport } from "@/services/admin";
import { claimSchema, type ClaimInput } from "@/lib/validators/admin";
import { formatCurrency, formatDate, formatDateTime, formatRelative } from "@/lib/format";
import type { InsuranceClaim, Payment } from "@/types";
import { RevenueReport } from "./revenue-report";

export function AccountsDashboard() {
  const today = format(new Date(), "yyyy-MM-dd");
  const todayRev = useRevenueReport(today, today);
  const unreconciled = usePayments({ reconciled: "false", limit: 1 });
  const claims = useClaims({ status: "SUBMITTED", limit: 1 });
  const review = useClaims({ status: "UNDER_REVIEW", limit: 1 });
  const recent = usePayments({ limit: 8 });
  return (
    <div className="space-y-5">
      <PageHeader
        title="Finance"
        actions={
          <Button asChild variant="outline">
            <Link href="/accounts/reports">
              <FileText /> Reports
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Collected today"
          value={formatCurrency(todayRev.data?.collected ?? 0)}
          icon={IndianRupee}
          tone="success"
          loading={todayRev.isLoading}
          index={0}
        />
        <StatCard
          label="Billed today"
          value={formatCurrency(todayRev.data?.total ?? 0)}
          icon={Receipt}
          loading={todayRev.isLoading}
          index={1}
        />
        <StatCard
          label="Unreconciled payments"
          value={unreconciled.data?.meta.total ?? 0}
          icon={CircleDashed}
          tone="warning"
          loading={unreconciled.isLoading}
          index={2}
        />
        <StatCard
          label="Open claims"
          value={(claims.data?.meta.total ?? 0) + (review.data?.meta.total ?? 0)}
          icon={ShieldCheck}
          tone="info"
          loading={claims.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <RevenueReport showGrowth={false} />
        </div>
        <SectionCard
          title="Latest payments"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/accounts/payments">All</Link>
            </Button>
          }
          className="h-fit"
        >
          {recent.isLoading ? (
            <ListSkeleton rows={5} />
          ) : (
            <ul className="divide-y">
              {recent.data?.data.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{p.patientName}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {PAYMENT_METHOD_LABELS[p.method]} · {formatRelative(p.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold tabular-nums">
                      {formatCurrency(p.amount)}
                    </p>
                    {!p.reconciled && (
                      <p className="dark:text-warning text-[10px] font-medium text-[oklch(0.55_0.13_65)]">
                        Unreconciled
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function PaymentsPage() {
  const defaults = useMemo(() => ({ reconciled: "all", method: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = usePayments({
    reconciled: params.reconciled === "all" ? undefined : params.reconciled,
    method: params.method === "all" ? undefined : params.method,
    search: params.search,
    page,
    limit: 20,
  });
  const reconcile = useReconcilePayment();
  const columns: Column<Payment>[] = [
    {
      key: "d",
      header: "Date",
      cell: (p) => (
        <span className="text-muted-foreground whitespace-nowrap">
          {formatDateTime(p.createdAt)}
        </span>
      ),
    },
    {
      key: "i",
      header: "Invoice",
      cell: (p) => (
        <Link
          href={`/invoices/${p.invoiceId}`}
          className="font-mono text-xs font-medium whitespace-nowrap hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {p.invoiceNumber}
        </Link>
      ),
    },
    { key: "p", header: "Patient", cell: (p) => p.patientName, hideBelow: "md" },
    {
      key: "m",
      header: "Method",
      cell: (p) => (
        <span className="inline-flex items-center gap-1.5">
          <CreditCard className="text-muted-foreground size-3.5" />
          {PAYMENT_METHOD_LABELS[p.method]}
        </span>
      ),
      hideBelow: "sm",
    },
    {
      key: "r",
      header: "Gateway ref.",
      cell: (p) => (
        <span className="text-muted-foreground font-mono text-xs whitespace-nowrap">
          {p.gatewayReference ?? "—"}
        </span>
      ),
      hideBelow: "lg",
    },
    {
      key: "a",
      header: "Amount",
      cell: (p) => (
        <span className="font-semibold tabular-nums">{formatCurrency(p.amount, true)}</span>
      ),
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "rec",
      header: "Reconciled",
      cell: (p) => (
        <label className="flex items-center gap-2">
          <Switch
            checked={p.reconciled}
            disabled={reconcile.isPending}
            onCheckedChange={(v) => reconcile.mutate({ id: p.id, reconciled: v })}
            aria-label="Reconciled"
          />
          {p.reconciled && <CheckCircle2 className="text-success size-4" />}
        </label>
      ),
    },
  ];
  return (
    <div>
      <PageHeader title="Payments & reconciliation" />
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <FilterTabs
            value={params.reconciled}
            onChange={(reconciled) => set({ reconciled })}
            options={[
              { value: "all", label: "All" },
              { value: "false", label: "Unreconciled" },
              { value: "true", label: "Reconciled" },
            ]}
          />
          <Select value={params.method} onValueChange={(method) => set({ method })}>
            <SelectTrigger className="w-48" aria-label="Payment method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All methods</SelectItem>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, l]) => (
                <SelectItem key={k} value={k}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Invoice, patient or reference"
        />
      </div>
      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(p) => p.id}
          empty={{ title: "No payments", icon: CreditCard }}
        />
      </Card>
    </div>
  );
}

function NewClaimDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const invoices = useInvoices({ status: "FINALISED,PARTIALLY_PAID,PAID", limit: 100 });
  const create = useCreateClaim();
  const form = useForm<ClaimInput>({
    resolver: zodResolver(claimSchema),
    defaultValues: {
      invoiceId: "",
      tpaName: "",
      insurer: "",
      policyNumber: "",
      claimAmount: 0,
      remarks: "",
    },
  });
  const eligible = (invoices.data?.data ?? []).filter((i) => !i.insuranceClaimId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New insurance claim</DialogTitle>
          <DialogDescription>
            Submit an invoice to the patient&apos;s TPA for cashless or reimbursement settlement.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              create.mutate(v, {
                onSuccess: () => {
                  form.reset();
                  onOpenChange(false);
                },
              }),
            )}
          >
            <SelectField
              control={form.control}
              name="invoiceId"
              label="Invoice"
              required
              className="sm:col-span-2"
              options={eligible.map((i) => ({
                value: i.id,
                label: `${i.number} · ${i.patient.name} · ${formatCurrency(i.total)}`,
              }))}
              onValueChange={(id) => {
                const inv = eligible.find((i) => i.id === id);
                if (inv) form.setValue("claimAmount", inv.total);
              }}
            />
            <TextField
              control={form.control}
              name="tpaName"
              label="TPA"
              required
              placeholder="MediAssist TPA"
            />
            <TextField
              control={form.control}
              name="insurer"
              label="Insurer"
              required
              placeholder="Star Health"
            />
            <TextField control={form.control} name="policyNumber" label="Policy number" required />
            <NumberField
              control={form.control}
              name="claimAmount"
              label="Claim amount"
              unit="₹"
              required
            />
            <TextareaField
              control={form.control}
              name="remarks"
              label="Remarks"
              rows={2}
              className="sm:col-span-2"
            />
            <DialogFooter className="sm:col-span-2">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending && <Loader2 className="animate-spin" />} Submit claim
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function ClaimActions({ claim }: { claim: InsuranceClaim }) {
  const update = useUpdateClaim();
  const [approveOpen, setApproveOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.round(claim.claimAmount * 0.9)));
  const [remarks, setRemarks] = useState("");
  const go = (
    status: InsuranceClaim["status"],
    extra: Partial<{ approvedAmount: number; remarks: string }> = {},
  ) => update.mutate({ id: claim.id, status, ...extra });
  return (
    <div className="flex justify-end gap-1">
      {claim.status === "SUBMITTED" && (
        <Button
          size="sm"
          variant="outline"
          disabled={update.isPending}
          onClick={() => go("UNDER_REVIEW")}
        >
          Mark under review
        </Button>
      )}
      {claim.status === "UNDER_REVIEW" && (
        <>
          <Button
            size="sm"
            variant="ghost"
            disabled={update.isPending}
            onClick={() => go("REJECTED", { remarks: "Rejected by TPA" })}
          >
            Reject
          </Button>
          <Button size="sm" disabled={update.isPending} onClick={() => setApproveOpen(true)}>
            Approve
          </Button>
        </>
      )}
      {claim.status === "APPROVED" && (
        <Button size="sm" disabled={update.isPending} onClick={() => go("SETTLED")}>
          Record settlement
        </Button>
      )}
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Approve {claim.number}</DialogTitle>
            <DialogDescription>Claimed {formatCurrency(claim.claimAmount, true)}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="appr">Approved amount</Label>
            <Input
              id="appr"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Label htmlFor="apprr" className="mt-2">
              Remarks
            </Label>
            <Input
              id="apprr"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Deductions, co-pay…"
            />
          </div>
          <DialogFooter>
            <Button
              disabled={!(Number(amount) > 0) || Number(amount) > claim.claimAmount}
              onClick={() => {
                go("APPROVED", { approvedAmount: Number(amount), remarks: remarks || undefined });
                setApproveOpen(false);
              }}
            >
              Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ClaimsPage() {
  const defaults = useMemo(() => ({ status: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const [newOpen, setNewOpen] = useState(false);
  const q = useClaims({
    status: params.status === "all" ? undefined : params.status,
    search: params.search,
    page,
    limit: 15,
  });
  const columns: Column<InsuranceClaim>[] = [
    {
      key: "n",
      header: "Claim",
      cell: (c) => (
        <div>
          <p className="font-mono text-xs font-medium whitespace-nowrap">{c.number}</p>
          <p className="text-muted-foreground font-mono text-[11px] whitespace-nowrap">
            {c.invoiceNumber}
          </p>
        </div>
      ),
    },
    {
      key: "p",
      header: "Patient",
      cell: (c) => <PersonCell name={c.patient.name} sub={c.policyNumber} />,
    },
    {
      key: "t",
      header: "TPA / insurer",
      cell: (c) => (
        <div>
          <p>{c.tpaName}</p>
          <p className="text-muted-foreground text-xs">{c.insurer}</p>
        </div>
      ),
      hideBelow: "md",
    },
    {
      key: "a",
      header: "Claimed",
      cell: (c) => <span className="tabular-nums">{formatCurrency(c.claimAmount)}</span>,
      className: "text-right",
      headerClassName: "text-right",
    },
    {
      key: "ap",
      header: "Approved",
      cell: (c) => (
        <span className="text-muted-foreground tabular-nums">
          {c.approvedAmount !== undefined ? formatCurrency(c.approvedAmount) : "—"}
        </span>
      ),
      className: "text-right",
      headerClassName: "text-right",
      hideBelow: "sm",
    },
    {
      key: "d",
      header: "Submitted",
      cell: (c) => <span className="text-muted-foreground">{formatDate(c.submittedAt)}</span>,
      hideBelow: "lg",
    },
    {
      key: "s",
      header: "Status",
      cell: (c) => <StatusBadge map={CLAIM_STATUS} status={c.status} />,
    },
    { key: "x", header: "", cell: (c) => <ClaimActions claim={c} /> },
  ];
  return (
    <div>
      <PageHeader
        title="Insurance claims"
        actions={
          <Button onClick={() => setNewOpen(true)}>
            <FilePlus2 /> New claim
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            ...Object.entries(CLAIM_STATUS).map(([value, s]) => ({ value, label: s.label })),
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Claim, patient or policy"
        />
      </div>
      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={q.data?.data}
          loading={q.isLoading}
          fetching={q.isFetching}
          error={q.error}
          onRetry={() => q.refetch()}
          meta={q.data?.meta}
          onPageChange={(p) => set({ page: String(p) })}
          rowKey={(c) => c.id}
          empty={{ title: "No claims", icon: ShieldCheck }}
        />
      </Card>
      <NewClaimDialog open={newOpen} onOpenChange={setNewOpen} />
    </div>
  );
}

export function ReportsPage() {
  return (
    <div>
      <PageHeader title="Financial reports" />
      <RevenueReport />
    </div>
  );
}
