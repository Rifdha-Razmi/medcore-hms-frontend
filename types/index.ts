/**
 * MedCore HMS — shared domain types.
 * These mirror the API contract in PRD §05 (entities) and §08 (envelopes).
 * When the backend publishes `packages/types`, these can be replaced by that import.
 */

/* ───────────────────────── API envelopes (PRD §08) ───────────────────────── */

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiPaginated<T> {
  success: true;
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: Record<string, string[]> };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiErrorBody;

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  [key: string]: string | number | boolean | undefined;
}

/* ───────────────────────── Roles (PRD §06) ───────────────────────── */

export enum Role {
  SUPER_ADMIN = "SUPER_ADMIN",
  HOSPITAL_ADMIN = "HOSPITAL_ADMIN",
  DOCTOR = "DOCTOR",
  NURSE = "NURSE",
  RECEPTIONIST = "RECEPTIONIST",
  LAB_TECHNICIAN = "LAB_TECHNICIAN",
  PHARMACIST = "PHARMACIST",
  ACCOUNTANT = "ACCOUNTANT",
  PATIENT = "PATIENT",
}

export type Permission =
  | "hospital:manage"
  | "hospital:configure"
  | "staff:manage"
  | "patient:register"
  | "patient:read"
  | "appointment:create"
  | "appointment:status"
  | "emr:write"
  | "emr:read"
  | "vitals:write"
  | "prescription:write"
  | "lab:order"
  | "lab:collect"
  | "lab:result"
  | "lab:approve"
  | "pharmacy:dispense"
  | "pharmacy:inventory"
  | "invoice:create"
  | "invoice:finalise"
  | "payment:reconcile"
  | "claim:manage"
  | "analytics:hospital"
  | "analytics:platform";

/* ───────────────────────── Shared ───────────────────────── */

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type Gender = "MALE" | "FEMALE" | "OTHER";
export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";

/* ───────────────────────── Hospital & Users ───────────────────────── */

export type HospitalStatus = "PENDING_VERIFICATION" | "ACTIVE";
export type HospitalType =
  "CLINIC" | "GENERAL" | "MULTI_SPECIALITY" | "DIAGNOSTIC_CENTRE" | "TELEHEALTH";
export type SubscriptionPlan = "STARTER" | "PROFESSIONAL" | "ENTERPRISE";

export interface Hospital {
  id: string;
  name: string;
  code: string;
  type: HospitalType;
  registrationNumber: string;
  bedCount: number;
  email: string;
  phone: string;
  address: Address;
  status: HospitalStatus;
  plan: SubscriptionPlan;
  monthlyFee: number;
  adminName: string;
  adminEmail: string;
  createdAt: string;
  verifiedAt?: string;
  stats?: { doctors: number; patients: number; monthlyRevenue: number };
}

export type UserStatus = "ACTIVE" | "DISABLED";

export interface User {
  id: string;
  hospitalId: string | null;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  role: Role;
  status: UserStatus;
  avatarUrl?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  designation?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuthUser extends User {
  permissions: Permission[];
  hospital?: { id: string; name: string; code: string } | null;
  doctorId?: string;
  patientId?: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  user: AuthUser;
}

/* ───────────────────────── Departments, Doctors, Beds ───────────────────────── */

export interface Department {
  id: string;
  hospitalId: string;
  name: string;
  code: string;
  floor: string;
  description?: string;
  headDoctorId?: string;
  headDoctorName?: string;
  totalBeds: number;
  occupiedBeds: number;
  doctorCount: number;
  isActive: boolean;
}

export interface Doctor {
  id: string;
  userId: string;
  hospitalId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentIds: string[];
  departmentNames: string[];
  specialisation: string;
  qualification: string;
  registrationNumber: string;
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  signatureUrl?: string;
  isActive: boolean;
  rating?: number;
}

export interface TimeBlock {
  start: string; // "09:00"
  end: string; // "13:00"
}

export interface DaySchedule {
  dayOfWeek: number; // 0 = Sunday
  enabled: boolean;
  blocks: TimeBlock[];
}

export interface AvailabilitySchedule {
  doctorId: string;
  slotDurationMinutes: 10 | 15 | 20 | 30 | 45 | 60;
  days: DaySchedule[];
  updatedAt: string;
}

export interface Slot {
  start: string;
  end: string;
  available: boolean;
}

export type BedStatus = "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE";

export interface Bed {
  id: string;
  number: string;
  status: BedStatus;
  patientId?: string;
  patientName?: string;
  admittedAt?: string;
}

export interface Ward {
  id: string;
  hospitalId: string;
  departmentId: string;
  departmentName: string;
  name: string;
  floor: string;
  type: "GENERAL" | "ICU" | "PRIVATE" | "SEMI_PRIVATE" | "PAEDIATRIC" | "MATERNITY";
  dailyRate: number;
  beds: Bed[];
}

/* ───────────────────────── Patients ───────────────────────── */

export interface Patient {
  id: string;
  userId?: string;
  hospitalId: string;
  mrn: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup?: BloodGroup;
  phone: string;
  email?: string;
  address: Address;
  emergencyContact: { name: string; relation: string; phone: string };
  allergies: string[];
  chronicConditions: string[];
  insurance?: { provider: string; policyNumber: string; validTill: string };
  createdAt: string;
  lastVisitAt?: string;
}

export interface PersonSummary {
  id: string;
  name: string;
  mrn?: string;
  specialisation?: string;
}

/* ───────────────────────── Appointments (PRD §7.2) ───────────────────────── */

export enum AppointmentStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  NO_SHOW = "NO_SHOW",
}

export type AppointmentType = "CONSULTATION" | "FOLLOW_UP" | "EMERGENCY";

export interface Appointment {
  id: string;
  hospitalId: string;
  patientId: string;
  doctorId: string;
  departmentId: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  type: AppointmentType;
  isEmergency: boolean;
  reason: string;
  notes?: string;
  medicalRecordId?: string;
  invoiceId?: string;
  patient: PersonSummary;
  doctor: PersonSummary;
  department: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  version: number;
}

/* ───────────────────────── EMR (PRD §7.3) ───────────────────────── */

export interface Vitals {
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  temperature?: number; // °C
  spo2?: number;
  respiratoryRate?: number;
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
}

export interface Diagnosis {
  type: "DIFFERENTIAL" | "CONFIRMED";
  description: string;
  icd10Code?: string;
}

export interface AllergyEntry {
  substance: string;
  reaction: string;
  severity: "MILD" | "MODERATE" | "SEVERE";
}

export interface Vaccination {
  date: string;
  vaccine: string;
  batchNumber: string;
  nextDueDate?: string;
}

export interface FamilyHistory {
  diabetes: boolean;
  hypertension: boolean;
  cancer: boolean;
  cardiac: boolean;
  notes?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  url: string;
  uploadedAt: string;
}

export interface Addendum {
  id: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface MedicalRecord {
  id: string;
  hospitalId: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  departmentName: string;
  createdAt: string;
  vitals: Vitals;
  chiefComplaint: string;
  symptoms: string[];
  diagnoses: Diagnosis[];
  treatmentPlan: string;
  instructions: string;
  allergies: AllergyEntry[];
  medicationHistory: string[];
  vaccinations: Vaccination[];
  familyHistory: FamilyHistory;
  attachments: Attachment[];
  addenda: Addendum[];
  prescriptionId?: string;
  labOrderIds: string[];
}

export interface Icd10Code {
  code: string;
  description: string;
}

/* ───────────────────────── Nursing ───────────────────────── */

export interface VitalsEntry {
  id: string;
  patientId: string;
  patientName: string;
  wardName?: string;
  bedNumber?: string;
  vitals: Vitals;
  recordedBy: string;
  recordedAt: string;
  notes?: string;
}

export interface MedicationAdministration {
  id: string;
  patientId: string;
  patientName: string;
  medicine: string;
  dose: string;
  route: "ORAL" | "IV" | "IM" | "SC" | "TOPICAL" | "INHALATION";
  administeredAt: string;
  nurseName: string;
  notes?: string;
}

/* ───────────────────────── Prescriptions (PRD §7.4) ───────────────────────── */

export type MedicineForm = "TABLET" | "CAPSULE" | "SYRUP" | "INJECTION" | "TOPICAL";
export type Frequency = "OD" | "BD" | "TDS" | "QID" | "SOS";

export interface PrescriptionItem {
  id: string;
  medicineId: string;
  medicineName: string;
  form: MedicineForm;
  dosage: string;
  frequency: Frequency;
  durationDays: number;
  quantity: number;
  instructions?: string;
  dispensedQuantity?: number;
}

export type PrescriptionStatus =
  "ISSUED" | "VERIFIED" | "DISPENSED" | "PARTIALLY_DISPENSED" | "CANCELLED";

export interface Prescription {
  id: string;
  number: string;
  hospitalId: string;
  medicalRecordId: string;
  appointmentId: string;
  patient: PersonSummary;
  doctor: PersonSummary & {
    registrationNumber?: string;
    qualification?: string;
    signatureUrl?: string;
  };
  hospitalName: string;
  diagnosisSummary: string;
  items: PrescriptionItem[];
  notes?: string;
  status: PrescriptionStatus;
  createdAt: string;
  verifiedAt?: string;
  dispensedAt?: string;
}

/* ───────────────────────── Pharmacy (PRD §7.6) ───────────────────────── */

export interface MedicineBatch {
  id: string;
  batchNumber: string;
  manufacturingDate: string;
  expiryDate: string;
  quantity: number;
  unitCost: number;
  mrp: number;
  quarantined: boolean;
  receivedAt: string;
}

export interface Medicine {
  id: string;
  hospitalId: string;
  name: string;
  genericName: string;
  form: MedicineForm;
  strength: string;
  manufacturer: string;
  category: string;
  unit: string;
  reorderLevel: number;
  batches: MedicineBatch[];
  totalStock: number;
  isLowStock: boolean;
  nearestExpiry?: string;
}

export interface DispenseAllocation {
  itemId: string;
  medicineName: string;
  allocations: { batchId: string; batchNumber: string; quantity: number; expiryDate: string }[];
}

/* ───────────────────────── Laboratory (PRD §7.5) ───────────────────────── */

export interface LabParameter {
  key: string;
  name: string;
  unit: string;
  refLow?: number;
  refHigh?: number;
  refText?: string;
}

export interface LabTest {
  id: string;
  code: string;
  name: string;
  category: string;
  sampleType: string;
  price: number;
  turnaroundHours: number;
  parameters: LabParameter[];
}

export type LabOrderStatus =
  "ORDERED" | "SAMPLE_COLLECTED" | "PROCESSING" | "RESULT_UPLOADED" | "APPROVED" | "REJECTED";

export type ResultFlag = "NORMAL" | "LOW" | "HIGH" | "CRITICAL";

export interface LabResultValue {
  key: string;
  name: string;
  value: string;
  unit: string;
  refLow?: number;
  refHigh?: number;
  refText?: string;
  flag: ResultFlag;
}

export interface LabTestResult {
  testId: string;
  testName: string;
  values: LabResultValue[];
}

export interface LabOrder {
  id: string;
  number: string;
  hospitalId: string;
  medicalRecordId: string;
  patient: PersonSummary;
  doctor: PersonSummary;
  tests: { id: string; code: string; name: string; sampleType: string }[];
  priority: "ROUTINE" | "URGENT" | "STAT";
  status: LabOrderStatus;
  clinicalNotes?: string;
  results?: LabTestResult[];
  reportFile?: Attachment;
  technicianRemarks?: string;
  reviewRemarks?: string;
  timeline: { status: LabOrderStatus; at: string; by: string }[];
  createdAt: string;
  updatedAt: string;
}

/* ───────────────────────── Billing (PRD §7.7) ───────────────────────── */

export type InvoiceStatus = "DRAFT" | "FINALISED" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";
export type InvoiceItemCategory =
  "CONSULTATION" | "LAB" | "PHARMACY" | "ROOM" | "PROCEDURE" | "OTHER";
export type PaymentMethod = "STRIPE_CARD" | "RAZORPAY_UPI" | "RAZORPAY_NETBANKING" | "CASH";
export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";

export interface InvoiceItem {
  id: string;
  category: InvoiceItemCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  patientName: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  gatewayReference?: string;
  reconciled: boolean;
  createdAt: string;
}

export interface Invoice {
  id: string;
  number: string;
  hospitalId: string;
  appointmentId?: string;
  patient: PersonSummary;
  doctorName?: string;
  status: InvoiceStatus;
  items: InvoiceItem[];
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
  amountPaid: number;
  balance: number;
  payments: Payment[];
  insuranceClaimId?: string;
  notes?: string;
  createdAt: string;
  finalisedAt?: string;
  paidAt?: string;
  dueDate: string;
}

export type ClaimStatus = "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SETTLED";

export interface InsuranceClaim {
  id: string;
  number: string;
  hospitalId: string;
  invoiceId: string;
  invoiceNumber: string;
  patient: PersonSummary;
  tpaName: string;
  insurer: string;
  policyNumber: string;
  claimAmount: number;
  approvedAmount?: number;
  status: ClaimStatus;
  submittedAt: string;
  updatedAt: string;
  remarks?: string;
}

export interface CheckoutSession {
  paymentId: string;
  provider: "STRIPE" | "RAZORPAY";
  /** For the real backend: hosted checkout URL (Stripe Checkout / Razorpay). */
  checkoutUrl?: string;
  /** Razorpay order id when using Razorpay Checkout.js */
  orderId?: string;
  amount: number;
  currency: string;
}

export interface BillingConfig {
  hospitalId: string;
  currency: string;
  taxRate: number;
  invoicePrefix: string;
  paymentTermsDays: number;
  enabledMethods: PaymentMethod[];
}

/* ───────────────────────── Notifications & Audit (PRD §7.8) ───────────────────────── */

export type NotificationEvent =
  | "APPOINTMENT_CONFIRMED"
  | "APPOINTMENT_REMINDER"
  | "LAB_REPORT_APPROVED"
  | "PRESCRIPTION_READY"
  | "INVOICE_GENERATED"
  | "PAYMENT_RECEIVED"
  | "LOW_STOCK_ALERT"
  | "EMERGENCY_APPOINTMENT";

export type NotificationChannel = "EMAIL" | "SMS" | "IN_APP";

export interface AppNotification {
  id: string;
  userId: string;
  event: NotificationEvent;
  title: string;
  body: string;
  channels: NotificationChannel[];
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  hospitalId: string | null;
  userId: string;
  userName: string;
  userRole: Role;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN";
  entity: string;
  entityId: string;
  summary: string;
  ip: string;
  timestamp: string;
}

/* ───────────────────────── Analytics ───────────────────────── */

export interface SeriesPoint {
  label: string;
  value: number;
  [key: string]: string | number;
}

export interface HospitalDashboardStats {
  patientsToday: number;
  patientsTodayDelta: number;
  revenueToday: number;
  revenueTodayDelta: number;
  occupiedBeds: number;
  totalBeds: number;
  activeDoctors: number;
  totalDoctors: number;
  appointmentVolume: SeriesPoint[];
  departmentOccupancy: { departmentId: string; department: string; hours: number[] }[];
  lowStock: Medicine[];
  recentActivity: AuditLog[];
}

export interface RevenueReport {
  from: string;
  to: string;
  total: number;
  collected: number;
  outstanding: number;
  byDay: SeriesPoint[];
  byCategory: { category: InvoiceItemCategory; amount: number }[];
  byMethod: { method: PaymentMethod; amount: number }[];
  patientGrowth: SeriesPoint[];
}

export interface PlatformStats {
  hospitals: number;
  activeHospitals: number;
  pendingVerification: number;
  totalPatients: number;
  totalDoctors: number;
  mrr: number;
  revenueByMonth: SeriesPoint[];
  hospitalGrowth: SeriesPoint[];
  appointmentsByHospital: SeriesPoint[];
  planMix: { plan: SubscriptionPlan; count: number }[];
}

/* ───────────────────────── Global search ───────────────────────── */

export type SearchEntity = "patients" | "doctors" | "medicines";

export interface SearchResult {
  entity: SearchEntity;
  id: string;
  title: string;
  subtitle: string;
  meta?: string;
  href: string;
}
