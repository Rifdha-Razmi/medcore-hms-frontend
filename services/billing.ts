"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ENDPOINTS, USE_MOCK_API } from "@/constants/api";
import { api } from "@/lib/api-client";
import type {
  CheckoutSession,
  InsuranceClaim,
  Invoice,
  ListParams,
  Payment,
  PaymentMethod,
} from "@/types";
import type { ClaimInput, InvoiceItemInput } from "@/lib/validators/admin";
import { qk } from "./keys";
import { useApiMutation } from "./use-api-mutation";

export const useInvoices = (params: ListParams, enabled = true) =>
  useQuery({
    queryKey: [...qk.invoices, params],
    queryFn: ({ signal }) => api.list<Invoice>(ENDPOINTS.invoices, params, signal),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useInvoice = (id?: string, opts: { refetchInterval?: number | false } = {}) =>
  useQuery({
    queryKey: [...qk.invoices, "detail", id],
    queryFn: () => api.get<Invoice>(`${ENDPOINTS.invoices}/${id}`),
    enabled: !!id,
    ...opts,
  });

export const useCreateInvoice = () =>
  useApiMutation({
    mutationFn: (v: { patientId: string; appointmentId?: string }) =>
      api.mutate<Invoice>("POST", ENDPOINTS.invoices, v),
    invalidate: [qk.invoices, qk.appointments],
  });

export const useAddInvoiceItem = () =>
  useApiMutation({
    mutationFn: (v: InvoiceItemInput & { invoiceId: string }) =>
      api.mutate<Invoice>("POST", `${ENDPOINTS.invoices}/${v.invoiceId}/items`, v),
    invalidate: [qk.invoices],
    successMessage: false,
  });

export const useRemoveInvoiceItem = () =>
  useApiMutation({
    mutationFn: (v: { invoiceId: string; itemId: string }) =>
      api.mutate<Invoice>("DELETE", `${ENDPOINTS.invoices}/${v.invoiceId}/items/${v.itemId}`),
    invalidate: [qk.invoices],
    successMessage: false,
  });

export const useFinaliseInvoice = () =>
  useApiMutation({
    mutationFn: (id: string) =>
      api.mutate<Invoice>("PATCH", `${ENDPOINTS.invoices}/${id}/finalise`),
    invalidate: [qk.invoices, qk.analytics],
  });

export const useCashPayment = () =>
  useApiMutation({
    mutationFn: (v: { invoiceId: string; amount: number }) =>
      api.mutate<Invoice>("POST", `${ENDPOINTS.invoices}/${v.invoiceId}/payments/cash`, {
        amount: v.amount,
      }),
    invalidate: [qk.invoices, qk.payments, qk.analytics],
  });

/**
 * Starts a gateway checkout. With the real backend this returns a hosted Stripe Checkout /
 * Razorpay URL and we redirect. The invoice is only marked PAID once the backend's
 * signature-verified webhook confirms the payment — the client then polls for it.
 */
export const useStartCheckout = () =>
  useApiMutation({
    mutationFn: (v: { invoiceId: string; method: Exclude<PaymentMethod, "CASH"> }) =>
      api.mutate<CheckoutSession>("POST", `${ENDPOINTS.payments}/checkout`, v),
    successMessage: false,
  });

/** MOCK ONLY: simulates the payment gateway completing and calling the webhook. */
export async function completeMockGateway(paymentId: string, outcome: "success" | "fail") {
  if (!USE_MOCK_API) return;
  await api.post(`${ENDPOINTS.payments}/mock-gateway/${paymentId}`, { outcome });
}

export const usePayments = (params: ListParams) =>
  useQuery({
    queryKey: [...qk.payments, params],
    queryFn: ({ signal }) => api.list<Payment>(ENDPOINTS.payments, params, signal),
    placeholderData: keepPreviousData,
  });

export const useReconcilePayment = () =>
  useApiMutation({
    mutationFn: (v: { id: string; reconciled: boolean }) =>
      api.mutate<Payment>("PATCH", `${ENDPOINTS.payments}/${v.id}/reconcile`, v),
    invalidate: [qk.payments],
  });

export const useClaims = (params: ListParams) =>
  useQuery({
    queryKey: [...qk.claims, params],
    queryFn: ({ signal }) => api.list<InsuranceClaim>(ENDPOINTS.claims, params, signal),
    placeholderData: keepPreviousData,
  });

export const useCreateClaim = () =>
  useApiMutation({
    mutationFn: (v: ClaimInput) => api.mutate<InsuranceClaim>("POST", ENDPOINTS.claims, v),
    invalidate: [qk.claims, qk.invoices],
  });

export const useUpdateClaim = () =>
  useApiMutation({
    mutationFn: (v: {
      id: string;
      status: InsuranceClaim["status"];
      approvedAmount?: number;
      remarks?: string;
    }) => api.mutate<InsuranceClaim>("PATCH", `${ENDPOINTS.claims}/${v.id}/status`, v),
    invalidate: [qk.claims, qk.invoices, qk.payments],
  });
