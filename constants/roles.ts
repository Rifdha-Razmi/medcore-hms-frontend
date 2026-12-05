import { Role, type Permission } from "@/types";

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: "Super Admin",
  [Role.HOSPITAL_ADMIN]: "Hospital Admin",
  [Role.DOCTOR]: "Doctor",
  [Role.NURSE]: "Nurse",
  [Role.RECEPTIONIST]: "Receptionist",
  [Role.LAB_TECHNICIAN]: "Lab Technician",
  [Role.PHARMACIST]: "Pharmacist",
  [Role.ACCOUNTANT]: "Accountant",
  [Role.PATIENT]: "Patient",
};

/** Landing route for each role after login. */
export const ROLE_HOME: Record<Role, string> = {
  [Role.SUPER_ADMIN]: "/super-admin",
  [Role.HOSPITAL_ADMIN]: "/admin",
  [Role.DOCTOR]: "/doctor",
  [Role.NURSE]: "/nurse",
  [Role.RECEPTIONIST]: "/reception",
  [Role.LAB_TECHNICIAN]: "/lab",
  [Role.PHARMACIST]: "/pharmacy",
  [Role.ACCOUNTANT]: "/accounts",
  [Role.PATIENT]: "/portal",
};

/**
 * Client-side mirror of the backend permission matrix (PRD §06).
 * The backend RBAC guard is the source of truth — the UI only uses this
 * to hide actions a role cannot perform.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: ["hospital:manage", "analytics:platform"],
  [Role.HOSPITAL_ADMIN]: [
    "hospital:configure",
    "staff:manage",
    "patient:read",
    "analytics:hospital",
    "pharmacy:inventory",
  ],
  [Role.DOCTOR]: [
    "patient:read",
    "emr:read",
    "emr:write",
    "prescription:write",
    "lab:order",
    "appointment:status",
  ],
  [Role.NURSE]: ["patient:read", "emr:read", "vitals:write"],
  [Role.RECEPTIONIST]: [
    "patient:register",
    "patient:read",
    "appointment:create",
    "appointment:status",
    "invoice:create",
    "invoice:finalise",
    "lab:collect",
  ],
  [Role.LAB_TECHNICIAN]: ["lab:collect", "lab:result"],
  [Role.PHARMACIST]: ["pharmacy:dispense", "pharmacy:inventory"],
  [Role.ACCOUNTANT]: [
    "invoice:create",
    "invoice:finalise",
    "payment:reconcile",
    "claim:manage",
    "analytics:hospital",
  ],
  [Role.PATIENT]: ["appointment:create"],
};

export const STAFF_ROLES: Role[] = [
  Role.HOSPITAL_ADMIN,
  Role.DOCTOR,
  Role.NURSE,
  Role.RECEPTIONIST,
  Role.LAB_TECHNICIAN,
  Role.PHARMACIST,
  Role.ACCOUNTANT,
];

/** Roles that may open a patient's chart. */
export const CLINICAL_ROLES: Role[] = [Role.DOCTOR, Role.NURSE];
