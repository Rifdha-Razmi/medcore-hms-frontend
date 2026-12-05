"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ClipboardCheck,
  Package,
  PackagePlus,
  PackageX,
  Pill,
  Plus,
  ShieldOff,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { PersonCell } from "@/components/shared/person-cell";
import { SearchInput } from "@/components/shared/search-input";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ListSkeleton } from "@/components/shared/states";
import { PRESCRIPTION_STATUS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import {
  useMedicine,
  useMedicines,
  usePrescriptions,
  useQuarantineBatch,
  useUpdateReorderLevel,
  useVerifyPrescription,
} from "@/services/orders";
import { daysToExpiry, EXPIRY_WARNING_DAYS, isExpired } from "@/lib/pharmacy";
import { formatCurrency, formatDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Medicine, MedicineBatch, Prescription } from "@/types";
import { PrescriptionSheet } from "../prescriptions/prescription-sheet";
import { DispenseDialog } from "./dispense-dialog";
import { AddMedicineDialog, ReceiveStockDialog } from "./stock-dialogs";

function ExpiryBadge({ batch }: { batch: Pick<MedicineBatch, "expiryDate" | "quarantined"> }) {
  if (batch.quarantined) return <Badge variant="muted">Quarantined</Badge>;
  if (isExpired(batch)) return <Badge variant="critical">Expired</Badge>;
  const d = daysToExpiry(batch);
  if (d <= EXPIRY_WARNING_DAYS) return <Badge variant="warning">{d}d left</Badge>;
  return (
    <span className="text-muted-foreground text-xs">
      {formatDate(batch.expiryDate, "MMM yyyy")}
    </span>
  );
}

function PrescriptionActions({
  rx,
  onDispense,
}: {
  rx: Prescription;
  onDispense: (r: Prescription) => void;
}) {
  const verify = useVerifyPrescription();
  if (rx.status === "ISSUED")
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={verify.isPending}
        onClick={(e) => {
          e.stopPropagation();
          verify.mutate(rx.id);
        }}
      >
        <ClipboardCheck /> Verify
      </Button>
    );
  if (rx.status === "VERIFIED" || rx.status === "PARTIALLY_DISPENSED")
    return (
      <Button
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onDispense(rx);
        }}
      >
        <Package /> Dispense
      </Button>
    );
  return null;
}

export function PharmacyDashboard() {
  const toVerify = usePrescriptions({ status: "ISSUED", limit: 6 }, { refetchInterval: 30_000 });
  const toDispense = usePrescriptions({ status: "VERIFIED,PARTIALLY_DISPENSED", limit: 1 });
  const low = useMedicines({ lowStock: true, limit: 8 });
  const expiring = useMedicines({ expiring: true, limit: 50 });
  const [dispense, setDispense] = useState<Prescription | null>(null);
  const expBatches = (expiring.data?.data ?? []).flatMap((m) =>
    m.batches
      .filter((b) => !b.quarantined && b.quantity > 0 && daysToExpiry(b) <= EXPIRY_WARNING_DAYS)
      .map((b) => ({ m, b })),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pharmacy"
        actions={
          <Button asChild>
            <Link href="/pharmacy/prescriptions">
              <Pill /> Prescription queue
            </Link>
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="To verify"
          value={toVerify.data?.meta.total ?? 0}
          icon={ClipboardCheck}
          tone="warning"
          loading={toVerify.isLoading}
          index={0}
        />
        <StatCard
          label="Ready to dispense"
          value={toDispense.data?.meta.total ?? 0}
          icon={Package}
          tone="info"
          loading={toDispense.isLoading}
          index={1}
        />
        <StatCard
          label="Low stock"
          value={low.data?.meta.total ?? 0}
          icon={PackageX}
          tone={low.data?.meta.total ? "critical" : "default"}
          loading={low.isLoading}
          index={2}
        />
        <StatCard
          label={`Expiring ≤ ${EXPIRY_WARNING_DAYS}d / expired`}
          value={expBatches.length}
          icon={Timer}
          tone={expBatches.length ? "warning" : "default"}
          loading={expiring.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <SectionCard title="New prescriptions" flush>
          {toVerify.isLoading ? (
            <ListSkeleton />
          ) : toVerify.data?.data.length ? (
            <ul className="divide-y">
              {toVerify.data.data.map((rx) => (
                <li key={rx.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {rx.patient.name}{" "}
                      <span className="text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                        {rx.number}
                      </span>
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {rx.items.length} {rx.items.length === 1 ? "item" : "items"} ·{" "}
                      {rx.doctor.name} · {formatRelative(rx.createdAt)}
                    </p>
                  </div>
                  <PrescriptionActions rx={rx} onDispense={setDispense} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Pill} title="No prescriptions waiting" />
          )}
        </SectionCard>
        <div className="space-y-4">
          <SectionCard
            title="Low-stock alerts"
            flush
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href="/pharmacy/inventory?filter=low">All</Link>
              </Button>
            }
          >
            <ul className="divide-y">
              {low.data?.data.map((m) => (
                <li key={m.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-critical text-xs tabular-nums">
                      {m.totalStock} / {m.reorderLevel}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, (m.totalStock / m.reorderLevel) * 100)}
                    aria-label={`${m.name} stock against reorder level`}
                    className="mt-1.5"
                    indicatorClassName="bg-critical"
                  />
                </li>
              ))}
              {!low.isLoading && !low.data?.data.length && (
                <EmptyState icon={Package} title="Stock levels healthy" className="py-6" />
              )}
            </ul>
          </SectionCard>
          <SectionCard
            title="Expiry watch"
            flush
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link href="/pharmacy/expiry">Tracker</Link>
              </Button>
            }
          >
            <ul className="divide-y">
              {expBatches.slice(0, 5).map(({ m, b }) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between gap-2 px-4 py-2 text-[13px]"
                >
                  <span className="min-w-0 truncate">
                    {m.name}{" "}
                    <span className="text-muted-foreground font-mono text-[11px] whitespace-nowrap">
                      {b.batchNumber}
                    </span>
                  </span>
                  <ExpiryBadge batch={b} />
                </li>
              ))}
              {!expiring.isLoading && !expBatches.length && (
                <EmptyState icon={Timer} title="Nothing expiring soon" className="py-6" />
              )}
            </ul>
          </SectionCard>
        </div>
      </div>
      <DispenseDialog rx={dispense} onOpenChange={(o) => !o && setDispense(null)} />
    </div>
  );
}

export function PrescriptionQueue() {
  const defaults = useMemo(
    () => ({ status: "ISSUED,VERIFIED,PARTIALLY_DISPENSED", search: "" }),
    [],
  );
  const { params, page, set } = useListParams(defaults);
  const q = usePrescriptions(
    { status: params.status, search: params.search, page, limit: 15 },
    { refetchInterval: 30_000 },
  );
  const [view, setView] = useState<Prescription | null>(null);
  const [dispense, setDispense] = useState<Prescription | null>(null);
  const columns: Column<Prescription>[] = [
    {
      key: "n",
      header: "Rx",
      cell: (r) => (
        <span className="font-mono text-xs font-medium whitespace-nowrap">{r.number}</span>
      ),
    },
    {
      key: "p",
      header: "Patient",
      cell: (r) => <PersonCell name={r.patient.name} sub={r.patient.mrn} />,
    },
    {
      key: "i",
      header: "Items",
      cell: (r) => (
        <span className="text-muted-foreground line-clamp-1">
          {r.items.map((i) => `${i.medicineName.split(" (")[0]} ×${i.quantity}`).join(", ")}
        </span>
      ),
      hideBelow: "md",
    },
    {
      key: "d",
      header: "Prescriber",
      cell: (r) => <span className="text-muted-foreground">{r.doctor.name}</span>,
      hideBelow: "lg",
    },
    {
      key: "t",
      header: "Received",
      cell: (r) => <span className="text-muted-foreground">{formatRelative(r.createdAt)}</span>,
      hideBelow: "sm",
    },
    {
      key: "s",
      header: "Status",
      cell: (r) => <StatusBadge map={PRESCRIPTION_STATUS} status={r.status} />,
    },
    {
      key: "a",
      header: "",
      cell: (r) => <PrescriptionActions rx={r} onDispense={setDispense} />,
      className: "text-right",
    },
  ];
  return (
    <div>
      <PageHeader title="Prescription queue" />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "ISSUED,VERIFIED,PARTIALLY_DISPENSED", label: "Open" },
            { value: "ISSUED", label: "To verify" },
            { value: "VERIFIED,PARTIALLY_DISPENSED", label: "To dispense" },
            { value: "DISPENSED", label: "Dispensed" },
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Patient, MRN or Rx number"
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
          rowKey={(r) => r.id}
          onRowClick={setView}
          empty={{ title: "Queue is empty", icon: Pill }}
        />
      </Card>
      <PrescriptionSheet
        rx={view}
        onOpenChange={(o) => !o && setView(null)}
        footer={
          view && (
            <PrescriptionActions
              rx={view}
              onDispense={(r) => {
                setView(null);
                setDispense(r);
              }}
            />
          )
        }
      />
      <DispenseDialog rx={dispense} onOpenChange={(o) => !o && setDispense(null)} />
    </div>
  );
}

function BatchSheet({
  medicine,
  onOpenChange,
  onReceive,
}: {
  medicine: Medicine | null;
  onOpenChange: (o: boolean) => void;
  onReceive: (m: Medicine) => void;
}) {
  const quarantine = useQuarantineBatch();
  const reorder = useUpdateReorderLevel();
  const [level, setLevel] = useState("");
  useEffect(() => setLevel(medicine ? String(medicine.reorderLevel) : ""), [medicine]);
  return (
    <Sheet open={!!medicine} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(96vw,640px)] gap-0 sm:max-w-none">
        {medicine && (
          <>
            <SheetHeader>
              <SheetTitle>
                {medicine.name}{" "}
                <span className="text-muted-foreground font-normal">{medicine.strength}</span>
              </SheetTitle>
              <SheetDescription>
                {medicine.genericName} · {medicine.manufacturer} · {medicine.category}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="grid grid-cols-3 gap-3">
                <StatCard
                  label="Dispensable stock"
                  value={medicine.totalStock}
                  tone={medicine.isLowStock ? "critical" : "success"}
                />
                <StatCard label="Reorder level" value={medicine.reorderLevel} />
                <StatCard label="Batches" value={medicine.batches.length} />
              </div>
              <div className="flex items-end gap-2">
                <div className="grid gap-1.5">
                  <label htmlFor="rl" className="text-[13px] font-medium">
                    Reorder level
                  </label>
                  <Input
                    id="rl"
                    type="number"
                    min={0}
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-32"
                  />
                </div>
                <Button
                  variant="outline"
                  disabled={reorder.isPending || Number(level) === medicine.reorderLevel}
                  onClick={() =>
                    reorder.mutate({ medicineId: medicine.id, reorderLevel: Number(level) })
                  }
                >
                  Update
                </Button>
                <Button className="ml-auto" onClick={() => onReceive(medicine)}>
                  <PackagePlus /> Receive stock
                </Button>
              </div>
              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Batch</TableHead>
                      <TableHead>Mfg</TableHead>
                      <TableHead>Expiry</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">MRP</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...medicine.batches]
                      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
                      .map((b) => (
                        <TableRow
                          key={b.id}
                          className={cn((b.quarantined || isExpired(b)) && "bg-muted/40")}
                        >
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {b.batchNumber}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {formatDate(b.manufacturingDate, "MMM yy")}
                          </TableCell>
                          <TableCell>
                            <ExpiryBadge batch={b} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{b.quantity}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatCurrency(b.mrp, true)}
                          </TableCell>
                          <TableCell className="text-right">
                            {b.quarantined ? (
                              !isExpired(b) && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    quarantine.mutate({
                                      medicineId: medicine.id,
                                      batchId: b.id,
                                      quarantined: false,
                                    })
                                  }
                                >
                                  Release
                                </Button>
                              )
                            ) : (
                              <Button
                                size="sm"
                                variant={isExpired(b) ? "destructive" : "ghost"}
                                onClick={() =>
                                  quarantine.mutate({
                                    medicineId: medicine.id,
                                    batchId: b.id,
                                    quarantined: true,
                                  })
                                }
                              >
                                <ShieldOff /> Quarantine
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </Card>
              <p className="text-muted-foreground text-xs">
                Expired batches are excluded from dispensing automatically and must be quarantined
                for disposal.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function InventoryPage() {
  const defaults = useMemo(() => ({ filter: "all", search: "", form: "", focus: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useMedicines({
    search: params.search,
    lowStock: params.filter === "low" ? true : undefined,
    expiring: params.filter === "expiring" ? true : undefined,
    form: params.form || undefined,
    page,
    limit: 15,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [receive, setReceive] = useState<Medicine | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  useEffect(() => {
    if (params.focus) setSelected(params.focus);
  }, [params.focus]);
  const detail = useMedicine(selected);
  const current = detail.data ?? q.data?.data.find((m) => m.id === selected) ?? null;
  const columns: Column<Medicine>[] = [
    {
      key: "n",
      header: "Medicine",
      cell: (m) => (
        <div>
          <p className="font-medium">
            {m.name} <span className="text-muted-foreground font-normal">{m.strength}</span>
          </p>
          <p className="text-muted-foreground text-xs">{m.genericName}</p>
        </div>
      ),
    },
    {
      key: "f",
      header: "Form",
      cell: (m) => (
        <span className="text-muted-foreground text-xs capitalize">{m.form.toLowerCase()}</span>
      ),
      hideBelow: "md",
    },
    {
      key: "c",
      header: "Category",
      cell: (m) => <span className="text-muted-foreground">{m.category}</span>,
      hideBelow: "lg",
    },
    {
      key: "s",
      header: "Stock",
      cell: (m) => (
        <div className="w-32">
          <p
            className={cn("text-[13px] font-medium tabular-nums", m.isLowStock && "text-critical")}
          >
            {m.totalStock}{" "}
            <span className="text-muted-foreground text-xs font-normal">/ {m.reorderLevel}</span>
          </p>
          <Progress
            value={Math.min(100, (m.totalStock / Math.max(1, m.reorderLevel * 2)) * 100)}
            aria-label={`${m.name} stock level`}
            className="mt-1"
            indicatorClassName={m.isLowStock ? "bg-critical" : "bg-success"}
          />
        </div>
      ),
    },
    {
      key: "e",
      header: "Nearest expiry",
      cell: (m) =>
        m.nearestExpiry ? (
          <ExpiryBadge batch={{ expiryDate: m.nearestExpiry, quarantined: false }} />
        ) : (
          "—"
        ),
      hideBelow: "sm",
    },
    {
      key: "a",
      header: "",
      cell: (m) =>
        m.isLowStock ? (
          <Badge variant="critical">
            <AlertTriangle /> Reorder
          </Badge>
        ) : null,
      hideBelow: "sm",
    },
  ];
  return (
    <div>
      <PageHeader
        title="Inventory"
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus /> Add medicine
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.filter}
          onChange={(filter) => set({ filter })}
          options={[
            { value: "all", label: "All" },
            { value: "low", label: "Low stock" },
            { value: "expiring", label: "Expiring / expired" },
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Brand, generic or category"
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
          rowKey={(m) => m.id}
          onRowClick={(m) => setSelected(m.id)}
          empty={{ title: "No medicines found", icon: Package }}
        />
      </Card>
      <BatchSheet
        medicine={current}
        onOpenChange={(o) => {
          if (!o) {
            setSelected(null);
            if (params.focus) set({ focus: undefined });
          }
        }}
        onReceive={setReceive}
      />
      <ReceiveStockDialog medicine={receive} onOpenChange={(o) => !o && setReceive(null)} />
      <AddMedicineDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}

export function ExpiryTracker() {
  const q = useMedicines({ limit: 100 });
  const quarantine = useQuarantineBatch();
  const rows = (q.data?.data ?? [])
    .flatMap((m) =>
      m.batches
        .filter((b) => b.quantity > 0 && !b.quarantined && daysToExpiry(b) <= EXPIRY_WARNING_DAYS)
        .map((b) => ({ m, b })),
    )
    .sort((a, b) => a.b.expiryDate.localeCompare(b.b.expiryDate));
  return (
    <div>
      <PageHeader title="Expiry tracker" />
      <Card className="overflow-hidden">
        <DataTable
          rows={rows}
          loading={q.isLoading}
          rowKey={(r) => r.b.id}
          rowClassName={(r) => (isExpired(r.b) ? "bg-critical/[0.05]" : undefined)}
          empty={{ title: `No batches expiring in ${EXPIRY_WARNING_DAYS} days`, icon: Timer }}
          columns={[
            {
              key: "m",
              header: "Medicine",
              cell: (r) => (
                <span className="font-medium">
                  {r.m.name}{" "}
                  <span className="text-muted-foreground font-normal">{r.m.strength}</span>
                </span>
              ),
            },
            {
              key: "b",
              header: "Batch",
              cell: (r) => (
                <span className="font-mono text-xs whitespace-nowrap">{r.b.batchNumber}</span>
              ),
            },
            {
              key: "e",
              header: "Expiry",
              cell: (r) => (
                <div className="flex items-center gap-2">
                  <span className="text-xs tabular-nums">{formatDate(r.b.expiryDate)}</span>
                  <ExpiryBadge batch={r.b} />
                </div>
              ),
            },
            {
              key: "q",
              header: "Qty",
              cell: (r) => <span className="tabular-nums">{r.b.quantity}</span>,
              hideBelow: "sm",
            },
            {
              key: "v",
              header: "Value",
              cell: (r) => (
                <span className="text-muted-foreground tabular-nums">
                  {formatCurrency(r.b.quantity * r.b.unitCost)}
                </span>
              ),
              hideBelow: "md",
            },
            {
              key: "a",
              header: "",
              className: "text-right",
              cell: (r) => (
                <Button
                  size="sm"
                  variant={isExpired(r.b) ? "destructive" : "outline"}
                  disabled={quarantine.isPending}
                  onClick={() =>
                    quarantine.mutate({ medicineId: r.m.id, batchId: r.b.id, quarantined: true })
                  }
                >
                  <ShieldOff /> Quarantine
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
