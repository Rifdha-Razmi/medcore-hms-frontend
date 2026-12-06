"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2, Pencil, Plus, Save, Stethoscope, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Progress } from "@/components/ui/progress";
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
import { EmptyState, ErrorState, ListSkeleton, PageSkeleton } from "@/components/shared/states";
import { ROLE_LABELS } from "@/constants/roles";
import { PAYMENT_METHOD_LABELS } from "@/constants/status";
import { useListParams } from "@/hooks/use-list-params";
import {
  useBillingConfig,
  useCreateWard,
  useDepartments,
  useDoctors,
  useAddStaff,
  useSaveBillingConfig,
  useSaveDepartment,
  useSaveDoctor,
  useStaff,
  useToggleDoctor,
  useUpdateStaff,
} from "@/services/admin";
import {
  billingConfigSchema,
  departmentSchema,
  doctorSchema,
  staffSchema,
  type BillingConfigInput,
  type DepartmentInput,
  type DoctorInput,
  type StaffInput,
} from "@/lib/validators/admin";
import { formatCurrency, formatRelative, fullName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AuthUser, Department, Doctor, PaymentMethod, Ward } from "@/types";
import { BedBoard } from "../nurse/bed-board";

/* ───────────── Departments ───────────── */

function DepartmentDialog({
  dept,
  open,
  onOpenChange,
}: {
  dept: Department | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const save = useSaveDepartment();
  const doctors = useDoctors();
  const form = useForm<DepartmentInput>({ resolver: zodResolver(departmentSchema) });
  useEffect(() => {
    if (open)
      form.reset({
        name: dept?.name ?? "",
        code: dept?.code ?? "",
        floor: dept?.floor ?? "",
        description: dept?.description ?? "",
        headDoctorId: dept?.headDoctorId,
        totalBeds: dept?.totalBeds ?? 0,
      });
  }, [open, dept, form]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dept ? `Edit ${dept.name}` : "New department"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              save.mutate({ ...v, id: dept?.id }, { onSuccess: () => onOpenChange(false) }),
            )}
          >
            <TextField
              control={form.control}
              name="name"
              label="Name"
              required
              className="sm:col-span-2"
            />
            <TextField
              control={form.control}
              name="code"
              label="Code"
              required
              placeholder="CARD"
            />
            <TextField control={form.control} name="floor" label="Floor / wing" required />
            <SelectField
              control={form.control}
              name="headDoctorId"
              label="Head of department"
              options={(doctors.data?.data ?? []).map((d) => ({
                value: d.id,
                label: `Dr. ${fullName(d)}`,
              }))}
            />
            <NumberField
              control={form.control}
              name="totalBeds"
              label="Bed capacity"
              step="1"
              required
            />
            <TextareaField
              control={form.control}
              name="description"
              label="Description"
              rows={2}
              className="sm:col-span-2"
            />
            <DialogFooter className="sm:col-span-2">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" />} Save
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function DepartmentsPage() {
  const { data, isLoading, error, refetch } = useDepartments();
  const [edit, setEdit] = useState<Department | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader
        title="Departments"
        actions={
          <Button
            onClick={() => {
              setEdit(null);
              setOpen(true);
            }}
          >
            <Plus /> New department
          </Button>
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : isLoading ? (
        <ListSkeleton />
      ) : data?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((d) => (
            <Card key={d.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {d.name}{" "}
                    <Badge variant="outline" className="font-mono">
                      {d.code}
                    </Badge>
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {d.floor} · {d.headDoctorName ?? "No head assigned"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${d.name}`}
                  onClick={() => {
                    setEdit(d);
                    setOpen(true);
                  }}
                >
                  <Pencil />
                </Button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <p className="text-muted-foreground text-xs">Doctors</p>
                  <p className="font-semibold tabular-nums">{d.doctorCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Beds</p>
                  <p className="font-semibold tabular-nums">
                    {d.totalBeds ? `${d.occupiedBeds}/${d.totalBeds}` : "OPD only"}
                  </p>
                </div>
              </div>
              {d.totalBeds > 0 && (
                <Progress
                  value={(d.occupiedBeds / d.totalBeds) * 100}
                  aria-label={`${d.name} beds occupied`}
                  className="mt-2"
                  indicatorClassName={
                    d.occupiedBeds / d.totalBeds > 0.85 ? "bg-critical" : undefined
                  }
                />
              )}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState icon={Building2} title="No departments yet" />
      )}
      <DepartmentDialog dept={edit} open={open} onOpenChange={setOpen} />
    </div>
  );
}

/* ───────────── Doctors ───────────── */

function DoctorDialog({
  doctor,
  open,
  onOpenChange,
}: {
  doctor: Doctor | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const save = useSaveDoctor();
  const departments = useDepartments();
  const form = useForm<DoctorInput>({ resolver: zodResolver(doctorSchema) });
  useEffect(() => {
    if (open)
      form.reset({
        firstName: doctor?.firstName ?? "",
        lastName: doctor?.lastName ?? "",
        email: doctor?.email ?? "",
        phone: doctor?.phone ?? "",
        departmentIds: doctor?.departmentIds ?? [],
        specialisation: doctor?.specialisation ?? "",
        qualification: doctor?.qualification ?? "",
        registrationNumber: doctor?.registrationNumber ?? "",
        experienceYears: doctor?.experienceYears ?? 0,
        consultationFee: doctor?.consultationFee ?? 800,
        bio: doctor?.bio ?? "",
      });
  }, [open, doctor, form]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{doctor ? `Edit Dr. ${fullName(doctor)}` : "Add doctor"}</DialogTitle>
          <DialogDescription>
            {doctor
              ? "Update the doctor's profile."
              : "Creates the doctor's login and a default weekday schedule they can adjust."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) =>
              save.mutate({ ...v, id: doctor?.id }, { onSuccess: () => onOpenChange(false) }),
            )}
          >
            <TextField control={form.control} name="firstName" label="First name" required />
            <TextField control={form.control} name="lastName" label="Last name" required />
            <TextField
              control={form.control}
              name="email"
              label="Email"
              type="email"
              required
              disabled={!!doctor}
            />
            <TextField control={form.control} name="phone" label="Phone" required />
            <TextField
              control={form.control}
              name="specialisation"
              label="Specialisation"
              required
            />
            <TextField
              control={form.control}
              name="qualification"
              label="Qualification"
              required
              placeholder="MBBS, MD"
            />
            <TextField
              control={form.control}
              name="registrationNumber"
              label="Medical registration no."
              required
            />
            <NumberField
              control={form.control}
              name="experienceYears"
              label="Experience"
              unit="years"
              step="1"
              required
            />
            <NumberField
              control={form.control}
              name="consultationFee"
              label="Consultation fee"
              unit="₹"
              required
            />
            <FormField
              control={form.control}
              name="departmentIds"
              render={({ field }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel>Departments</FormLabel>
                  <div className="flex flex-wrap gap-2">
                    {departments.data?.map((d) => {
                      const on = field.value?.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          className={cn(
                            "flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs",
                            on && "border-primary bg-primary/[0.06]",
                          )}
                        >
                          <Checkbox
                            checked={on}
                            onCheckedChange={(v) =>
                              field.onChange(
                                v
                                  ? [...(field.value ?? []), d.id]
                                  : field.value.filter((x) => x !== d.id),
                              )
                            }
                          />
                          {d.name}
                        </label>
                      );
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <TextareaField
              control={form.control}
              name="bio"
              label="Short bio"
              rows={2}
              className="sm:col-span-2"
            />
            <DialogFooter className="sm:col-span-2">
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" />}{" "}
                {doctor ? "Save changes" : "Add doctor"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function DoctorsPage() {
  const defaults = useMemo(() => ({ search: "", departmentId: "", focus: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const departments = useDepartments();
  const q = useDoctors({
    search: params.search,
    departmentId: params.departmentId || undefined,
    page,
    limit: 15,
  });
  const toggle = useToggleDoctor();
  const [edit, setEdit] = useState<Doctor | null>(null);
  const [open, setOpen] = useState(false);
  const columns: Column<Doctor>[] = [
    {
      key: "n",
      header: "Doctor",
      cell: (d) => <PersonCell name={`Dr. ${fullName(d)}`} sub={d.specialisation} />,
    },
    {
      key: "dep",
      header: "Departments",
      cell: (d) => <span className="text-muted-foreground">{d.departmentNames.join(", ")}</span>,
      hideBelow: "md",
    },
    {
      key: "q",
      header: "Qualification",
      cell: (d) => <span className="text-muted-foreground text-xs">{d.qualification}</span>,
      hideBelow: "lg",
    },
    {
      key: "r",
      header: "Reg. no.",
      cell: (d) => (
        <span className="font-mono text-xs whitespace-nowrap">{d.registrationNumber}</span>
      ),
      hideBelow: "lg",
    },
    {
      key: "f",
      header: "Fee",
      cell: (d) => <span className="tabular-nums">{formatCurrency(d.consultationFee)}</span>,
      hideBelow: "sm",
    },
    {
      key: "a",
      header: "Active",
      cell: (d) => (
        <Switch
          checked={d.isActive}
          aria-label="Active"
          onClick={(e) => e.stopPropagation()}
          onCheckedChange={(v) => toggle.mutate({ id: d.id, isActive: v })}
        />
      ),
    },
  ];
  return (
    <div>
      <PageHeader
        title="Doctors"
        actions={
          <Button
            onClick={() => {
              setEdit(null);
              setOpen(true);
            }}
          >
            <Stethoscope /> Add doctor
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          value={params.departmentId || "all"}
          onChange={(v) => set({ departmentId: v === "all" ? undefined : v })}
          options={[
            { value: "all", label: "All" },
            ...(departments.data ?? []).slice(0, 6).map((d) => ({ value: d.id, label: d.code })),
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Name or specialisation"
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
          rowKey={(d) => d.id}
          rowClassName={(d) =>
            d.id === params.focus ? "bg-accent" : !d.isActive ? "opacity-60" : undefined
          }
          onRowClick={(d) => {
            setEdit(d);
            setOpen(true);
          }}
          empty={{ title: "No doctors", icon: Stethoscope }}
        />
      </Card>
      <DoctorDialog doctor={edit} open={open} onOpenChange={setOpen} />
    </div>
  );
}

/* ───────────── Staff ───────────── */

export function StaffPage() {
  const defaults = useMemo(() => ({ role: "all", search: "" }), []);
  const { params, page, set } = useListParams(defaults);
  const q = useStaff({
    role: params.role === "all" ? undefined : params.role,
    search: params.search,
    page,
    limit: 15,
  });
  const updateStaff = useUpdateStaff();
  const addStaff = useAddStaff();
  const [open, setOpen] = useState(false);
  const form = useForm<StaffInput>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      // No role pre-selected: the admin must choose one.
      role: undefined as unknown as StaffInput["role"],
      designation: "",
    },
  });
  const columns: Column<AuthUser>[] = [
    { key: "n", header: "Name", cell: (u) => <PersonCell name={fullName(u)} sub={u.email} /> },
    {
      key: "r",
      header: "Role",
      cell: (u) => <Badge variant="secondary">{ROLE_LABELS[u.role]}</Badge>,
    },
    {
      key: "d",
      header: "Designation",
      cell: (u) => <span className="text-muted-foreground">{u.designation ?? "—"}</span>,
      hideBelow: "md",
    },
    {
      key: "l",
      header: "Last sign-in",
      cell: (u) => (
        <span className="text-muted-foreground">
          {u.lastLoginAt ? formatRelative(u.lastLoginAt) : "Never"}
        </span>
      ),
      hideBelow: "lg",
    },
    {
      key: "s",
      header: "Status",
      cell: (u) => (
        <Badge variant={u.status === "ACTIVE" ? "success" : "muted"}>
          {u.status.toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "a",
      header: "",
      className: "text-right",
      cell: (u) => (
        <Button
          size="sm"
          variant="ghost"
          disabled={updateStaff.isPending}
          onClick={() =>
            updateStaff.mutate({
              id: u.id,
              status: u.status === "DISABLED" ? "ACTIVE" : "DISABLED",
            })
          }
        >
          {u.status === "DISABLED" ? "Enable" : "Disable"}
        </Button>
      ),
    },
  ];
  return (
    <div>
      <PageHeader
        title="Staff"
        actions={
          <Button onClick={() => setOpen(true)}>
            <UserPlus /> Add staff
          </Button>
        }
      />
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          value={params.role}
          onChange={(role) => set({ role })}
          options={[
            { value: "all", label: "All" },
            ...(
              [
                "DOCTOR",
                "NURSE",
                "RECEPTIONIST",
                "LAB_TECHNICIAN",
                "PHARMACIST",
                "ACCOUNTANT",
              ] as const
            ).map((r) => ({ value: r, label: ROLE_LABELS[r] })),
          ]}
        />
        <SearchInput
          value={params.search}
          onChange={(search) => set({ search })}
          placeholder="Name or email"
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
          rowKey={(u) => u.id}
          empty={{ title: "No staff", icon: Users }}
        />
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Add staff member</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              noValidate
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={form.handleSubmit((v) =>
                addStaff.mutate(v, {
                  onSuccess: () => {
                    form.reset();
                    setOpen(false);
                  },
                }),
              )}
            >
              <TextField control={form.control} name="firstName" label="First name" required />
              <TextField control={form.control} name="lastName" label="Last name" required />
              <TextField
                control={form.control}
                name="email"
                label="Work email"
                type="email"
                required
                className="sm:col-span-2"
              />
              <TextField control={form.control} name="phone" label="Phone" required />
              <SelectField
                control={form.control}
                name="role"
                label="Role"
                required
                placeholder="Select role"
                options={(
                  [
                    "NURSE",
                    "RECEPTIONIST",
                    "LAB_TECHNICIAN",
                    "PHARMACIST",
                    "ACCOUNTANT",
                    "HOSPITAL_ADMIN",
                  ] as const
                ).map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
              />
              <TextField
                control={form.control}
                name="designation"
                label="Designation"
                required
                className="sm:col-span-2"
              />
              <DialogFooter className="sm:col-span-2">
                <Button type="submit" disabled={addStaff.isPending}>
                  {addStaff.isPending && <Loader2 className="animate-spin" />} Add staff
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ───────────── Wards & beds ───────────── */

export function BedsPage() {
  const [open, setOpen] = useState(false);
  const departments = useDepartments();
  const create = useCreateWard();
  const [ward, setWard] = useState({
    name: "",
    departmentId: "",
    type: "GENERAL" as Ward["type"],
    bedCount: 10,
    dailyRate: 2000,
    prefix: "",
  });
  return (
    <div>
      <PageHeader
        title="Wards & beds"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> New ward
          </Button>
        }
      />
      <BedBoard />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New ward</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="wname">Ward name</Label>
              <Input
                id="wname"
                value={ward.name}
                onChange={(e) => setWard({ ...ward, name: e.target.value })}
                placeholder="Ward 5B — Surgery"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Department</Label>
              <Select
                value={ward.departmentId}
                onValueChange={(departmentId) => setWard({ ...ward, departmentId })}
              >
                <SelectTrigger aria-label="Department">
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {departments.data?.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Select
                value={ward.type}
                onValueChange={(type) => setWard({ ...ward, type: type as Ward["type"] })}
              >
                <SelectTrigger aria-label="Ward type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["GENERAL", "ICU", "PRIVATE", "SEMI_PRIVATE", "PAEDIATRIC", "MATERNITY"].map(
                    (t) => (
                      <SelectItem key={t} value={t}>
                        {t.replace("_", " ").toLowerCase()}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="wbeds">Number of beds</Label>
              <Input
                id="wbeds"
                type="number"
                min={1}
                max={60}
                value={ward.bedCount}
                onChange={(e) => setWard({ ...ward, bedCount: Number(e.target.value) })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="wprefix">Bed prefix</Label>
              <Input
                id="wprefix"
                maxLength={4}
                value={ward.prefix}
                onChange={(e) => setWard({ ...ward, prefix: e.target.value.toUpperCase() })}
                placeholder="W5"
              />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="wrate">Daily room rate (₹)</Label>
              <Input
                id="wrate"
                type="number"
                min={0}
                value={ward.dailyRate}
                onChange={(e) => setWard({ ...ward, dailyRate: Number(e.target.value) })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              disabled={
                !ward.name ||
                !ward.departmentId ||
                !ward.prefix ||
                ward.bedCount < 1 ||
                create.isPending
              }
              onClick={() =>
                create.mutate(ward, {
                  onSuccess: () => {
                    setOpen(false);
                    setWard({
                      name: "",
                      departmentId: "",
                      type: "GENERAL",
                      bedCount: 10,
                      dailyRate: 2000,
                      prefix: "",
                    });
                  },
                })
              }
            >
              {create.isPending && <Loader2 className="animate-spin" />} Create ward
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ───────────── Billing configuration ───────────── */

export function BillingConfigPage() {
  const { data, isLoading, error, refetch } = useBillingConfig();
  const save = useSaveBillingConfig();
  const form = useForm<BillingConfigInput>({ resolver: zodResolver(billingConfigSchema) });
  useEffect(() => {
    if (data)
      form.reset({
        currency: data.currency,
        taxRate: data.taxRate,
        invoicePrefix: data.invoicePrefix,
        paymentTermsDays: data.paymentTermsDays,
        enabledMethods: data.enabledMethods,
      });
  }, [data, form]);
  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Billing configuration" />
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="space-y-4">
          <SectionCard title="Invoices">
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField
                control={form.control}
                name="invoicePrefix"
                label="Invoice prefix"
                required
                description="INV-{prefix}-5001"
              />
              <NumberField
                control={form.control}
                name="taxRate"
                label="GST rate"
                unit="%"
                required
              />
              <NumberField
                control={form.control}
                name="paymentTermsDays"
                label="Payment terms"
                unit="days"
                step="1"
                required
              />
              <TextField
                control={form.control}
                name="currency"
                label="Currency"
                required
                disabled
              />
            </div>
          </SectionCard>
          <SectionCard title="Payment methods" description="Payment methods patients can use.">
            <FormField
              control={form.control}
              name="enabledMethods"
              render={({ field }) => (
                <FormItem>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <label
                        key={m}
                        className="flex items-center justify-between rounded-md border p-3 text-sm"
                      >
                        {PAYMENT_METHOD_LABELS[m]}
                        <Switch
                          checked={(field.value ?? []).includes(m)}
                          onCheckedChange={(v) =>
                            field.onChange(
                              v
                                ? [...(field.value ?? []), m]
                                : (field.value ?? []).filter((x) => x !== m),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SectionCard>
          <div className="flex justify-end">
            <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
              {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save configuration
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
