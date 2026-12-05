export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? API_BASE_URL;
export const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK_API !== "false";

/** Endpoint paths — PRD §7.1 and §08. */
export const ENDPOINTS = {
  auth: {
    register: "/auth/register",
    login: "/auth/login",
    refresh: "/auth/refresh",
    forgotPassword: "/auth/forgot-password",
    resetPassword: "/auth/reset-password",
    verifyEmail: "/auth/verify-email",
    verifyPhone: "/auth/verify-phone",
    resendOtp: "/auth/resend-otp",
    logout: "/auth/logout",
    me: "/auth/me",
  },
  users: "/users",
  hospitals: "/hospitals",
  departments: (hospitalId: string) => `/hospitals/${hospitalId}/departments`,
  doctors: "/doctors",
  patients: "/patients",
  appointments: "/appointments",
  medicalRecords: "/medical-records",
  icd10: "/icd10",
  vitals: "/vitals",
  medicationAdministrations: "/medication-administrations",
  wards: "/wards",
  prescriptions: "/prescriptions",
  labTests: "/lab-tests",
  labOrders: "/lab-orders",
  medicines: "/medicines",
  invoices: "/invoices",
  payments: "/payments",
  claims: "/insurance-claims",
  billingConfig: "/billing-config",
  analytics: "/analytics",
  notifications: "/notifications",
  auditLogs: "/audit-logs",
  search: "/search",
  uploads: "/uploads",
} as const;

export const QUERY_STALE_TIME = 30_000;
/** PRD §03 — availability changes often; cache with a short TTL. */
export const AVAILABILITY_STALE_TIME = 60_000;
