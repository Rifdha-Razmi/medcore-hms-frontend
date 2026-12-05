"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ENDPOINTS } from "@/constants/api";
import { api } from "@/lib/api-client";
import type {
  Appointment,
  AppointmentStatus,
  Icd10Code,
  LabOrder,
  ListParams,
  MedicalRecord,
  MedicationAdministration,
  Patient,
  Prescription,
  VitalsEntry,
  Vitals,
} from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./use-api-mutation";

/* ── Patients ── */
export const usePatients = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: [...qk.patients, params],
    queryFn: ({ signal }) => api.list<Patient>(ENDPOINTS.patients, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const usePatient = (id?: string) =>
  useQuery({
    queryKey: [...qk.patients, "detail", id],
    queryFn: () => api.get<Patient>(`${ENDPOINTS.patients}/${id}`),
    enabled: !!id,
  });

export const useRegisterPatient = () =>
  useApiMutation({
    mutationFn: (v: Omit<Patient, "id" | "mrn" | "hospitalId" | "createdAt">) =>
      api.mutate<Patient>("POST", ENDPOINTS.patients, v),
    invalidate: [qk.patients],
  });

/* ── Appointments ── */
export const useAppointments = (
  params: ListParams,
  opts: { enabled?: boolean; refetchInterval?: number } = {},
) =>
  useQuery({
    queryKey: [...qk.appointments, params],
    queryFn: ({ signal }) => api.list<Appointment>(ENDPOINTS.appointments, params, signal),
    placeholderData: keepPreviousData,
    ...opts,
  });

export const useBookAppointment = () =>
  useApiMutation({
    mutationFn: (v: {
      patientId?: string;
      doctorId: string;
      departmentId: string;
      startTime?: string;
      type: string;
      reason: string;
    }) => api.mutate<Appointment>("POST", ENDPOINTS.appointments, v),
    invalidate: [qk.appointments, qk.slots, qk.notifications],
  });

export const useUpdateAppointmentStatus = () =>
  useApiMutation({
    mutationFn: (v: { id: string; status: AppointmentStatus; version?: number; notes?: string }) =>
      api.mutate<Appointment>("PATCH", `${ENDPOINTS.appointments}/${v.id}/status`, v),
    invalidate: [qk.appointments, qk.encounter, qk.slots, qk.invoices],
  });

/* ── Encounter / EMR ── */
export interface EncounterBundle {
  appointment: Appointment;
  patient: Patient;
  record: MedicalRecord | null;
  prescription: Prescription | null;
  labOrders: LabOrder[];
  history: MedicalRecord[];
  latestVitals: VitalsEntry | null;
}

export const useEncounter = (appointmentId?: string) =>
  useQuery({
    queryKey: [...qk.encounter, appointmentId],
    queryFn: () => api.get<EncounterBundle>(`${ENDPOINTS.appointments}/${appointmentId}/encounter`),
    enabled: !!appointmentId,
  });

export const useMedicalRecords = (patientId?: string) =>
  useQuery({
    queryKey: [...qk.records, patientId],
    queryFn: () => api.get<MedicalRecord[]>(`${ENDPOINTS.medicalRecords}/${patientId}`),
    enabled: !!patientId,
  });

export const useCreateMedicalRecord = () =>
  useApiMutation({
    mutationFn: (v: Record<string, unknown>) =>
      api.mutate<MedicalRecord>("POST", ENDPOINTS.medicalRecords, v),
    invalidate: [qk.encounter, qk.records, qk.patients],
  });

export const useAddAddendum = () =>
  useApiMutation({
    mutationFn: (v: { patientId: string; recordId: string; note: string }) =>
      api.mutate<MedicalRecord>(
        "POST",
        `${ENDPOINTS.medicalRecords}/${v.patientId}/${v.recordId}/addenda`,
        { note: v.note },
      ),
    invalidate: [qk.encounter, qk.records],
  });

export const useAddAttachment = () =>
  useApiMutation({
    mutationFn: (v: {
      patientId: string;
      recordId: string;
      name: string;
      size: number;
      mimeType: string;
      url: string;
    }) =>
      api.mutate<MedicalRecord>(
        "POST",
        `${ENDPOINTS.medicalRecords}/${v.patientId}/${v.recordId}/attachments`,
        v,
      ),
    invalidate: [qk.encounter, qk.records],
    sanitize: false,
  });

export const useIcd10Search = (search: string) =>
  useQuery({
    queryKey: [...qk.icd10, search],
    queryFn: () => api.get<Icd10Code[]>(ENDPOINTS.icd10, { search }),
    staleTime: 10 * 60_000,
  });

/* ── Nursing ── */
export const useVitalsLog = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: [...qk.vitals, params],
    queryFn: ({ signal }) => api.list<VitalsEntry>(ENDPOINTS.vitals, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useRecordVitals = () =>
  useApiMutation({
    mutationFn: (v: { patientId: string; vitals: Vitals; notes?: string }) =>
      api.mutate<VitalsEntry>("POST", ENDPOINTS.vitals, v),
    invalidate: [qk.vitals, qk.encounter],
  });

export const useMedicationLog = (params: ListParams) =>
  useQuery({
    queryKey: [...qk.medAdmin, params],
    queryFn: ({ signal }) =>
      api.list<MedicationAdministration>(ENDPOINTS.medicationAdministrations, params, signal),
    placeholderData: keepPreviousData,
  });

export const useRecordMedication = () =>
  useApiMutation({
    mutationFn: (v: Omit<MedicationAdministration, "id" | "patientName" | "nurseName">) =>
      api.mutate<MedicationAdministration>("POST", ENDPOINTS.medicationAdministrations, v),
    invalidate: [qk.medAdmin],
  });
