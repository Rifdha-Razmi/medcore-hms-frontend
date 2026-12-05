"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ENDPOINTS } from "@/constants/api";
import { api } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import type {
  AuditLog,
  AuthUser,
  BillingConfig,
  Department,
  Doctor,
  Hospital,
  ListParams,
  PlatformStats,
  Ward,
  HospitalDashboardStats,
  RevenueReport,
  AvailabilitySchedule,
  Slot,
} from "@/types";
import type {
  BillingConfigInput,
  DepartmentInput,
  DoctorInput,
  HospitalInput,
  StaffInput,
} from "@/lib/validators/admin";
import { qk } from "./keys";
import { useApiMutation } from "./use-api-mutation";
import { AVAILABILITY_STALE_TIME } from "@/constants/api";

/* ── Hospitals (Super Admin) ── */
export const useHospitals = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: [...qk.hospitals, params],
    queryFn: ({ signal }) => api.list<Hospital>(ENDPOINTS.hospitals, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useHospitalDirectory = () =>
  useQuery({
    queryKey: qk.hospitalDirectory,
    queryFn: () =>
      api.get<{ id: string; name: string; city: string }[]>(`${ENDPOINTS.hospitals}/directory`),
    staleTime: 5 * 60_000,
  });

export const useCreateHospital = () =>
  useApiMutation({
    mutationFn: (v: HospitalInput) => api.mutate<Hospital>("POST", ENDPOINTS.hospitals, v),
    invalidate: [qk.hospitals, qk.analytics],
  });

export const useVerifyHospital = () =>
  useApiMutation({
    mutationFn: (id: string) =>
      api.mutate<Hospital>("PATCH", `${ENDPOINTS.hospitals}/${id}/verify`),
    invalidate: [qk.hospitals, qk.analytics],
  });

/* ── Departments ── */
export function useDepartments() {
  const hospitalId = useAuthStore((s) => s.user?.hospitalId);
  return useQuery({
    queryKey: [...qk.departments, hospitalId],
    queryFn: () => api.get<Department[]>(ENDPOINTS.departments(hospitalId!)),
    enabled: !!hospitalId,
    staleTime: 5 * 60_000,
  });
}

export function useSaveDepartment() {
  const hospitalId = useAuthStore((s) => s.user?.hospitalId);
  return useApiMutation({
    mutationFn: (v: DepartmentInput & { id?: string }) =>
      v.id
        ? api.mutate<Department>("PATCH", `${ENDPOINTS.departments(hospitalId!)}/${v.id}`, v)
        : api.mutate<Department>("POST", ENDPOINTS.departments(hospitalId!), v),
    invalidate: [qk.departments],
  });
}

/* ── Doctors & availability ── */
export const useDoctors = (params: ListParams = {}) =>
  useQuery({
    queryKey: [...qk.doctors, params],
    queryFn: ({ signal }) => api.list<Doctor>(ENDPOINTS.doctors, { limit: 100, ...params }, signal),
    placeholderData: keepPreviousData,
  });

export const useDoctor = (id?: string) =>
  useQuery({
    queryKey: [...qk.doctors, "detail", id],
    queryFn: () => api.get<Doctor>(`${ENDPOINTS.doctors}/${id}`),
    enabled: !!id,
  });

export const useSaveDoctor = () =>
  useApiMutation({
    mutationFn: (v: DoctorInput & { id?: string }) =>
      v.id
        ? api.mutate<Doctor>("PATCH", `${ENDPOINTS.doctors}/${v.id}`, v)
        : api.mutate<Doctor>("POST", ENDPOINTS.doctors, v),
    invalidate: [qk.doctors, qk.departments],
  });

export const useToggleDoctor = () =>
  useApiMutation({
    mutationFn: (v: { id: string; isActive: boolean }) =>
      api.mutate<Doctor>("PATCH", `${ENDPOINTS.doctors}/${v.id}`, { isActive: v.isActive }),
    invalidate: [qk.doctors],
  });

/** Doctor's digital signature (PNG/SVG) — overlaid on prescription PDFs (PRD §7.4). */
export const useUpdateSignature = () =>
  useApiMutation({
    mutationFn: (v: { doctorId: string; signatureUrl: string }) =>
      api.mutate<Doctor>("PATCH", `${ENDPOINTS.doctors}/${v.doctorId}`, {
        signatureUrl: v.signatureUrl,
      }),
    invalidate: [qk.doctors],
    sanitize: false,
    successMessage: (d) => (d.signatureUrl ? "Signature saved" : "Signature removed"),
  });

export const useAvailability = (doctorId?: string) =>
  useQuery({
    queryKey: [...qk.availability, doctorId],
    queryFn: () => api.get<AvailabilitySchedule>(`${ENDPOINTS.doctors}/${doctorId}/availability`),
    enabled: !!doctorId,
    staleTime: AVAILABILITY_STALE_TIME,
  });

export const useSaveAvailability = () =>
  useApiMutation({
    mutationFn: (v: AvailabilitySchedule) =>
      api.mutate<AvailabilitySchedule>("PUT", `${ENDPOINTS.doctors}/${v.doctorId}/availability`, v),
    invalidate: [qk.availability, qk.slots],
  });

export const useSlots = (doctorId?: string, date?: string) =>
  useQuery({
    queryKey: [...qk.slots, doctorId, date],
    queryFn: () => api.get<Slot[]>(`${ENDPOINTS.doctors}/${doctorId}/slots`, { date }),
    enabled: !!doctorId && !!date,
    staleTime: AVAILABILITY_STALE_TIME,
  });

/* ── Staff ── */
export const useStaff = (params: ListParams) =>
  useQuery({
    queryKey: [...qk.users, params],
    queryFn: ({ signal }) => api.list<AuthUser>(ENDPOINTS.users, params, signal),
    placeholderData: keepPreviousData,
  });

export const useAddStaff = () =>
  useApiMutation({
    mutationFn: (v: StaffInput) => api.mutate<AuthUser>("POST", ENDPOINTS.users, v),
    invalidate: [qk.users],
  });

export const useUpdateStaff = () =>
  useApiMutation({
    mutationFn: (v: { id: string; status?: AuthUser["status"] }) =>
      api.mutate<AuthUser>("PATCH", `${ENDPOINTS.users}/${v.id}`, v),
    invalidate: [qk.users],
  });

/* ── Wards / beds ── */
export const useWards = () =>
  useQuery({ queryKey: qk.wards, queryFn: () => api.get<Ward[]>(ENDPOINTS.wards) });

export const useUpdateBed = () =>
  useApiMutation({
    mutationFn: (v: { wardId: string; bedId: string; status: string; patientId?: string }) =>
      api.mutate<Ward>("PATCH", `${ENDPOINTS.wards}/${v.wardId}/beds/${v.bedId}`, v),
    invalidate: [qk.wards, qk.departments, qk.analytics, qk.invoices],
  });

export const useCreateWard = () =>
  useApiMutation({
    mutationFn: (v: {
      name: string;
      departmentId: string;
      type: Ward["type"];
      bedCount: number;
      dailyRate: number;
      prefix: string;
    }) => api.mutate<Ward>("POST", ENDPOINTS.wards, v),
    invalidate: [qk.wards, qk.departments],
  });

/* ── Billing config ── */
export const useBillingConfig = (enabled = true) =>
  useQuery({
    queryKey: qk.billingConfig,
    queryFn: () => api.get<BillingConfig>(ENDPOINTS.billingConfig),
    enabled,
  });

export const useSaveBillingConfig = () =>
  useApiMutation({
    mutationFn: (v: BillingConfigInput) =>
      api.mutate<BillingConfig>("PUT", ENDPOINTS.billingConfig, v),
    invalidate: [qk.billingConfig],
  });

/* ── Analytics ── */
export const useHospitalDashboard = () =>
  useQuery({
    queryKey: [...qk.analytics, "hospital"],
    queryFn: () => api.get<HospitalDashboardStats>(`${ENDPOINTS.analytics}/hospital-dashboard`),
    refetchInterval: 60_000,
  });

export const useRevenueReport = (from: string, to: string) =>
  useQuery({
    queryKey: [...qk.analytics, "revenue", from, to],
    queryFn: () => api.get<RevenueReport>(`${ENDPOINTS.analytics}/revenue`, { from, to }),
    placeholderData: keepPreviousData,
  });

export const usePlatformStats = () =>
  useQuery({
    queryKey: [...qk.analytics, "platform"],
    queryFn: () => api.get<PlatformStats>(`${ENDPOINTS.analytics}/platform`),
  });

/* ── Audit ── */
export const useAuditLogs = (params: ListParams) =>
  useQuery({
    queryKey: [...qk.audit, params],
    queryFn: ({ signal }) => api.list<AuditLog>(ENDPOINTS.auditLogs, params, signal),
    placeholderData: keepPreviousData,
  });
