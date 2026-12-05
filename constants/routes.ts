import { Role } from "@/types";

export const PUBLIC_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/verify-phone",
];

/**
 * Route-prefix → roles allowed. Checked by middleware.ts (coarse routing guard)
 * and by <RoleGuard> on the client. The API enforces the real RBAC.
 */
export const ROUTE_ACCESS: { prefix: string; roles: Role[] }[] = [
  { prefix: "/super-admin", roles: [Role.SUPER_ADMIN] },
  { prefix: "/admin", roles: [Role.HOSPITAL_ADMIN] },
  { prefix: "/doctor", roles: [Role.DOCTOR] },
  { prefix: "/nurse", roles: [Role.NURSE] },
  { prefix: "/reception", roles: [Role.RECEPTIONIST] },
  { prefix: "/lab", roles: [Role.LAB_TECHNICIAN] },
  { prefix: "/pharmacy", roles: [Role.PHARMACIST] },
  { prefix: "/accounts", roles: [Role.ACCOUNTANT] },
  { prefix: "/portal", roles: [Role.PATIENT] },
  {
    prefix: "/patients",
    roles: [Role.HOSPITAL_ADMIN, Role.DOCTOR, Role.NURSE, Role.RECEPTIONIST],
  },
  {
    prefix: "/invoices",
    roles: [Role.HOSPITAL_ADMIN, Role.RECEPTIONIST, Role.ACCOUNTANT],
  },
  { prefix: "/print", roles: Object.values(Role) },
  {
    prefix: "/search",
    roles: Object.values(Role).filter((r) => r !== Role.PATIENT && r !== Role.SUPER_ADMIN),
  },
  { prefix: "/notifications", roles: Object.values(Role) },
  { prefix: "/profile", roles: Object.values(Role) },
];

export const SESSION_COOKIE = "medcore_session";
