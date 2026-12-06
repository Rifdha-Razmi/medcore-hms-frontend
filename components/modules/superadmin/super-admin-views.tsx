"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Hourglass,
  IndianRupee,
  Loader2,
  Plus,
  Stethoscope,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChartCard,
  BarChartCard,
  CHART_COLORS,
  DonutChart,
  LineChartCard,
} from "@/components/shared/charts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterTabs } from "@/components/shared/filter-tabs";
import { NumberField, SelectField, TextField } from "@/components/shared/form-fields";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { SectionCard } from "@/components/shared/section-card";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/shared/states";
import { HOSPITAL_STATUS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import {
  useCreateHospital,
  useHospitals,
  usePlatformStats,
  useVerifyHospital,
} from "@/services/admin";
import { hospitalSchema, type HospitalInput } from "@/lib/validators/admin";
import { formatCurrency, formatDate, formatNumber, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Hospital } from "@/types";

const PLAN_INFO = {
  STARTER: { price: 14900 },
  PROFESSIONAL: { price: 39000 },
  ENTERPRISE: { price: 89000 },
} as const;

function HospitalActions({ h }: { h: Hospital }) {
  const verify = useVerifyHospital();
  if (h.status === "PENDING_VERIFICATION")
    return (
      <ConfirmDialog
        trigger={
          <Button size="sm">
            <BadgeCheck /> Verify
          </Button>
        }
        title={`Verify ${h.name}?`}
        description={`Registration ${h.registrationNumber} will be marked verified and the hospital activated. The hospital admin account (${h.adminEmail}) will be able to sign in.`}
        confirmLabel="Verify & activate"
        onConfirm={() => verify.mutateAsync(h.id)}
      />
    );
  return null;
}

export function SuperAdminDashboard() {
  const stats = usePlatformStats();
  const pending = useHospitals({ status: "PENDING_VERIFICATION", limit: 5 });
  const d = stats.data;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Platform overview"
        actions={
          <Button asChild>
            <Link href="/super-admin/hospitals/new">
              <Plus /> Onboard hospital
            </Link>
          </Button>
        }
      />
      {stats.error && <ErrorState error={stats.error} onRetry={() => stats.refetch()} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Hospitals"
          value={d ? `${d.activeHospitals}/${d.hospitals}` : ""}
          hint="active / total"
          icon={Building2}
          loading={stats.isLoading}
          index={0}
        />
        <StatCard
          label="Pending verification"
          value={d?.pendingVerification ?? 0}
          icon={Hourglass}
          tone={d?.pendingVerification ? "warning" : "default"}
          loading={stats.isLoading}
          index={1}
        />
        <StatCard
          label="Monthly recurring revenue"
          value={formatCurrency(d?.mrr ?? 0)}
          icon={IndianRupee}
          tone="success"
          loading={stats.isLoading}
          index={2}
        />
        <StatCard
          label="Patients · doctors"
          value={d ? `${formatNumber(d.totalPatients)} · ${d.totalDoctors}` : ""}
          icon={Users}
          tone="info"
          loading={stats.isLoading}
          index={3}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <SectionCard title="Subscription revenue" description="MRR by month, last 12 months">
          {d ? (
            <AreaChartCard
              data={d.revenueByMonth}
              series={[{ key: "value", name: "MRR", color: CHART_COLORS[0]! }]}
              valueFormatter={(v) => formatCurrency(v)}
              height={240}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </SectionCard>
        <SectionCard
          title="Awaiting verification"
          flush
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link href="/super-admin/hospitals?status=PENDING_VERIFICATION">All</Link>
            </Button>
          }
        >
          {pending.isLoading ? (
            <ListSkeleton rows={3} />
          ) : pending.data?.data.length ? (
            <ul className="divide-y">
              {pending.data.data.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{h.name}</p>
                    <p className="text-muted-foreground truncate text-xs">
                      {h.address.city} · {titleCase(h.type)} · {formatDate(h.createdAt)}
                    </p>
                  </div>
                  <HospitalActions h={h} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={BadgeCheck} title="No hospitals waiting" className="py-8" />
          )}
        </SectionCard>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Hospital growth">
          {d ? (
            <LineChartCard
              data={d.hospitalGrowth}
              series={[{ key: "value", name: "Hospitals", color: CHART_COLORS[3]! }]}
              height={200}
            />
          ) : (
            <Skeleton className="h-52" />
          )}
        </SectionCard>
        <SectionCard title="Plan mix">
          {d ? (
            <DonutChart
              data={d.planMix.map((p, i) => ({
                name: titleCase(p.plan),
                value: p.count,
                color: CHART_COLORS[i]!,
              }))}
              height={170}
            />
          ) : (
            <Skeleton className="h-44" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}

export function HospitalsPage() {
  const router = useRouter();
  const defaults = useMemo(() => ({ status: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useHospitals({
    status: params.status === "all" ? undefined : params.status,
    search: params.search,
    page,
    limit: 15,
  });
  const columns: Column<Hospital>[] = [
    {
      key: "n",
      header: "Hospital",
      cell: (h) => (
        <div>
          <p className="font-medium">{h.name}</p>
          <p className="text-muted-foreground text-xs">
            <span className="font-mono">{h.code}</span> · {h.address.city}, {h.address.state}
          </p>
        </div>
      ),
    },
    {
      key: "t",
      header: "Type",
      cell: (h) => <span className="text-muted-foreground">{titleCase(h.type)}</span>,
      hideBelow: "lg",
    },
    {
      key: "p",
      header: "Plan",
      cell: (h) => (
        <div>
          <Badge variant="outline">{titleCase(h.plan)}</Badge>
          <p className="text-muted-foreground mt-0.5 text-[11px] tabular-nums">
            {formatCurrency(h.monthlyFee)}/mo
          </p>
        </div>
      ),
      hideBelow: "md",
    },
    {
      key: "u",
      header: "Usage",
      cell: (h) => (
        <span className="text-muted-foreground text-xs tabular-nums">
          {h.stats?.doctors ?? 0} doctors · {h.stats?.patients ?? 0} patients
        </span>
      ),
      hideBelow: "lg",
    },
    {
      key: "s",
      header: "Status",
      cell: (h) => <StatusBadge map={HOSPITAL_STATUS} status={h.status} />,
    },
    {
      key: "a",
      header: "",
      className: "text-right",
      cell: (h) => (
        <div onClick={(e) => e.stopPropagation()}>
          <HospitalActions h={h} />
        </div>
      ),
    },
  ];
  return (
    <div>
      <PageHeader
        title="Hospitals"
        actions={
          <Button onClick={() => router.push("/super-admin/hospitals/new")}>
            <Plus /> Onboard hospital
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.status}
          onChange={(status) => set({ status })}
          options={[
            { value: "all", label: "All" },
            { value: "ACTIVE", label: "Active" },
            { value: "PENDING_VERIFICATION", label: "Pending" },
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Name, code or city"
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
          rowKey={(h) => h.id}
          empty={{ title: "No hospitals", icon: Building2 }}
        />
      </Card>
    </div>
  );
}

const STEPS = [
  { title: "Hospital", fields: ["name", "code", "type", "registrationNumber", "bedCount"] },
  {
    title: "Contact & address",
    fields: [
      "email",
      "phone",
      "address.line1",
      "address.city",
      "address.state",
      "address.postalCode",
      "address.country",
    ],
  },
  { title: "Plan & administrator", fields: ["plan", "adminName", "adminEmail"] },
] as const;

/** Hospital onboarding flow — Super Admin creates, then verifies (PRD §02 Week 1). */
export function OnboardHospital() {
  const router = useRouter();
  const create = useCreateHospital();
  const [step, setStep] = useState(0);
  const form = useForm<HospitalInput>({
    resolver: zodResolver(hospitalSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      code: "",
      type: "MULTI_SPECIALITY",
      registrationNumber: "",
      bedCount: 50,
      email: "",
      phone: "",
      address: { line1: "", line2: "", city: "", state: "", postalCode: "", country: "India" },
      plan: "PROFESSIONAL",
      adminName: "",
      adminEmail: "",
    },
  });
  const plan = form.watch("plan");
  const next = async () => {
    const ok = await form.trigger(STEPS[step]!.fields as unknown as (keyof HospitalInput)[]);
    if (ok) setStep((s) => s + 1);
  };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Onboard a hospital" />
      <ol className="mb-5 grid grid-cols-3 gap-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                i < step && "border-primary bg-primary text-primary-foreground",
                i === step && "border-primary text-primary",
              )}
            >
              {i < step ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("text-[13px] font-medium", i > step && "text-muted-foreground")}>
              {s.title}
            </span>
          </li>
        ))}
      </ol>
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((v) =>
            create.mutate(v, {
              onSuccess: () => router.push("/super-admin/hospitals?status=PENDING_VERIFICATION"),
            }),
          )}
        >
          <Card className="p-5">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.18 }}
            >
              {step === 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    control={form.control}
                    name="name"
                    label="Hospital name"
                    required
                    className="sm:col-span-2"
                  />
                  <TextField
                    control={form.control}
                    name="code"
                    label="Hospital code"
                    required
                    placeholder="CCMH"
                    description="3–8 uppercase letters or digits"
                  />
                  <SelectField
                    control={form.control}
                    name="type"
                    label="Facility type"
                    options={[
                      "CLINIC",
                      "GENERAL",
                      "MULTI_SPECIALITY",
                      "DIAGNOSTIC_CENTRE",
                      "TELEHEALTH",
                    ].map((t) => ({ value: t, label: titleCase(t) }))}
                  />
                  <TextField
                    control={form.control}
                    name="registrationNumber"
                    label="Registration number"
                    required
                  />
                  <NumberField
                    control={form.control}
                    name="bedCount"
                    label="Licensed beds"
                    step="1"
                    required
                  />
                </div>
              )}
              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    control={form.control}
                    name="email"
                    label="Contact email"
                    type="email"
                    required
                  />
                  <TextField control={form.control} name="phone" label="Contact phone" required />
                  <TextField
                    control={form.control}
                    name="address.line1"
                    label="Address"
                    required
                    className="sm:col-span-2"
                  />
                  <TextField control={form.control} name="address.city" label="City" required />
                  <TextField control={form.control} name="address.state" label="State" required />
                  <TextField
                    control={form.control}
                    name="address.postalCode"
                    label="PIN code"
                    required
                  />
                  <TextField
                    control={form.control}
                    name="address.country"
                    label="Country"
                    required
                  />
                </div>
              )}
              {step === 2 && (
                <div className="space-y-4">
                  <div
                    className="grid gap-2 sm:grid-cols-3"
                    role="radiogroup"
                    aria-label="Subscription plan"
                  >
                    {(Object.keys(PLAN_INFO) as (keyof typeof PLAN_INFO)[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={plan === p}
                        onClick={() => form.setValue("plan", p)}
                        className={cn(
                          "hover:bg-accent rounded-lg border p-3 text-left transition-colors",
                          plan === p && "border-primary bg-primary/[0.06] ring-primary ring-1",
                        )}
                      >
                        <p className="text-sm font-semibold">{titleCase(p)}</p>
                        <p className="mt-1 text-lg font-semibold tabular-nums">
                          {formatCurrency(PLAN_INFO[p].price)}
                          <span className="text-muted-foreground text-xs font-normal">/mo</span>
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      control={form.control}
                      name="adminName"
                      label="Hospital admin name"
                      required
                    />
                    <TextField
                      control={form.control}
                      name="adminEmail"
                      label="Hospital admin email"
                      type="email"
                      required
                    />
                  </div>
                </div>
              )}
            </motion.div>
          </Card>
          <div className="mt-4 flex justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0}
              onClick={() => setStep((s) => s - 1)}
            >
              <ChevronLeft /> Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={next}>
                Continue <ChevronRight />
              </Button>
            ) : (
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? <Loader2 className="animate-spin" /> : <Building2 />} Create
                hospital
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}

export function GlobalAnalytics() {
  const { data: d, isLoading, error, refetch } = usePlatformStats();
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <div className="space-y-4">
      <PageHeader title="Global analytics" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active hospitals"
          value={d?.activeHospitals ?? 0}
          icon={Building2}
          loading={isLoading}
        />
        <StatCard
          label="Doctors"
          value={d?.totalDoctors ?? 0}
          icon={Stethoscope}
          loading={isLoading}
        />
        <StatCard
          label="Patients"
          value={formatNumber(d?.totalPatients ?? 0)}
          icon={Users}
          loading={isLoading}
        />
        <StatCard
          label="MRR"
          value={formatCurrency(d?.mrr ?? 0)}
          icon={IndianRupee}
          tone="success"
          loading={isLoading}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Appointments by hospital">
          {d ? (
            <BarChartCard
              data={d.appointmentsByHospital}
              series={[{ key: "value", name: "Appointments", color: CHART_COLORS[0]! }]}
              height={240}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </SectionCard>
        <SectionCard title="Subscription revenue">
          {d ? (
            <AreaChartCard
              data={d.revenueByMonth}
              series={[{ key: "value", name: "MRR", color: CHART_COLORS[1]! }]}
              valueFormatter={(v) => formatCurrency(v)}
              height={240}
            />
          ) : (
            <Skeleton className="h-60" />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
