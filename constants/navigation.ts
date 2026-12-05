import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  BedDouble,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileHeart,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  Package,
  Pill,
  Receipt,
  Settings,
  ShieldCheck,
  Stethoscope,
  Syringe,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Role } from "@/types";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

export const NAVIGATION: Record<Role, NavSection[]> = {
  [Role.SUPER_ADMIN]: [
    {
      items: [
        { title: "Overview", href: "/super-admin", icon: LayoutDashboard },
        { title: "Hospitals", href: "/super-admin/hospitals", icon: Building2 },
        { title: "Onboard hospital", href: "/super-admin/hospitals/new", icon: UserPlus },
        { title: "Global analytics", href: "/super-admin/analytics", icon: BarChart3 },
        { title: "Audit log", href: "/super-admin/audit-logs", icon: ShieldCheck },
      ],
    },
  ],
  [Role.HOSPITAL_ADMIN]: [
    {
      items: [
        { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
        { title: "Analytics", href: "/admin/analytics", icon: BarChart3 },
      ],
    },
    {
      label: "Configure",
      items: [
        { title: "Departments", href: "/admin/departments", icon: Building2 },
        { title: "Doctors", href: "/admin/doctors", icon: Stethoscope },
        { title: "Staff", href: "/admin/staff", icon: Users },
        { title: "Wards & beds", href: "/admin/beds", icon: BedDouble },
        { title: "Billing config", href: "/admin/billing-config", icon: Settings },
      ],
    },
    {
      label: "Records",
      items: [
        { title: "Patients", href: "/patients", icon: FileHeart },
        { title: "Audit log", href: "/admin/audit-logs", icon: ShieldCheck },
      ],
    },
  ],
  [Role.DOCTOR]: [
    {
      items: [
        { title: "Dashboard", href: "/doctor", icon: LayoutDashboard },
        { title: "Appointments", href: "/doctor/appointments", icon: CalendarDays },
        { title: "Availability", href: "/doctor/availability", icon: CalendarClock },
      ],
    },
    {
      label: "Clinical",
      items: [
        { title: "My patients", href: "/patients", icon: FileHeart },
        { title: "Prescriptions", href: "/doctor/prescriptions", icon: Pill },
        { title: "Lab orders", href: "/doctor/lab-orders", icon: FlaskConical },
      ],
    },
  ],
  [Role.NURSE]: [
    {
      items: [
        { title: "Dashboard", href: "/nurse", icon: LayoutDashboard },
        { title: "Record vitals", href: "/nurse/vitals", icon: HeartPulse },
        { title: "Medication notes", href: "/nurse/medications", icon: Syringe },
        { title: "Ward management", href: "/nurse/wards", icon: BedDouble },
        { title: "Patients", href: "/patients", icon: FileHeart },
      ],
    },
  ],
  [Role.RECEPTIONIST]: [
    {
      items: [
        { title: "Front desk", href: "/reception", icon: LayoutDashboard },
        { title: "Register patient", href: "/reception/patients/new", icon: UserPlus },
        { title: "Patients", href: "/patients", icon: FileHeart },
        { title: "Appointments", href: "/reception/appointments", icon: CalendarDays },
        { title: "Sample collection", href: "/reception/lab-samples", icon: FlaskConical },
        { title: "Invoices", href: "/invoices", icon: Receipt },
      ],
    },
  ],
  [Role.LAB_TECHNICIAN]: [
    {
      items: [
        { title: "Dashboard", href: "/lab", icon: LayoutDashboard },
        { title: "Test orders", href: "/lab/orders", icon: ClipboardList },
        { title: "Approvals", href: "/lab/approvals", icon: ShieldCheck },
      ],
    },
  ],
  [Role.PHARMACIST]: [
    {
      items: [
        { title: "Dashboard", href: "/pharmacy", icon: LayoutDashboard },
        { title: "Prescriptions", href: "/pharmacy/prescriptions", icon: Pill },
        { title: "Inventory", href: "/pharmacy/inventory", icon: Package },
        { title: "Expiry tracker", href: "/pharmacy/expiry", icon: Activity },
      ],
    },
  ],
  [Role.ACCOUNTANT]: [
    {
      items: [
        { title: "Dashboard", href: "/accounts", icon: LayoutDashboard },
        { title: "Invoices", href: "/invoices", icon: Receipt },
        { title: "Payments", href: "/accounts/payments", icon: CreditCard },
        { title: "Insurance claims", href: "/accounts/claims", icon: FileText },
        { title: "Financial reports", href: "/accounts/reports", icon: Wallet },
      ],
    },
  ],
  [Role.PATIENT]: [
    {
      items: [
        { title: "Home", href: "/portal", icon: LayoutDashboard },
        { title: "Appointments", href: "/portal/appointments", icon: CalendarDays },
        { title: "Medical records", href: "/portal/records", icon: FileHeart },
        { title: "Lab reports", href: "/portal/reports", icon: FlaskConical },
        { title: "Prescriptions", href: "/portal/prescriptions", icon: Pill },
        { title: "Invoices & payments", href: "/portal/invoices", icon: Receipt },
      ],
    },
  ],
};
