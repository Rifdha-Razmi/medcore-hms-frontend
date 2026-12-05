import type { BadgeVariant } from "@/components/ui/badge";
import {
  AppointmentStatus,
  type BedStatus,
  type ClaimStatus,
  type HospitalStatus,
  type InvoiceStatus,
  type LabOrderStatus,
  type PaymentStatus,
  type PrescriptionStatus,
} from "@/types";

type StatusMap<T extends string> = Record<T, { label: string; variant: BadgeVariant; dot: string }>;

export const APPOINTMENT_STATUS: StatusMap<AppointmentStatus> = {
  [AppointmentStatus.PENDING]: { label: "Pending", variant: "warning", dot: "bg-warning" },
  [AppointmentStatus.CONFIRMED]: { label: "Confirmed", variant: "info", dot: "bg-info" },
  [AppointmentStatus.IN_PROGRESS]: { label: "In progress", variant: "violet", dot: "bg-chart-4" },
  [AppointmentStatus.COMPLETED]: { label: "Completed", variant: "success", dot: "bg-success" },
  [AppointmentStatus.CANCELLED]: {
    label: "Cancelled",
    variant: "muted",
    dot: "bg-muted-foreground",
  },
  [AppointmentStatus.NO_SHOW]: { label: "No show", variant: "critical", dot: "bg-critical" },
};

/** Allowed transitions — PRD §7.2 lifecycle. */
export const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.PENDING]: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
  [AppointmentStatus.CONFIRMED]: [
    AppointmentStatus.IN_PROGRESS,
    AppointmentStatus.CANCELLED,
    AppointmentStatus.NO_SHOW,
  ],
  [AppointmentStatus.IN_PROGRESS]: [AppointmentStatus.COMPLETED],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.CANCELLED]: [],
  [AppointmentStatus.NO_SHOW]: [],
};

export const LAB_STATUS: StatusMap<LabOrderStatus> = {
  ORDERED: { label: "Ordered", variant: "warning", dot: "bg-warning" },
  SAMPLE_COLLECTED: { label: "Sample collected", variant: "info", dot: "bg-info" },
  PROCESSING: { label: "Processing", variant: "violet", dot: "bg-chart-4" },
  RESULT_UPLOADED: { label: "Awaiting approval", variant: "warning", dot: "bg-warning" },
  APPROVED: { label: "Approved", variant: "success", dot: "bg-success" },
  REJECTED: { label: "Rejected", variant: "critical", dot: "bg-critical" },
};

export const INVOICE_STATUS: StatusMap<InvoiceStatus> = {
  DRAFT: { label: "Draft", variant: "muted", dot: "bg-muted-foreground" },
  FINALISED: { label: "Unpaid", variant: "warning", dot: "bg-warning" },
  PARTIALLY_PAID: { label: "Partially paid", variant: "info", dot: "bg-info" },
  PAID: { label: "Paid", variant: "success", dot: "bg-success" },
  CANCELLED: { label: "Cancelled", variant: "critical", dot: "bg-critical" },
};

export const PAYMENT_STATUS: StatusMap<PaymentStatus> = {
  PENDING: { label: "Pending", variant: "warning", dot: "bg-warning" },
  SUCCEEDED: { label: "Succeeded", variant: "success", dot: "bg-success" },
  FAILED: { label: "Failed", variant: "critical", dot: "bg-critical" },
  REFUNDED: { label: "Refunded", variant: "muted", dot: "bg-muted-foreground" },
};

export const PRESCRIPTION_STATUS: StatusMap<PrescriptionStatus> = {
  ISSUED: { label: "Issued", variant: "warning", dot: "bg-warning" },
  VERIFIED: { label: "Verified", variant: "info", dot: "bg-info" },
  PARTIALLY_DISPENSED: { label: "Partially dispensed", variant: "violet", dot: "bg-chart-4" },
  DISPENSED: { label: "Dispensed", variant: "success", dot: "bg-success" },
  CANCELLED: { label: "Cancelled", variant: "muted", dot: "bg-muted-foreground" },
};

export const CLAIM_STATUS: StatusMap<ClaimStatus> = {
  SUBMITTED: { label: "Submitted", variant: "info", dot: "bg-info" },
  UNDER_REVIEW: { label: "Under review", variant: "warning", dot: "bg-warning" },
  APPROVED: { label: "Approved", variant: "success", dot: "bg-success" },
  REJECTED: { label: "Rejected", variant: "critical", dot: "bg-critical" },
  SETTLED: { label: "Settled", variant: "muted", dot: "bg-muted-foreground" },
};

export const HOSPITAL_STATUS: StatusMap<HospitalStatus> = {
  PENDING_VERIFICATION: { label: "Pending verification", variant: "warning", dot: "bg-warning" },
  ACTIVE: { label: "Active", variant: "success", dot: "bg-success" },
};

export const BED_STATUS: StatusMap<BedStatus> = {
  AVAILABLE: { label: "Available", variant: "success", dot: "bg-success" },
  OCCUPIED: { label: "Occupied", variant: "info", dot: "bg-info" },
  CLEANING: { label: "Cleaning", variant: "warning", dot: "bg-warning" },
  MAINTENANCE: { label: "Maintenance", variant: "muted", dot: "bg-muted-foreground" },
};

export const FREQUENCY_LABELS = {
  OD: "Once daily",
  BD: "Twice daily",
  TDS: "Three times daily",
  QID: "Four times daily",
  SOS: "As needed",
} as const;

export const FREQUENCY_PER_DAY = { OD: 1, BD: 2, TDS: 3, QID: 4, SOS: 1 } as const;

export const PAYMENT_METHOD_LABELS = {
  STRIPE_CARD: "Card (Stripe)",
  RAZORPAY_UPI: "UPI (Razorpay)",
  RAZORPAY_NETBANKING: "Netbanking (Razorpay)",
  CASH: "Cash at counter",
} as const;

export const INVOICE_CATEGORY_LABELS = {
  CONSULTATION: "Consultation",
  LAB: "Laboratory",
  PHARMACY: "Pharmacy",
  ROOM: "Room charges",
  PROCEDURE: "Procedure",
  OTHER: "Other",
} as const;
