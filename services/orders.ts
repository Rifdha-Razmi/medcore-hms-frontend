"use client";

import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ENDPOINTS, USE_MOCK_API } from "@/constants/api";
import { api } from "@/lib/api-client";
import { downloadBlob } from "@/lib/download";
import type { LabOrder, LabTest, ListParams, Medicine, Prescription } from "@/types";
import type { MedicineBatchInput, MedicineInput } from "@/lib/validators/admin";
import { qk } from "./keys";
import { useApiMutation } from "./use-api-mutation";

/* ── Prescriptions ── */
export const usePrescriptions = (
  params: ListParams,
  opts: { enabled?: boolean; refetchInterval?: number } = {},
) =>
  useQuery({
    queryKey: [...qk.prescriptions, params],
    queryFn: ({ signal }) => api.list<Prescription>(ENDPOINTS.prescriptions, params, signal),
    placeholderData: keepPreviousData,
    ...opts,
  });

export const usePrescription = (id?: string) =>
  useQuery({
    queryKey: [...qk.prescriptions, "detail", id],
    queryFn: () => api.get<Prescription>(`${ENDPOINTS.prescriptions}/${id}`),
    enabled: !!id,
  });

export const useCreatePrescription = () =>
  useApiMutation({
    mutationFn: (v: { medicalRecordId: string; items: unknown[]; notes?: string }) =>
      api.mutate<Prescription>("POST", ENDPOINTS.prescriptions, v),
    invalidate: [qk.encounter, qk.prescriptions, qk.records],
  });

export const useVerifyPrescription = () =>
  useApiMutation({
    mutationFn: (id: string) =>
      api.mutate<Prescription>("PATCH", `${ENDPOINTS.prescriptions}/${id}/verify`),
    invalidate: [qk.prescriptions],
  });

export interface DispensePreviewLine {
  itemId: string;
  medicineName: string;
  required: number;
  error?: string;
  code?: string;
  allocations: {
    batchId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: string;
    mrp: number;
  }[];
}

export const useDispensePreview = (id?: string, enabled = true) =>
  useQuery({
    queryKey: [...qk.prescriptions, "preview", id],
    queryFn: () =>
      api.post<DispensePreviewLine[]>(`${ENDPOINTS.prescriptions}/${id}/dispense/preview`),
    enabled: !!id && enabled,
    staleTime: 0,
  });

export const useDispense = () =>
  useApiMutation({
    mutationFn: (v: { id: string; itemIds?: string[] }) =>
      api.mutate<Prescription>("POST", `${ENDPOINTS.prescriptions}/${v.id}/dispense`, {
        itemIds: v.itemIds,
      }),
    invalidate: [qk.prescriptions, qk.medicines, qk.invoices],
  });

/**
 * Prescription / lab report PDF (PRD §7.4, §7.5). The real backend renders a signed PDF
 * with Puppeteer at GET /…/:id/pdf. In mock mode we show the print-ready HTML template in
 * the same tab (client navigation keeps the in-memory session), where the browser can
 * save it as PDF.
 */
export function usePdfDownload() {
  const router = useRouter();
  return {
    prescription: async (rx: Pick<Prescription, "id" | "number">) => {
      if (USE_MOCK_API) return router.push(`/print/prescriptions/${rx.id}`);
      const blob = await api.blob(`${ENDPOINTS.prescriptions}/${rx.id}/pdf`);
      downloadBlob(blob, `${rx.number}.pdf`);
    },
    labReport: async (order: Pick<LabOrder, "id" | "number">) => {
      if (USE_MOCK_API) return router.push(`/print/lab-reports/${order.id}`);
      const blob = await api.blob(`${ENDPOINTS.labOrders}/${order.id}/pdf`);
      downloadBlob(blob, `${order.number}.pdf`);
    },
  };
}

/* ── Laboratory ── */
export const useLabTests = (search = "") =>
  useQuery({
    queryKey: [...qk.labTests, search],
    queryFn: () => api.get<LabTest[]>(ENDPOINTS.labTests, { search }),
    staleTime: 10 * 60_000,
  });

export const useLabOrders = (
  params: ListParams,
  opts: { refetchInterval?: number; enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: [...qk.labOrders, params],
    queryFn: ({ signal }) => api.list<LabOrder>(ENDPOINTS.labOrders, params, signal),
    placeholderData: keepPreviousData,
    ...opts,
  });

export const useLabOrder = (id?: string) =>
  useQuery({
    queryKey: [...qk.labOrders, "detail", id],
    queryFn: () => api.get<LabOrder>(`${ENDPOINTS.labOrders}/${id}`),
    enabled: !!id,
  });

export const useCreateLabOrder = () =>
  useApiMutation({
    mutationFn: (v: {
      medicalRecordId: string;
      testIds: string[];
      priority: string;
      clinicalNotes?: string;
    }) => api.mutate<LabOrder>("POST", ENDPOINTS.labOrders, v),
    invalidate: [qk.encounter, qk.labOrders, qk.invoices],
  });

export const useLabTransition = () =>
  useApiMutation({
    mutationFn: (v: { id: string; action: "collect" | "processing" }) =>
      api.mutate<LabOrder>("PATCH", `${ENDPOINTS.labOrders}/${v.id}/${v.action}`),
    invalidate: [qk.labOrders],
  });

export const useUploadLabResult = () =>
  useApiMutation({
    mutationFn: (v: {
      id: string;
      results: { testId: string; values: Record<string, string> }[];
      remarks?: string;
      reportFile?: { name: string; size: number; mimeType: string; url: string };
    }) => api.mutate<LabOrder>("PATCH", `${ENDPOINTS.labOrders}/${v.id}/result`, v),
    invalidate: [qk.labOrders],
  });

export const useReviewLabResult = () =>
  useApiMutation({
    mutationFn: (v: { id: string; decision: "APPROVE" | "REJECT"; remarks?: string }) =>
      api.mutate<LabOrder>("PATCH", `${ENDPOINTS.labOrders}/${v.id}/review`, v),
    invalidate: [qk.labOrders],
  });

/* ── Pharmacy ── */
export const useMedicines = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: [...qk.medicines, params],
    queryFn: ({ signal }) => api.list<Medicine>(ENDPOINTS.medicines, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useMedicine = (id?: string | null) =>
  useQuery({
    queryKey: [...qk.medicines, "detail", id],
    queryFn: () => api.get<Medicine>(`${ENDPOINTS.medicines}/${id}`),
    enabled: !!id,
  });

export const useCreateMedicine = () =>
  useApiMutation({
    mutationFn: (v: MedicineInput) => api.mutate<Medicine>("POST", ENDPOINTS.medicines, v),
    invalidate: [qk.medicines],
  });

export const useReceiveBatch = () =>
  useApiMutation({
    mutationFn: (v: MedicineBatchInput & { medicineId: string }) =>
      api.mutate<Medicine>("POST", `${ENDPOINTS.medicines}/${v.medicineId}/batches`, v),
    invalidate: [qk.medicines],
  });

export const useQuarantineBatch = () =>
  useApiMutation({
    mutationFn: (v: { medicineId: string; batchId: string; quarantined: boolean }) =>
      api.mutate<Medicine>(
        "PATCH",
        `${ENDPOINTS.medicines}/${v.medicineId}/batches/${v.batchId}/quarantine`,
        v,
      ),
    invalidate: [qk.medicines],
  });

export const useUpdateReorderLevel = () =>
  useApiMutation({
    mutationFn: (v: { medicineId: string; reorderLevel: number }) =>
      api.mutate<Medicine>("PATCH", `${ENDPOINTS.medicines}/${v.medicineId}`, v),
    invalidate: [qk.medicines],
  });
