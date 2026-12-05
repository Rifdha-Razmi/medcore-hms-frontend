/**
 * Seed data for the built-in mock API (NEXT_PUBLIC_USE_MOCK_API=true).
 * Everything here is invented demo data — PRD §13 hint: ≥2 hospitals, ≥8 doctors,
 * ≥30 patients and two weeks of appointment history.
 * Dates are generated relative to "today" so the demo always looks current.
 */
import {
  addDays,
  addMinutes,
  format,
  setHours,
  setMinutes,
  startOfDay,
  subDays,
  subMonths,
} from "date-fns";
import {
  AppointmentStatus,
  Role,
  type Appointment,
  type AppNotification,
  type AuditLog,
  type AvailabilitySchedule,
  type BillingConfig,
  type Department,
  type Doctor,
  type Hospital,
  type InsuranceClaim,
  type Invoice,
  type InvoiceItem,
  type LabOrder,
  type LabTest,
  type MedicalRecord,
  type MedicationAdministration,
  type Medicine,
  type MedicineBatch,
  type Patient,
  type Payment,
  type Prescription,
  type User,
  type VitalsEntry,
  type Ward,
} from "@/types";
import { calculateBmi, flagLabValue } from "@/lib/clinical";
import { calculateInvoiceTotals } from "@/lib/billing";

export interface MockUser extends User {
  password: string;
  isSeniorLabTech?: boolean;
}

export interface MockDb {
  seededOn: string;
  counters: Record<string, number>;
  users: MockUser[];
  hospitals: Hospital[];
  departments: Department[];
  doctors: Doctor[];
  schedules: AvailabilitySchedule[];
  patients: Patient[];
  appointments: Appointment[];
  medicalRecords: MedicalRecord[];
  vitals: VitalsEntry[];
  medicationAdministrations: MedicationAdministration[];
  wards: Ward[];
  prescriptions: Prescription[];
  labTests: LabTest[];
  labOrders: LabOrder[];
  medicines: Medicine[];
  invoices: Invoice[];
  payments: Payment[];
  claims: InsuranceClaim[];
  billingConfigs: BillingConfig[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  /** mock-only: simulates the httpOnly refresh-token store kept in Redis */
  refreshTokens: { token: string; userId: string; revoked: boolean; createdAt: string }[];
  /** mock-only: pending OTPs / reset tokens */
  otps: { email: string; purpose: "EMAIL" | "PHONE" | "RESET"; code: string }[];
}

export const DEMO_PASSWORD = "Demo@1234";
export const DEMO_OTP = "123456";

/** Invented handwritten-style signature (SVG data URL) for the demo doctor. */
const DEMO_SIGNATURE = `data:image/svg+xml;base64,${btoaSafe(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><path d="M12 56c10-30 22-42 28-38s-8 40-4 42 16-30 24-30-2 24 4 26 14-22 22-20-4 18 2 18 10-14 18-12 0 14 8 12 18-20 30-18 4 16 14 14 30-12 46-14" fill="none" stroke="#0f2a4a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 66c40-6 90-8 150-10" fill="none" stroke="#0f2a4a" stroke-width="1.6" stroke-linecap="round"/></svg>',
)}`;

/** Unique, readable bed prefix per ward: "Ward 3A — Cardiac" → "3A", "CCU" → "CCU", "Private Rooms" → "PR". */
function bedPrefix(wardName: string) {
  const base = wardName.split(" — ")[0]!;
  if (base.startsWith("Ward ")) return base.slice(5).toUpperCase();
  const words = base.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  return words.length > 1
    ? words
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 3)
    : base.slice(0, 3).toUpperCase();
}

function btoaSafe(s: string) {
  return typeof btoa === "function" ? btoa(s) : Buffer.from(s).toString("base64");
}

/* ── deterministic PRNG so the seed is stable for a given day ── */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeed(now = new Date()): MockDb {
  const rand = mulberry32(20250101);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
  const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const today = startOfDay(now);
  const iso = (d: Date) => d.toISOString();
  const day = (d: Date) => format(d, "yyyy-MM-dd");
  const at = (d: Date, h: number, m = 0) => setMinutes(setHours(startOfDay(d), h), m);
  let idc = 1000;
  const id = (p: string) => `${p}_${(idc++).toString(36)}`;

  /* ───────────── Hospitals ───────────── */
  const H1 = "hsp_citycare";
  const H2 = "hsp_sunrise";
  const H3 = "hsp_greenvalley";
  const hospitals: Hospital[] = [
    {
      id: H1,
      name: "CityCare Multispeciality Hospital",
      code: "CCMH",
      type: "MULTI_SPECIALITY",
      registrationNumber: "KA-HSP-2011-0482",
      bedCount: 220,
      email: "contact@citycare.in",
      phone: "+91 80 4100 2200",
      address: {
        line1: "14 Residency Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560025",
        country: "India",
      },
      status: "ACTIVE",
      plan: "ENTERPRISE",
      monthlyFee: 89000,
      adminName: "Kavya Raman",
      adminEmail: "admin@citycare.in",
      createdAt: iso(subMonths(today, 14)),
      verifiedAt: iso(subMonths(today, 14)),
    },
    {
      id: H2,
      name: "Sunrise Family Clinic",
      code: "SUNFC",
      type: "CLINIC",
      registrationNumber: "KL-CLN-2018-1290",
      bedCount: 30,
      email: "hello@sunrise.in",
      phone: "+91 484 220 1188",
      address: {
        line1: "Marine Drive, Shanmugham Rd",
        city: "Kochi",
        state: "Kerala",
        postalCode: "682031",
        country: "India",
      },
      status: "ACTIVE",
      plan: "STARTER",
      monthlyFee: 14900,
      adminName: "Joseph Thomas",
      adminEmail: "admin@sunrise.in",
      createdAt: iso(subMonths(today, 7)),
      verifiedAt: iso(subMonths(today, 7)),
    },
    {
      id: H3,
      name: "Green Valley Diagnostics",
      code: "GVDC",
      type: "DIAGNOSTIC_CENTRE",
      registrationNumber: "TN-DGN-2024-0077",
      bedCount: 0,
      email: "info@greenvalley.in",
      phone: "+91 44 2811 0040",
      address: {
        line1: "22 Anna Salai",
        city: "Chennai",
        state: "Tamil Nadu",
        postalCode: "600002",
        country: "India",
      },
      status: "PENDING_VERIFICATION",
      plan: "PROFESSIONAL",
      monthlyFee: 39000,
      adminName: "Lakshmi Iyer",
      adminEmail: "admin@greenvalley.in",
      createdAt: iso(subDays(today, 2)),
    },
  ];

  /* ───────────── Users ───────────── */
  const users: MockUser[] = [];
  const mkUser = (
    u: Partial<MockUser> & Pick<MockUser, "email" | "firstName" | "lastName" | "role">,
  ): MockUser => {
    const user: MockUser = {
      status: "ACTIVE",
      isEmailVerified: true,
      isPhoneVerified: true,
      createdAt: iso(subMonths(today, int(2, 12))),
      lastLoginAt: iso(subDays(now, int(0, 3))),
      password: DEMO_PASSWORD,
      ...u,
      // `u.id` may be passed as `undefined` (e.g. doctors without a fixed id) — never let the
      // spread above wipe out the generated id.
      id: u.id ?? id("usr"),
      hospitalId: u.hospitalId ?? null,
      phone: u.phone ?? `+91 98${int(10000000, 99999999)}`,
    } as MockUser;
    users.push(user);
    return user;
  };

  mkUser({
    id: "usr_super",
    email: "superadmin@medcore.app",
    firstName: "Aisha",
    lastName: "Khan",
    role: Role.SUPER_ADMIN,
    designation: "Platform Administrator",
  });
  mkUser({
    id: "usr_admin1",
    hospitalId: H1,
    email: "admin@citycare.in",
    firstName: "Kavya",
    lastName: "Raman",
    role: Role.HOSPITAL_ADMIN,
    designation: "Hospital Administrator",
  });
  mkUser({
    id: "usr_admin2",
    hospitalId: H2,
    email: "admin@sunrise.in",
    firstName: "Joseph",
    lastName: "Thomas",
    role: Role.HOSPITAL_ADMIN,
    designation: "Clinic Manager",
  });
  mkUser({
    id: "usr_nurse1",
    hospitalId: H1,
    email: "nurse@citycare.in",
    firstName: "Priya",
    lastName: "Menon",
    role: Role.NURSE,
    designation: "Senior Staff Nurse — Ward 3A",
  });
  mkUser({
    hospitalId: H1,
    email: "nurse.ravi@citycare.in",
    firstName: "Ravi",
    lastName: "Kumar",
    role: Role.NURSE,
    designation: "Staff Nurse — ICU",
  });
  mkUser({
    id: "usr_recep1",
    hospitalId: H1,
    email: "reception@citycare.in",
    firstName: "Sneha",
    lastName: "Pillai",
    role: Role.RECEPTIONIST,
    designation: "Front Desk Executive",
  });
  mkUser({
    id: "usr_lab1",
    hospitalId: H1,
    email: "lab@citycare.in",
    firstName: "Imran",
    lastName: "Sheikh",
    role: Role.LAB_TECHNICIAN,
    designation: "Senior Lab Technologist",
    isSeniorLabTech: true,
  });
  mkUser({
    id: "usr_lab2",
    hospitalId: H1,
    email: "lab.junior@citycare.in",
    firstName: "Divya",
    lastName: "Rao",
    role: Role.LAB_TECHNICIAN,
    designation: "Lab Technician",
  });
  mkUser({
    id: "usr_pharm1",
    hospitalId: H1,
    email: "pharmacy@citycare.in",
    firstName: "Farhan",
    lastName: "Ali",
    role: Role.PHARMACIST,
    designation: "Chief Pharmacist",
  });
  mkUser({
    id: "usr_acct1",
    hospitalId: H1,
    email: "accounts@citycare.in",
    firstName: "Meera",
    lastName: "Joshi",
    role: Role.ACCOUNTANT,
    designation: "Finance Executive",
  });
  mkUser({
    hospitalId: H2,
    email: "reception@sunrise.in",
    firstName: "Anu",
    lastName: "Varghese",
    role: Role.RECEPTIONIST,
    designation: "Receptionist",
  });

  /* ───────────── Departments ───────────── */
  const deptDefs: [string, string, string, number][] = [
    ["Cardiology", "CARD", "3", 24],
    ["General Medicine", "GMED", "2", 40],
    ["Orthopaedics", "ORTH", "4", 28],
    ["Paediatrics", "PAED", "2", 22],
    ["Obstetrics & Gynaecology", "OBGY", "5", 26],
    ["Dermatology", "DERM", "1", 0],
    ["Neurology", "NEUR", "4", 18],
    ["ENT", "ENT", "1", 6],
  ];
  const departments: Department[] = deptDefs.map(([name, code, floor, beds]) => ({
    id: `dep_${code.toLowerCase()}`,
    hospitalId: H1,
    name,
    code,
    floor: `Floor ${floor}`,
    description: `${name} services and outpatient clinic`,
    totalBeds: beds,
    occupiedBeds: Math.round(beds * (0.55 + rand() * 0.4)),
    doctorCount: 0,
    isActive: true,
  }));
  departments.push(
    {
      id: "dep_s_gmed",
      hospitalId: H2,
      name: "General Medicine",
      code: "GMED",
      floor: "Ground",
      totalBeds: 18,
      occupiedBeds: 11,
      doctorCount: 0,
      isActive: true,
    },
    {
      id: "dep_s_paed",
      hospitalId: H2,
      name: "Paediatrics",
      code: "PAED",
      floor: "Ground",
      totalBeds: 12,
      occupiedBeds: 5,
      doctorCount: 0,
      isActive: true,
    },
  );

  /* ───────────── Doctors ───────────── */
  const doctorDefs: {
    first: string;
    last: string;
    spec: string;
    dept: string;
    qual: string;
    fee: number;
    exp: number;
    hosp: string;
    email: string;
    uid?: string;
  }[] = [
    {
      first: "Rohan",
      last: "Mehta",
      spec: "Interventional Cardiologist",
      dept: "dep_card",
      qual: "MBBS, MD, DM (Cardiology)",
      fee: 1200,
      exp: 14,
      hosp: H1,
      email: "doctor@citycare.in",
      uid: "usr_doc1",
    },
    {
      first: "Ananya",
      last: "Krishnan",
      spec: "Internal Medicine",
      dept: "dep_gmed",
      qual: "MBBS, MD (Medicine)",
      fee: 800,
      exp: 9,
      hosp: H1,
      email: "dr.ananya@citycare.in",
    },
    {
      first: "Vikram",
      last: "Shetty",
      spec: "Orthopaedic Surgeon",
      dept: "dep_orth",
      qual: "MBBS, MS (Ortho)",
      fee: 1000,
      exp: 17,
      hosp: H1,
      email: "dr.vikram@citycare.in",
    },
    {
      first: "Fatima",
      last: "Siddiqui",
      spec: "Paediatrician",
      dept: "dep_paed",
      qual: "MBBS, DCH, MD (Paed)",
      fee: 700,
      exp: 11,
      hosp: H1,
      email: "dr.fatima@citycare.in",
    },
    {
      first: "Neha",
      last: "Agarwal",
      spec: "Obstetrician & Gynaecologist",
      dept: "dep_obgy",
      qual: "MBBS, MS (OBG)",
      fee: 900,
      exp: 12,
      hosp: H1,
      email: "dr.neha@citycare.in",
    },
    {
      first: "Siddharth",
      last: "Bose",
      spec: "Dermatologist",
      dept: "dep_derm",
      qual: "MBBS, MD (DVL)",
      fee: 800,
      exp: 7,
      hosp: H1,
      email: "dr.siddharth@citycare.in",
    },
    {
      first: "Arvind",
      last: "Gupta",
      spec: "Neurologist",
      dept: "dep_neur",
      qual: "MBBS, MD, DM (Neurology)",
      fee: 1300,
      exp: 19,
      hosp: H1,
      email: "dr.arvind@citycare.in",
    },
    {
      first: "Lakshmi",
      last: "Narayan",
      spec: "ENT Surgeon",
      dept: "dep_ent",
      qual: "MBBS, MS (ENT)",
      fee: 750,
      exp: 10,
      hosp: H1,
      email: "dr.lakshmi@citycare.in",
    },
    {
      first: "Kiran",
      last: "Desai",
      spec: "Cardiologist",
      dept: "dep_card",
      qual: "MBBS, MD, DNB (Cardiology)",
      fee: 1100,
      exp: 8,
      hosp: H1,
      email: "dr.kiran@citycare.in",
    },
    {
      first: "Thomas",
      last: "Mathew",
      spec: "Family Physician",
      dept: "dep_s_gmed",
      qual: "MBBS, DNB (Family Medicine)",
      fee: 500,
      exp: 15,
      hosp: H2,
      email: "doctor@sunrise.in",
      uid: "usr_doc_s1",
    },
    {
      first: "Reshma",
      last: "Nair",
      spec: "Paediatrician",
      dept: "dep_s_paed",
      qual: "MBBS, DCH",
      fee: 450,
      exp: 6,
      hosp: H2,
      email: "dr.reshma@sunrise.in",
    },
  ];
  const doctors: Doctor[] = doctorDefs.map((d, i) => {
    const u = mkUser({
      id: d.uid,
      hospitalId: d.hosp,
      email: d.email,
      firstName: d.first,
      lastName: d.last,
      role: Role.DOCTOR,
      designation: d.spec,
    });
    const dept = departments.find((x) => x.id === d.dept)!;
    dept.doctorCount++;
    return {
      id: i === 0 ? "doc_mehta" : id("doc"),
      userId: u.id,
      hospitalId: d.hosp,
      firstName: d.first,
      lastName: d.last,
      email: d.email,
      phone: u.phone,
      departmentIds: [d.dept],
      departmentNames: [dept.name],
      specialisation: d.spec,
      qualification: d.qual,
      registrationNumber: `${d.hosp === H1 ? "KMC" : "TCMC"}-${int(40000, 99999)}`,
      experienceYears: d.exp,
      consultationFee: d.fee,
      bio: `Dr. ${d.first} ${d.last} has ${d.exp} years of clinical experience in ${d.spec.toLowerCase()}.`,
      isActive: true,
      rating: Math.round((4.2 + rand() * 0.7) * 10) / 10,
      // Demo: the main doctor already has a signature on file (PRD §7.4); others can add one in Profile.
      signatureUrl: i === 0 ? DEMO_SIGNATURE : undefined,
    };
  });
  departments.forEach((dep) => {
    const head = doctors.find((d) => d.departmentIds.includes(dep.id));
    if (head) {
      dep.headDoctorId = head.id;
      dep.headDoctorName = `Dr. ${head.firstName} ${head.lastName}`;
    }
  });

  const schedules: AvailabilitySchedule[] = doctors.map((d, i) => ({
    doctorId: d.id,
    slotDurationMinutes: 30,
    days: [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
      dayOfWeek: dow,
      enabled: dow !== 0 && !(dow === 6 && i % 2 === 1),
      blocks:
        dow === 6
          ? [{ start: "09:00", end: "13:00" }]
          : [
              { start: "09:00", end: "13:00" },
              { start: "15:00", end: "18:00" },
            ],
    })),
    updatedAt: iso(subDays(today, 20)),
  }));

  /* ───────────── Patients ───────────── */
  const firstNamesM = [
    "Arjun",
    "Rahul",
    "Karthik",
    "Aditya",
    "Sanjay",
    "Mohammed",
    "Deepak",
    "Nikhil",
    "Varun",
    "Suresh",
    "Ganesh",
    "Yusuf",
    "Pranav",
    "Harish",
    "Ajay",
  ];
  const firstNamesF = [
    "Divya",
    "Pooja",
    "Shreya",
    "Anjali",
    "Lakshmi",
    "Zara",
    "Kavitha",
    "Ritu",
    "Swathi",
    "Nandini",
    "Sana",
    "Meghna",
    "Bhavana",
    "Roshni",
    "Aparna",
  ];
  const lastNames = [
    "Nair",
    "Reddy",
    "Sharma",
    "Iyer",
    "Rao",
    "Patel",
    "Hegde",
    "Das",
    "Fernandes",
    "Kulkarni",
    "Chatterjee",
    "Banerjee",
    "Pillai",
    "Khan",
    "Menon",
    "Gowda",
    "Joshi",
    "Verma",
  ];
  const cities: [string, string, string][] = [
    ["Bengaluru", "Karnataka", "5600"],
    ["Mysuru", "Karnataka", "5700"],
    ["Hosur", "Tamil Nadu", "6351"],
    ["Kochi", "Kerala", "6820"],
  ];
  const bloods = ["A+", "B+", "O+", "AB+", "O-", "A-", "B-"] as const;
  const allergyPool = [
    "Penicillin",
    "Sulfa drugs",
    "Peanuts",
    "Latex",
    "Dust mites",
    "Shellfish",
    "NSAIDs",
  ];
  const chronicPool = [
    "Hypertension",
    "Type 2 diabetes",
    "Asthma",
    "Hypothyroidism",
    "Dyslipidaemia",
  ];

  const patients: Patient[] = [];
  const mkPatient = (hosp: string, idx: number, override?: Partial<Patient>): Patient => {
    const female = idx % 2 === 1;
    const first = female ? pick(firstNamesF) : pick(firstNamesM);
    const last = pick(lastNames);
    const [city, state, pin] = pick(cities);
    const dob = subDays(today, idx % 5 === 4 ? int(365 * 2, 365 * 14) : int(365 * 18, 365 * 78));
    const p: Patient = {
      id: id("pat"),
      hospitalId: hosp,
      mrn: `${hosp === H1 ? "CC" : "SF"}-${(240100 + patients.length * 7).toString()}`,
      firstName: first,
      lastName: last,
      dateOfBirth: day(dob),
      gender: female ? "FEMALE" : "MALE",
      bloodGroup: pick(bloods),
      phone: `+91 9${int(100000000, 999999999)}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${int(1, 99)}@example.com`,
      address: {
        line1: `${int(1, 220)}, ${pick(["MG Road", "Indiranagar 2nd Stage", "Koramangala 5th Block", "Jayanagar 4th T Block", "Whitefield Main Rd", "HSR Layout Sector 2"])}`,
        city,
        state,
        postalCode: `${pin}${int(10, 99)}`,
        country: "India",
      },
      emergencyContact: {
        name: `${pick(female ? firstNamesM : firstNamesF)} ${last}`,
        relation: pick(["Spouse", "Parent", "Sibling", "Child"]),
        phone: `+91 9${int(100000000, 999999999)}`,
      },
      allergies: rand() < 0.3 ? [pick(allergyPool)] : [],
      chronicConditions: rand() < 0.35 ? [pick(chronicPool)] : [],
      insurance:
        rand() < 0.45
          ? {
              provider: pick(["Star Health", "HDFC ERGO", "ICICI Lombard", "Niva Bupa"]),
              policyNumber: `POL${int(1000000, 9999999)}`,
              validTill: day(addDays(today, int(60, 500))),
            }
          : undefined,
      createdAt: iso(subDays(today, int(15, 400))),
      ...override,
    };
    patients.push(p);
    return p;
  };

  const arjunUser = mkUser({
    id: "usr_patient1",
    hospitalId: H1,
    email: "patient@citycare.in",
    firstName: "Arjun",
    lastName: "Nair",
    role: Role.PATIENT,
    phone: "+91 98450 12345",
  });
  const arjun = mkPatient(H1, 0, {
    id: "pat_arjun",
    userId: arjunUser.id,
    firstName: "Arjun",
    lastName: "Nair",
    gender: "MALE",
    dateOfBirth: day(subDays(today, 365 * 46 + 120)),
    bloodGroup: "B+",
    phone: "+91 98450 12345",
    email: "patient@citycare.in",
    allergies: ["Penicillin"],
    chronicConditions: ["Hypertension", "Dyslipidaemia"],
    insurance: {
      provider: "Star Health",
      policyNumber: "POL4471209",
      validTill: day(addDays(today, 240)),
    },
    createdAt: iso(subMonths(today, 11)),
  });
  for (let i = 1; i < 36; i++) mkPatient(H1, i);
  for (let i = 0; i < 9; i++) mkPatient(H2, i);
  const h1Patients = patients.filter((p) => p.hospitalId === H1);
  const h2Patients = patients.filter((p) => p.hospitalId === H2);

  /* ───────────── Lab tests ───────────── */
  const labTests: LabTest[] = [
    {
      id: "lt_cbc",
      code: "CBC",
      name: "Complete Blood Count",
      category: "Haematology",
      sampleType: "EDTA whole blood",
      price: 450,
      turnaroundHours: 6,
      parameters: [
        { key: "hb", name: "Haemoglobin", unit: "g/dL", refLow: 13, refHigh: 17.5 },
        { key: "wbc", name: "Total WBC count", unit: "×10³/µL", refLow: 4, refHigh: 11 },
        { key: "plt", name: "Platelet count", unit: "×10³/µL", refLow: 150, refHigh: 410 },
        { key: "rbc", name: "RBC count", unit: "×10⁶/µL", refLow: 4.5, refHigh: 5.9 },
      ],
    },
    {
      id: "lt_lipid",
      code: "LIPID",
      name: "Lipid Profile",
      category: "Biochemistry",
      sampleType: "Serum (fasting)",
      price: 650,
      turnaroundHours: 8,
      parameters: [
        { key: "tc", name: "Total cholesterol", unit: "mg/dL", refHigh: 200 },
        { key: "ldl", name: "LDL cholesterol", unit: "mg/dL", refHigh: 100 },
        { key: "hdl", name: "HDL cholesterol", unit: "mg/dL", refLow: 40 },
        { key: "tg", name: "Triglycerides", unit: "mg/dL", refHigh: 150 },
      ],
    },
    {
      id: "lt_hba1c",
      code: "HBA1C",
      name: "Glycated Haemoglobin (HbA1c)",
      category: "Biochemistry",
      sampleType: "EDTA whole blood",
      price: 550,
      turnaroundHours: 12,
      parameters: [{ key: "hba1c", name: "HbA1c", unit: "%", refLow: 4, refHigh: 5.6 }],
    },
    {
      id: "lt_fbs",
      code: "FBS",
      name: "Fasting Blood Sugar",
      category: "Biochemistry",
      sampleType: "Fluoride plasma",
      price: 120,
      turnaroundHours: 2,
      parameters: [
        { key: "fbs", name: "Fasting glucose", unit: "mg/dL", refLow: 70, refHigh: 100 },
      ],
    },
    {
      id: "lt_lft",
      code: "LFT",
      name: "Liver Function Test",
      category: "Biochemistry",
      sampleType: "Serum",
      price: 700,
      turnaroundHours: 8,
      parameters: [
        { key: "alt", name: "ALT (SGPT)", unit: "U/L", refLow: 7, refHigh: 56 },
        { key: "ast", name: "AST (SGOT)", unit: "U/L", refLow: 10, refHigh: 40 },
        { key: "bil", name: "Total bilirubin", unit: "mg/dL", refLow: 0.1, refHigh: 1.2 },
        { key: "alb", name: "Albumin", unit: "g/dL", refLow: 3.5, refHigh: 5 },
      ],
    },
    {
      id: "lt_kft",
      code: "KFT",
      name: "Kidney Function Test",
      category: "Biochemistry",
      sampleType: "Serum",
      price: 650,
      turnaroundHours: 8,
      parameters: [
        { key: "urea", name: "Blood urea", unit: "mg/dL", refLow: 15, refHigh: 40 },
        { key: "creat", name: "Serum creatinine", unit: "mg/dL", refLow: 0.7, refHigh: 1.3 },
        { key: "na", name: "Sodium", unit: "mmol/L", refLow: 135, refHigh: 145 },
        { key: "k", name: "Potassium", unit: "mmol/L", refLow: 3.5, refHigh: 5.1 },
      ],
    },
    {
      id: "lt_tsh",
      code: "TSH",
      name: "Thyroid Stimulating Hormone",
      category: "Immunoassay",
      sampleType: "Serum",
      price: 400,
      turnaroundHours: 12,
      parameters: [{ key: "tsh", name: "TSH", unit: "µIU/mL", refLow: 0.4, refHigh: 4.0 }],
    },
    {
      id: "lt_trop",
      code: "TROPI",
      name: "Troponin I (hs)",
      category: "Cardiac markers",
      sampleType: "Serum",
      price: 1200,
      turnaroundHours: 1,
      parameters: [{ key: "tropi", name: "hs-Troponin I", unit: "ng/L", refHigh: 34 }],
    },
    {
      id: "lt_urine",
      code: "URINE",
      name: "Urine Routine & Microscopy",
      category: "Clinical pathology",
      sampleType: "Urine (midstream)",
      price: 200,
      turnaroundHours: 3,
      parameters: [
        { key: "ph", name: "pH", unit: "", refLow: 4.5, refHigh: 8 },
        { key: "sg", name: "Specific gravity", unit: "", refLow: 1.005, refHigh: 1.03 },
        { key: "pus", name: "Pus cells", unit: "/hpf", refLow: 0, refHigh: 5 },
      ],
    },
    {
      id: "lt_crp",
      code: "CRP",
      name: "C-Reactive Protein",
      category: "Immunoassay",
      sampleType: "Serum",
      price: 450,
      turnaroundHours: 4,
      parameters: [{ key: "crp", name: "CRP", unit: "mg/L", refHigh: 5 }],
    },
  ];

  /* ───────────── Medicines (with batches) ───────────── */
  const medDefs: [string, string, Medicine["form"], string, string, string, number, number][] = [
    ["Amlodipine 5", "Amlodipine", "TABLET", "5 mg", "Cipla", "Antihypertensive", 2.2, 200],
    ["Atorvastatin 20", "Atorvastatin", "TABLET", "20 mg", "Sun Pharma", "Statin", 6.5, 200],
    ["Metformin 500", "Metformin", "TABLET", "500 mg", "USV", "Antidiabetic", 1.8, 300],
    ["Paracetamol 650", "Paracetamol", "TABLET", "650 mg", "Micro Labs", "Analgesic", 1.2, 500],
    ["Amoxicillin 500", "Amoxicillin", "CAPSULE", "500 mg", "Alkem", "Antibiotic", 4.8, 200],
    ["Azithromycin 500", "Azithromycin", "TABLET", "500 mg", "Cipla", "Antibiotic", 18, 100],
    ["Pantoprazole 40", "Pantoprazole", "TABLET", "40 mg", "Alkem", "Antacid / PPI", 4.5, 250],
    ["Clopidogrel 75", "Clopidogrel", "TABLET", "75 mg", "Dr. Reddy's", "Antiplatelet", 5.4, 150],
    ["Aspirin 75", "Acetylsalicylic acid", "TABLET", "75 mg", "Bayer", "Antiplatelet", 0.9, 200],
    ["Telmisartan 40", "Telmisartan", "TABLET", "40 mg", "Glenmark", "Antihypertensive", 5.2, 200],
    ["Cetirizine 10", "Cetirizine", "TABLET", "10 mg", "Dr. Reddy's", "Antihistamine", 1.4, 200],
    ["Salbutamol Syrup", "Salbutamol", "SYRUP", "2 mg/5 mL", "Cipla", "Bronchodilator", 48, 40],
    ["Cough Syrup DX", "Dextromethorphan", "SYRUP", "10 mg/5 mL", "Pfizer", "Antitussive", 92, 40],
    ["Ceftriaxone 1g", "Ceftriaxone", "INJECTION", "1 g", "Lupin", "Antibiotic", 58, 60],
    [
      "Insulin Glargine",
      "Insulin glargine",
      "INJECTION",
      "100 IU/mL",
      "Biocon",
      "Antidiabetic",
      640,
      20,
    ],
    ["Ondansetron 4", "Ondansetron", "TABLET", "4 mg", "Sun Pharma", "Antiemetic", 3.6, 150],
    ["Mupirocin Ointment", "Mupirocin", "TOPICAL", "2% w/w", "GSK", "Topical antibiotic", 110, 30],
    ["Clotrimazole Cream", "Clotrimazole", "TOPICAL", "1% w/w", "Glenmark", "Antifungal", 75, 30],
    ["Levothyroxine 50", "Levothyroxine", "TABLET", "50 mcg", "Abbott", "Thyroid", 1.6, 200],
    ["Ibuprofen 400", "Ibuprofen", "TABLET", "400 mg", "Abbott", "NSAID", 1.5, 300],
    ["Metoprolol 50", "Metoprolol", "TABLET", "50 mg", "AstraZeneca", "Beta blocker", 4.1, 150],
    ["Vitamin D3 60K", "Cholecalciferol", "CAPSULE", "60000 IU", "Mankind", "Supplement", 28, 100],
    ["Diclofenac Gel", "Diclofenac", "TOPICAL", "1% w/w", "Novartis", "NSAID", 96, 30],
    ["Montelukast 10", "Montelukast", "TABLET", "10 mg", "Cipla", "Anti-asthmatic", 9.8, 120],
    ["Paracetamol Syrup", "Paracetamol", "SYRUP", "120 mg/5 mL", "GSK", "Analgesic", 32, 40],
    ["Zinc Syrup", "Zinc sulphate", "SYRUP", "20 mg/5 mL", "Mankind", "Supplement", 45, 30],
    [
      "Nitrofurantoin 100",
      "Nitrofurantoin",
      "CAPSULE",
      "100 mg",
      "Sun Pharma",
      "Antibiotic",
      6.5,
      100,
    ],
    [
      "Hydrocortisone Cream",
      "Hydrocortisone",
      "TOPICAL",
      "1% w/w",
      "Glenmark",
      "Topical steroid",
      55,
      30,
    ],
    ["Folic Acid 5", "Folic acid", "TABLET", "5 mg", "Abbott", "Supplement", 0.8, 200],
  ];
  // Sunrise (H2) stocks every third medicine plus what its paediatric clinic prescribes.
  const h2Extra = ["Zinc Syrup"];
  const medicines: Medicine[] = [];
  medDefs.forEach(([name, generic, form, strength, mfr, cat, cost, reorder], i) => {
    for (const hosp of [H1, H2]) {
      if (hosp === H2 && i % 3 !== 0 && !h2Extra.includes(name)) continue;
      const batches: MedicineBatch[] = [];
      const nb = int(1, 3);
      for (let b = 0; b < nb; b++) {
        const mfg = subMonths(today, int(6, 20));
        let expiry = addDays(mfg, int(540, 900));
        // Engineered edge cases for the demo
        if (i === 4 && b === 0) expiry = subDays(today, 12); // expired batch
        if (i === 13 && b === 0) expiry = subDays(today, 3); // expired
        if ((i === 6 || i === 15 || i === 20) && b === 0) expiry = addDays(today, int(5, 26)); // expiring soon
        const qtyBase = form === "TABLET" || form === "CAPSULE" ? int(80, 600) : int(8, 60);
        batches.push({
          id: id("bat"),
          batchNumber: `${generic.slice(0, 3).toUpperCase()}${format(mfg, "yyMM")}${int(10, 99)}`,
          manufacturingDate: day(mfg),
          expiryDate: day(expiry),
          quantity: qtyBase,
          unitCost: cost,
          mrp: Math.round(cost * 1.35 * 100) / 100,
          quarantined: false,
          receivedAt: iso(addDays(mfg, 20)),
        });
      }
      // Low-stock edge cases
      if (i === 7 || i === 14 || i === 11 || i === 22)
        batches.forEach((b) => (b.quantity = Math.max(2, Math.floor(reorder / (nb * 4)))));
      medicines.push({
        id: hosp === H1 ? `med_${i}` : `med_s_${i}`,
        hospitalId: hosp,
        name,
        genericName: generic,
        form,
        strength,
        manufacturer: mfr,
        category: cat,
        unit:
          form === "SYRUP"
            ? "bottle"
            : form === "INJECTION"
              ? "vial"
              : form === "TOPICAL"
                ? "tube"
                : form === "CAPSULE"
                  ? "capsule"
                  : "tablet",
        reorderLevel: reorder,
        batches,
        totalStock: 0,
        isLowStock: false,
      });
    }
  });

  /* ───────────── Wards & beds ───────────── */
  const wards: Ward[] = [];
  const wardDefs: [string, string, Ward["type"], number, number][] = [
    ["Ward 3A — Cardiac", "dep_card", "GENERAL", 12, 2500],
    ["CCU", "dep_card", "ICU", 6, 9500],
    ["Ward 2B — Medicine", "dep_gmed", "GENERAL", 16, 2000],
    ["Ward 4A — Ortho", "dep_orth", "SEMI_PRIVATE", 10, 3500],
    ["Paediatric Ward", "dep_paed", "PAEDIATRIC", 10, 2200],
    ["Maternity Suite", "dep_obgy", "MATERNITY", 8, 4500],
    ["Private Rooms — 5th Floor", "dep_obgy", "PRIVATE", 6, 6500],
  ];
  const inpatients = h1Patients.slice(10, 34);
  let ip = 0;
  wardDefs.forEach(([name, dept, type, n, rate]) => {
    const dep = departments.find((d) => d.id === dept)!;
    wards.push({
      id: id("wrd"),
      hospitalId: H1,
      departmentId: dept,
      departmentName: dep.name,
      name,
      floor: dep.floor,
      type,
      dailyRate: rate,
      beds: Array.from({ length: n }, (_, b) => {
        const r = rand();
        const status =
          r < 0.62 ? "OCCUPIED" : r < 0.8 ? "AVAILABLE" : r < 0.92 ? "CLEANING" : "MAINTENANCE";
        const patient =
          status === "OCCUPIED" && ip < inpatients.length ? inpatients[ip++] : undefined;
        return {
          id: id("bed"),
          number: `${bedPrefix(name)}-${(b + 1).toString().padStart(2, "0")}`,
          status: patient ? "OCCUPIED" : status === "OCCUPIED" ? "AVAILABLE" : status,
          patientId: patient?.id,
          patientName: patient ? `${patient.firstName} ${patient.lastName}` : undefined,
          admittedAt: patient ? iso(subDays(now, int(0, 6))) : undefined,
        };
      }),
    });
  });

  /* ───────────── Appointments + EMR + prescriptions + lab + invoices ───────────── */
  const appointments: Appointment[] = [];
  const medicalRecords: MedicalRecord[] = [];
  const prescriptions: Prescription[] = [];
  const labOrders: LabOrder[] = [];
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const counters: Record<string, number> = {
    invoice: 5000,
    prescription: 3000,
    lab: 7000,
    claim: 900,
  };

  /**
   * Clinical scenarios per department. Reason, diagnosis (ICD-10), tests, medicines and
   * plan always belong to the same scenario so the demo chart reads like a real visit.
   */
  type PrescriptionFreq = "OD" | "BD" | "TDS" | "QID" | "SOS";
  type RxLine = [
    medicine: string,
    dosage: string,
    freq: PrescriptionFreq,
    days: number,
    instr: string,
  ];
  interface Scenario {
    reason: string;
    dx: string;
    icd: string;
    tests: string[];
    rx: RxLine[];
    plan: string;
    instructions: string;
  }
  const complaints: Record<string, Scenario[]> = {
    dep_card: [
      {
        reason: "Chest discomfort on exertion",
        dx: "Other forms of angina pectoris",
        icd: "I20.8",
        tests: ["lt_lipid", "lt_trop"],
        rx: [
          ["Aspirin 75", "75 mg", "OD", 30, "Take after food"],
          ["Atorvastatin 20", "20 mg", "OD", 30, "Take at bedtime"],
          ["Metoprolol 50", "50 mg", "BD", 30, "Do not stop suddenly"],
        ],
        plan: "Antiplatelet, statin and beta blocker started. ECG and treadmill test advised.",
        instructions:
          "Avoid heavy exertion. Go to emergency if chest pain lasts more than 10 minutes.",
      },
      {
        reason: "Palpitations for 2 weeks",
        dx: "Supraventricular tachycardia",
        icd: "I47.1",
        tests: ["lt_tsh", "lt_kft"],
        rx: [["Metoprolol 50", "50 mg", "BD", 30, "Do not stop suddenly"]],
        plan: "Beta blocker for rate control. 24-hour Holter monitoring advised.",
        instructions: "Avoid caffeine and energy drinks. Return if fainting or chest pain.",
      },
      {
        reason: "Follow-up for hypertension",
        dx: "Essential (primary) hypertension",
        icd: "I10",
        tests: ["lt_kft", "lt_lipid"],
        rx: [
          ["Amlodipine 5", "5 mg", "OD", 30, "Take in the morning"],
          ["Telmisartan 40", "40 mg", "OD", 30, "Take in the morning"],
        ],
        plan: "Continue antihypertensives. Home BP log twice daily.",
        instructions: "Low-salt diet and 30 minutes of brisk walking daily. Review in 4 weeks.",
      },
      {
        reason: "Breathlessness on climbing stairs",
        dx: "Heart failure, unspecified",
        icd: "I50.9",
        tests: ["lt_cbc", "lt_kft"],
        rx: [
          ["Metoprolol 50", "50 mg", "BD", 30, "Do not stop suddenly"],
          ["Telmisartan 40", "40 mg", "OD", 30, "Take in the morning"],
        ],
        plan: "Heart failure medicines started. Echocardiogram advised.",
        instructions: "Limit salt and fluids. Weigh daily; report a gain of 2 kg in 3 days.",
      },
    ],
    dep_gmed: [
      {
        reason: "Fever with body ache for 3 days",
        dx: "Viral infection, unspecified",
        icd: "B34.9",
        tests: ["lt_cbc", "lt_crp"],
        rx: [["Paracetamol 650", "650 mg", "TDS", 3, "Take after food"]],
        plan: "Symptomatic treatment. Review with blood reports if fever continues.",
        instructions: "Drink plenty of fluids and rest. Return if fever lasts beyond 3 days.",
      },
      {
        reason: "Increased thirst and urination",
        dx: "Type 2 diabetes mellitus without complications",
        icd: "E11.9",
        tests: ["lt_hba1c", "lt_fbs"],
        rx: [["Metformin 500", "500 mg", "BD", 30, "Take with meals"]],
        plan: "Metformin started. Diet counselling. Repeat HbA1c in 3 months.",
        instructions: "Avoid sugar and sweet drinks. Walk 30 minutes daily.",
      },
      {
        reason: "Fatigue and weight gain",
        dx: "Hypothyroidism, unspecified",
        icd: "E03.9",
        tests: ["lt_tsh"],
        rx: [
          ["Levothyroxine 50", "50 mcg", "OD", 30, "Empty stomach, 30 minutes before breakfast"],
        ],
        plan: "Thyroid replacement started. Repeat TSH in 6 weeks.",
        instructions: "Take the tablet at the same time every day.",
      },
      {
        reason: "Burning sensation while passing urine",
        dx: "Urinary tract infection, site not specified",
        icd: "N39.0",
        tests: ["lt_urine", "lt_cbc"],
        rx: [["Nitrofurantoin 100", "100 mg", "BD", 5, "Take with food. Complete the full course"]],
        plan: "Oral antibiotic for 5 days. Urine culture if symptoms persist.",
        instructions: "Drink 2–3 litres of water daily.",
      },
    ],
    dep_orth: [
      {
        reason: "Right knee pain for a month",
        dx: "Unilateral primary osteoarthritis of knee",
        icd: "M17.1",
        tests: ["lt_crp"],
        rx: [
          ["Diclofenac Gel", "Apply thin layer", "TDS", 14, "External use only"],
          ["Paracetamol 650", "650 mg", "SOS", 10, "For pain. Maximum 4 tablets a day"],
        ],
        plan: "Pain relief and quadriceps strengthening exercises. Knee X-ray advised.",
        instructions: "Avoid squatting and climbing stairs often. Physiotherapy referral given.",
      },
      {
        reason: "Low back pain after lifting",
        dx: "Low back pain",
        icd: "M54.5",
        tests: [],
        rx: [
          ["Ibuprofen 400", "400 mg", "BD", 5, "Take after food"],
          ["Diclofenac Gel", "Apply thin layer", "TDS", 7, "External use only"],
        ],
        plan: "Pain relief and back exercises. Review in 2 weeks.",
        instructions: "Avoid lifting heavy weights. Use a firm mattress.",
      },
    ],
    dep_paed: [
      {
        reason: "Cough, cold and fever",
        dx: "Acute upper respiratory infection, unspecified",
        icd: "J06.9",
        tests: ["lt_cbc"],
        rx: [
          [
            "Paracetamol Syrup",
            "5 mL",
            "SOS",
            3,
            "Only if fever above 100°F. Maximum 4 doses a day",
          ],
        ],
        plan: "Symptomatic treatment. Saline nasal drops.",
        instructions:
          "Give plenty of fluids. Return if breathing is fast or the child stops feeding.",
      },
      {
        reason: "Routine growth review",
        dx: "Routine child health examination",
        icd: "Z00.1",
        tests: [],
        rx: [],
        plan: "Growth and development normal for age. Immunisation reviewed.",
        instructions: "Next routine check-up in 6 months.",
      },
    ],
    dep_obgy: [
      {
        reason: "Antenatal check-up",
        dx: "Supervision of normal pregnancy, unspecified",
        icd: "Z34.9",
        tests: ["lt_cbc", "lt_urine"],
        rx: [["Folic Acid 5", "5 mg", "OD", 30, "Take after food"]],
        plan: "Pregnancy progressing normally. Folic acid continued. Ultrasound scheduled.",
        instructions: "Balanced diet and rest. Report bleeding or reduced baby movements at once.",
      },
    ],
    dep_derm: [
      {
        reason: "Itchy rash on forearms",
        dx: "Allergic contact dermatitis, unspecified cause",
        icd: "L23.9",
        tests: [],
        rx: [
          [
            "Hydrocortisone Cream",
            "Apply thin layer",
            "BD",
            7,
            "On the rash only. Not on the face",
          ],
          ["Cetirizine 10", "10 mg", "OD", 7, "Take at night. May cause drowsiness"],
        ],
        plan: "Topical steroid and antihistamine. Identify and avoid the trigger.",
        instructions: "Avoid contact with detergents and new cosmetics.",
      },
    ],
    dep_neur: [
      {
        reason: "Recurrent headaches",
        dx: "Migraine without aura",
        icd: "G43.0",
        tests: [],
        rx: [
          [
            "Ibuprofen 400",
            "400 mg",
            "SOS",
            10,
            "At the start of a headache. Maximum 3 tablets a day",
          ],
          ["Ondansetron 4", "4 mg", "SOS", 5, "For nausea"],
        ],
        plan: "Medicine at headache onset. Headache diary for 4 weeks.",
        instructions: "Regular sleep and meals. Avoid known triggers.",
      },
    ],
    dep_ent: [
      {
        reason: "Ear pain and blocked ear",
        dx: "Otitis media, unspecified",
        icd: "H66.9",
        tests: ["lt_cbc"],
        rx: [
          ["Amoxicillin 500", "500 mg", "TDS", 7, "Complete the full course"],
          ["Paracetamol 650", "650 mg", "SOS", 5, "For pain or fever"],
        ],
        plan: "Oral antibiotic and pain relief. Review in 1 week.",
        instructions: "Keep the ear dry. Do not put anything inside the ear.",
      },
    ],
    dep_s_gmed: [
      {
        reason: "Fever and sore throat",
        dx: "Acute pharyngitis, unspecified",
        icd: "J02.9",
        tests: ["lt_cbc"],
        rx: [["Paracetamol 650", "650 mg", "TDS", 3, "Take after food"]],
        plan: "Symptomatic treatment. Warm saline gargles.",
        instructions: "Drink warm fluids. Return if fever lasts beyond 3 days.",
      },
    ],
    dep_s_paed: [
      {
        reason: "Loose stools",
        dx: "Infectious gastroenteritis and colitis, unspecified",
        icd: "A09",
        tests: [],
        rx: [["Zinc Syrup", "5 mL", "OD", 14, "Continue for 14 days"]],
        plan: "Oral rehydration solution after every loose stool. Zinc for 14 days.",
        instructions: "Continue feeding. Return if the child is drowsy or not passing urine.",
      },
    ],
  };
  const scenarioFor = (deptId: string, reason?: string) => {
    const pool = complaints[deptId] ?? complaints.dep_gmed!;
    return pool.find((c) => c.reason === reason) ?? pick(pool);
  };
  const medicineByName = (hospitalId: string, name: string) =>
    medicines.find((m) => m.hospitalId === hospitalId && m.name === name);
  // Medicines a patient must not get, by recorded allergy (with the replacement to use).
  const allergyConflicts: Record<string, { generics: string[]; instead: RxLine }> = {
    Penicillin: {
      generics: ["Amoxicillin"],
      instead: ["Azithromycin 500", "500 mg", "OD", 3, "Complete the full course"],
    },
    NSAIDs: {
      generics: ["Ibuprofen", "Diclofenac", "Acetylsalicylic acid"],
      instead: ["Paracetamol 650", "650 mg", "SOS", 5, "For pain. Maximum 4 tablets a day"],
    },
  };
  // Long-term medicines that match each chronic condition.
  const chronicMedication: Record<string, string> = {
    Hypertension: "Amlodipine 5 mg OD",
    "Type 2 diabetes": "Metformin 500 mg BD",
    Asthma: "Salbutamol inhaler SOS",
    Hypothyroidism: "Levothyroxine 50 mcg OD",
    Dyslipidaemia: "Atorvastatin 20 mg OD",
  };

  const makeLabValues = (test: LabTest, abnormal: boolean) =>
    test.parameters.map((p) => {
      let base: number;
      if (p.refLow !== undefined && p.refHigh !== undefined)
        base = p.refLow + (p.refHigh - p.refLow) * (0.2 + rand() * 0.6);
      else if (p.refHigh !== undefined) base = p.refHigh * (0.55 + rand() * 0.35);
      else base = (p.refLow ?? 1) * (1.1 + rand() * 0.5);
      if (abnormal && rand() < 0.5)
        base =
          p.refHigh !== undefined
            ? p.refHigh * (1.08 + rand() * 0.25)
            : (p.refLow ?? 1) * (0.75 + rand() * 0.15);
      const decimals = base < 10 ? 2 : base < 100 ? 1 : 0;
      const value = base.toFixed(decimals);
      return {
        key: p.key,
        name: p.name,
        value,
        unit: p.unit,
        refLow: p.refLow,
        refHigh: p.refHigh,
        refText: p.refText,
        flag: flagLabValue(value, p),
      };
    });

  const statusFor = (start: Date): AppointmentStatus => {
    const r = rand();
    if (start < subDays(now, 0) && start.getTime() + 30 * 60000 < now.getTime()) {
      if (r < 0.82) return AppointmentStatus.COMPLETED;
      if (r < 0.92) return AppointmentStatus.NO_SHOW;
      return AppointmentStatus.CANCELLED;
    }
    if (start <= now && now.getTime() < start.getTime() + 30 * 60000)
      return AppointmentStatus.IN_PROGRESS;
    return r < 0.7
      ? AppointmentStatus.CONFIRMED
      : r < 0.95
        ? AppointmentStatus.PENDING
        : AppointmentStatus.CANCELLED;
  };

  const docName = (d: Doctor) => `Dr. ${d.firstName} ${d.lastName}`;
  const patName = (p: Patient) => `${p.firstName} ${p.lastName}`;

  const createEncounter = (
    appt: Appointment,
    doctor: Doctor,
    patient: Patient,
    deptName: string,
    forceAbnormal = false,
  ) => {
    const scenario = scenarioFor(appt.departmentId, appt.reason);
    const { reason: complaint, dx, icd, tests } = scenario;
    const ageYears =
      (today.getTime() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 86_400_000);
    const child = ageYears < 16;
    // Children get height, weight and vitals that fit their age.
    const heightCm = child ? Math.round(75 + ageYears * 6 + int(-4, 4)) : int(150, 182);
    const weightKg = child ? Math.round(9 + ageYears * 2.6 + int(-2, 2)) : int(48, 92);
    const vitals = {
      bpSystolic: child ? int(92, 110) : int(110, 158),
      bpDiastolic: child ? int(56, 70) : int(70, 96),
      pulse: child ? int(80, 112) : int(62, 100),
      temperature: Math.round((36.4 + rand() * 1.8) * 10) / 10,
      spo2: int(95, 99),
      respiratoryRate: child ? int(18, 26) : int(14, 20),
      heightCm,
      weightKg,
      bmi: calculateBmi(heightCm, weightKg),
    };
    const record: MedicalRecord = {
      id: id("emr"),
      hospitalId: appt.hospitalId,
      appointmentId: appt.id,
      patientId: patient.id,
      doctorId: doctor.id,
      doctorName: docName(doctor),
      departmentName: deptName,
      createdAt: appt.startTime,
      vitals,
      chiefComplaint: complaint,
      symptoms: complaint.split(/ (?:and|with) /i).map((s) => s.trim()),
      diagnoses: [{ type: "CONFIRMED", description: dx, icd10Code: icd }],
      treatmentPlan: scenario.plan,
      instructions: scenario.instructions,
      allergies: patient.allergies.map((a) => ({
        substance: a,
        reaction: "Rash",
        severity: "MODERATE" as const,
      })),
      medicationHistory: patient.chronicConditions
        .map((c) => chronicMedication[c])
        .filter((m): m is string => !!m),
      vaccinations:
        rand() < 0.3
          ? [
              {
                date: day(subMonths(today, int(2, 18))),
                vaccine: "Influenza (quadrivalent)",
                batchNumber: `FLU${int(1000, 9999)}`,
                nextDueDate: day(addMonthsSafe(today, int(1, 8))),
              },
            ]
          : [],
      familyHistory: {
        diabetes: rand() < 0.4,
        hypertension: rand() < 0.45,
        cancer: rand() < 0.1,
        cardiac: rand() < 0.2,
      },
      attachments: [],
      addenda: [],
      labOrderIds: [],
    };
    medicalRecords.push(record);
    appt.medicalRecordId = record.id;

    // Prescription
    // Never prescribe a medicine the patient is allergic to — use the listed alternative.
    const rxItems = scenario.rx
      .map((line) => {
        const m = medicineByName(appt.hospitalId, line[0]);
        const conflict = patient.allergies
          .map((a) => allergyConflicts[a])
          .find((c) => c && m && c.generics.includes(m.genericName));
        return conflict ? conflict.instead : line;
      })
      .filter((line, i, all) => all.findIndex((x) => x[0] === line[0]) === i)
      .map((line) => ({ line, m: medicineByName(appt.hospitalId, line[0]) }))
      .filter((x): x is { line: RxLine; m: Medicine } => !!x.m);
    let rxTotal = 0;
    if (rxItems.length) {
      const items = rxItems.map(({ line: [, dosage, freq, days, instr], m }) => {
        const perDay = { OD: 1, BD: 2, TDS: 3, QID: 4, SOS: 1 }[freq];
        const quantity = m.form === "TABLET" || m.form === "CAPSULE" ? perDay * days : 1;
        rxTotal += quantity * (m.batches[0]?.mrp ?? 10);
        return {
          id: id("rxi"),
          medicineId: m.id,
          medicineName: `${m.name} (${m.strength})`,
          form: m.form,
          dosage,
          frequency: freq,
          durationDays: days,
          quantity,
          instructions: instr || undefined,
        };
      });
      const isRecent = new Date(appt.startTime) > subDays(now, 2);
      const rx: Prescription = {
        id: id("rx"),
        number: `RX-${++counters.prescription!}`,
        hospitalId: appt.hospitalId,
        medicalRecordId: record.id,
        appointmentId: appt.id,
        patient: { id: patient.id, name: patName(patient), mrn: patient.mrn },
        doctor: {
          id: doctor.id,
          name: docName(doctor),
          specialisation: doctor.specialisation,
          registrationNumber: doctor.registrationNumber,
          signatureUrl: doctor.signatureUrl,
          qualification: doctor.qualification,
        },
        hospitalName: hospitals.find((h) => h.id === appt.hospitalId)!.name,
        diagnosisSummary: `${dx} (${icd})`,
        items,
        status: isRecent ? (rand() < 0.5 ? "ISSUED" : "VERIFIED") : "DISPENSED",
        createdAt: addMinutes(new Date(appt.startTime), 25).toISOString(),
      };
      if (rx.status === "DISPENSED") {
        rx.dispensedAt = addMinutes(new Date(appt.startTime), 70).toISOString();
        rx.items.forEach((it) => (it.dispensedQuantity = it.quantity));
      }
      if (rx.status !== "ISSUED")
        rx.verifiedAt = addMinutes(new Date(appt.startTime), 40).toISOString();
      prescriptions.push(rx);
      record.prescriptionId = rx.id;
    }

    // Lab order
    let labTotal = 0;
    if (tests.length && (rand() < 0.65 || forceAbnormal)) {
      const ordered = tests.map((t) => labTests.find((x) => x.id === t)!);
      labTotal = ordered.reduce((s, t) => s + t.price, 0);
      const ageH = (now.getTime() - new Date(appt.startTime).getTime()) / 3_600_000;
      const status: LabOrder["status"] =
        ageH > 30
          ? "APPROVED"
          : ageH > 6
            ? pick(["RESULT_UPLOADED", "APPROVED", "PROCESSING"] as const)
            : ageH > 1
              ? pick(["SAMPLE_COLLECTED", "ORDERED", "RESULT_UPLOADED"] as const)
              : "ORDERED";
      const created = addMinutes(new Date(appt.startTime), 20);
      const timeline: LabOrder["timeline"] = [
        { status: "ORDERED", at: created.toISOString(), by: docName(doctor) },
      ];
      const steps: LabOrder["status"][] = [
        "SAMPLE_COLLECTED",
        "PROCESSING",
        "RESULT_UPLOADED",
        "APPROVED",
      ];
      const by = {
        SAMPLE_COLLECTED: "Sneha Pillai",
        PROCESSING: "Divya Rao",
        RESULT_UPLOADED: "Divya Rao",
        APPROVED: "Imran Sheikh",
        ORDERED: "",
        REJECTED: "",
      };
      for (let s = 0; s < steps.length; s++) {
        timeline.push({
          status: steps[s]!,
          at: addMinutes(created, 30 + s * 90).toISOString(),
          by: by[steps[s]!],
        });
        if (steps[s] === status) break;
      }
      const hasResults = status === "RESULT_UPLOADED" || status === "APPROVED";
      const abnormal = forceAbnormal || rand() < 0.4;
      const order: LabOrder = {
        id: id("lab"),
        number: `LAB-${++counters.lab!}`,
        hospitalId: appt.hospitalId,
        medicalRecordId: record.id,
        patient: { id: patient.id, name: patName(patient), mrn: patient.mrn },
        doctor: { id: doctor.id, name: docName(doctor) },
        tests: ordered.map((t) => ({
          id: t.id,
          code: t.code,
          name: t.name,
          sampleType: t.sampleType,
        })),
        priority: rand() < 0.15 ? "URGENT" : "ROUTINE",
        status,
        clinicalNotes: `${complaint}. Rule out ${dx.toLowerCase()}.`,
        results: hasResults
          ? ordered.map((t) => ({
              testId: t.id,
              testName: t.name,
              values: makeLabValues(t, abnormal),
            }))
          : undefined,
        technicianRemarks: hasResults ? "Sample adequate. Values verified on re-run." : undefined,
        reviewRemarks: status === "APPROVED" ? "Reviewed and approved." : undefined,
        timeline,
        createdAt: created.toISOString(),
        updatedAt: timeline[timeline.length - 1]!.at,
      };
      labOrders.push(order);
      record.labOrderIds.push(order.id);
    }

    // Invoice
    const items: InvoiceItem[] = [
      {
        id: id("ini"),
        category: "CONSULTATION",
        description: `Consultation — ${docName(doctor)}`,
        quantity: 1,
        unitPrice: doctor.consultationFee,
        amount: doctor.consultationFee,
      },
    ];
    if (labTotal) {
      const lo = labOrders[labOrders.length - 1]!;
      lo.tests.forEach((t) => {
        const price = labTests.find((x) => x.id === t.id)!.price;
        items.push({
          id: id("ini"),
          category: "LAB",
          description: `${t.name} (${t.code})`,
          quantity: 1,
          unitPrice: price,
          amount: price,
        });
      });
    }
    if (rxTotal)
      items.push({
        id: id("ini"),
        category: "PHARMACY",
        description: "Pharmacy — dispensed medicines",
        quantity: 1,
        unitPrice: Math.round(rxTotal),
        amount: Math.round(rxTotal),
      });
    const taxRate = appt.hospitalId === H1 ? 5 : 0;
    const totals = calculateInvoiceTotals(items, taxRate);
    const isToday = new Date(appt.startTime) >= today;
    const ageDays = (now.getTime() - new Date(appt.startTime).getTime()) / 86_400_000;
    const status: Invoice["status"] = isToday
      ? rand() < 0.55
        ? "PAID"
        : "DRAFT"
      : ageDays < 4 && rand() < 0.55
        ? "FINALISED"
        : rand() < 0.08
          ? "PARTIALLY_PAID"
          : "PAID";
    const invId = id("inv");
    const invNumber = `INV-${appt.hospitalId === H1 ? "CC" : "SF"}-${++counters.invoice!}`;
    const inv: Invoice = {
      id: invId,
      number: invNumber,
      hospitalId: appt.hospitalId,
      appointmentId: appt.id,
      patient: { id: patient.id, name: patName(patient), mrn: patient.mrn },
      doctorName: docName(doctor),
      status,
      items,
      ...totals,
      taxRate,
      amountPaid: 0,
      balance: totals.total,
      payments: [],
      createdAt: appt.startTime,
      finalisedAt:
        status !== "DRAFT" ? addMinutes(new Date(appt.startTime), 90).toISOString() : undefined,
      dueDate: day(addDays(new Date(appt.startTime), 7)),
    };
    if (status === "PAID" || status === "PARTIALLY_PAID") {
      const method = pick([
        "STRIPE_CARD",
        "RAZORPAY_UPI",
        "CASH",
        "RAZORPAY_UPI",
        "CASH",
        "RAZORPAY_NETBANKING",
      ] as const);
      const amount = status === "PAID" ? totals.total : Math.round(totals.total * 0.5);
      const pay: Payment = {
        id: id("pay"),
        invoiceId: invId,
        invoiceNumber: invNumber,
        patientName: patName(patient),
        amount,
        method,
        status: "SUCCEEDED",
        gatewayReference:
          method === "CASH"
            ? undefined
            : method === "STRIPE_CARD"
              ? `pi_3P${int(100000, 999999)}`
              : `pay_N${int(1000000, 9999999)}`,
        reconciled: ageDays > 3,
        createdAt: new Date(
          Math.min(addMinutes(new Date(appt.startTime), 110).getTime(), now.getTime() - 5 * 60000),
        ).toISOString(),
      };
      payments.push(pay);
      inv.payments = [pay];
      inv.amountPaid = amount;
      inv.balance = Math.round((totals.total - amount) * 100) / 100;
      if (status === "PAID") inv.paidAt = pay.createdAt;
    }
    invoices.push(inv);
    appt.invoiceId = inv.id;
  };

  function addMonthsSafe(d: Date, months: number) {
    const x = new Date(d);
    x.setMonth(x.getMonth() + months);
    return x;
  }

  const slotsPerBlock = [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 15, 15.5, 16, 16.5, 17, 17.5];
  for (let offset = -12; offset <= 8; offset++) {
    const d = addDays(today, offset);
    const dow = d.getDay();
    if (dow === 0) continue;
    doctors.forEach((doctor) => {
      const schedule = schedules.find((s) => s.doctorId === doctor.id)!;
      if (!schedule.days[dow]!.enabled) return;
      const pool = doctor.hospitalId === H1 ? h1Patients : h2Patients;
      const isMain = doctor.id === "doc_mehta";
      const count = isMain
        ? offset === 0
          ? 8
          : int(3, 6)
        : doctor.hospitalId === H1
          ? int(1, 4)
          : int(1, 3);
      const usable = slotsPerBlock.filter((h) => dow !== 6 || h < 13);
      const chosen = [...usable]
        .sort(() => rand() - 0.5)
        .slice(0, count)
        .sort((a, b) => a - b);
      chosen.forEach((h) => {
        const start = at(d, Math.floor(h), h % 1 ? 30 : 0);
        const end = addMinutes(start, 30);
        const age = (p: Patient) =>
          (today.getTime() - new Date(p.dateOfBirth).getTime()) / (365.25 * 86_400_000);
        const deptId = doctor.departmentIds[0]!;
        const eligible = pool.filter(
          (p) =>
            p.id !== arjun.id &&
            (deptId.includes("obgy")
              ? p.gender === "FEMALE" && age(p) > 18 && age(p) < 45
              : true) &&
            (deptId.includes("paed") ? age(p) < 16 : deptId.includes("obgy") ? true : age(p) >= 16),
        );
        let patient = pick(eligible.length ? eligible : pool);
        if (isMain && offset === 0 && h === chosen[Math.min(1, chosen.length - 1)]) patient = arjun;
        if (appointments.some((a) => a.patientId === patient.id && a.startTime === iso(start)))
          return;
        const dept = departments.find((x) => x.id === doctor.departmentIds[0])!;
        const status = statusFor(start);
        const type = rand() < 0.25 ? "FOLLOW_UP" : "CONSULTATION";
        const appt: Appointment = {
          id: id("apt"),
          hospitalId: doctor.hospitalId,
          patientId: patient.id,
          doctorId: doctor.id,
          departmentId: dept.id,
          startTime: iso(start),
          endTime: iso(end),
          status,
          type,
          isEmergency: false,
          reason: scenarioFor(dept.id).reason,
          patient: { id: patient.id, name: patName(patient), mrn: patient.mrn },
          doctor: { id: doctor.id, name: docName(doctor), specialisation: doctor.specialisation },
          department: { id: dept.id, name: dept.name },
          createdAt: iso(subDays(start, int(1, 6))),
          updatedAt: iso(subDays(start, 0)),
          version: 1,
        };
        appointments.push(appt);
        if (status === AppointmentStatus.COMPLETED)
          createEncounter(appt, doctor, patient, dept.name);
        if (status === AppointmentStatus.IN_PROGRESS && rand() < 0.3)
          createEncounter(appt, doctor, patient, dept.name);
      });
    });
  }

  // Arjun — rich history for the patient portal
  const mehta = doctors[0]!;
  const card = departments.find((d) => d.id === "dep_card")!;
  [42, 21, 6].forEach((ago, idx) => {
    const start = at(subDays(today, ago), 10, 30);
    if (start.getDay() === 0) start.setDate(start.getDate() + 1);
    const appt: Appointment = {
      id: id("apt"),
      hospitalId: H1,
      patientId: arjun.id,
      doctorId: mehta.id,
      departmentId: card.id,
      startTime: iso(start),
      endTime: iso(addMinutes(start, 30)),
      status: AppointmentStatus.COMPLETED,
      type: idx === 0 ? "CONSULTATION" : "FOLLOW_UP",
      isEmergency: false,
      reason: idx === 0 ? "Chest discomfort on exertion" : "Follow-up for hypertension",
      patient: { id: arjun.id, name: "Arjun Nair", mrn: arjun.mrn },
      doctor: { id: mehta.id, name: docName(mehta), specialisation: mehta.specialisation },
      department: { id: card.id, name: card.name },
      createdAt: iso(subDays(start, 3)),
      updatedAt: iso(start),
      version: 3,
    };
    appointments.push(appt);
    createEncounter(appt, mehta, arjun, card.name, true);
  });
  // ensure Arjun has one unpaid invoice (for the "pay invoice" E2E journey)
  const arjunInvoices = invoices.filter((i) => i.patient.id === arjun.id);
  const unpaid =
    arjunInvoices.find((i) => i.status === "FINALISED") ?? arjunInvoices[arjunInvoices.length - 1];
  if (unpaid) {
    unpaid.status = "FINALISED";
    unpaid.payments = [];
    unpaid.amountPaid = 0;
    unpaid.balance = unpaid.total;
    unpaid.paidAt = undefined;
    unpaid.finalisedAt = unpaid.finalisedAt ?? iso(subDays(now, 1));
    for (let i = payments.length - 1; i >= 0; i--)
      if (payments[i]!.invoiceId === unpaid.id) payments.splice(i, 1);
  }
  // upcoming appointment for Arjun
  {
    let start = at(addDays(today, 3), 11, 0);
    if (start.getDay() === 0) start = addDays(start, 1);
    appointments.push({
      id: id("apt"),
      hospitalId: H1,
      patientId: arjun.id,
      doctorId: mehta.id,
      departmentId: card.id,
      startTime: iso(start),
      endTime: iso(addMinutes(start, 30)),
      status: AppointmentStatus.CONFIRMED,
      type: "FOLLOW_UP",
      isEmergency: false,
      reason: "Review lipid profile and ECG",
      patient: { id: arjun.id, name: "Arjun Nair", mrn: arjun.mrn },
      doctor: { id: mehta.id, name: docName(mehta), specialisation: mehta.specialisation },
      department: { id: card.id, name: card.name },
      createdAt: iso(subDays(now, 2)),
      updatedAt: iso(subDays(now, 2)),
      version: 2,
    });
  }

  // Emergency appointment today
  {
    const p = h1Patients[5]!;
    const start = new Date(Math.max(at(today, 9).getTime(), now.getTime() - 40 * 60000));
    appointments.push({
      id: id("apt"),
      hospitalId: H1,
      patientId: p.id,
      doctorId: mehta.id,
      departmentId: card.id,
      startTime: iso(start),
      endTime: iso(addMinutes(start, 30)),
      status: AppointmentStatus.CONFIRMED,
      type: "EMERGENCY",
      isEmergency: true,
      reason: "Acute chest pain radiating to left arm",
      patient: { id: p.id, name: patName(p), mrn: p.mrn },
      doctor: { id: mehta.id, name: docName(mehta), specialisation: mehta.specialisation },
      department: { id: card.id, name: card.name },
      createdAt: iso(start),
      updatedAt: iso(start),
      version: 1,
    });
  }

  appointments.sort((a, b) => a.startTime.localeCompare(b.startTime));
  patients.forEach((p) => {
    const last = appointments
      .filter((a) => a.patientId === p.id && a.status === AppointmentStatus.COMPLETED)
      .pop();
    if (last) p.lastVisitAt = last.startTime;
  });

  /* ───────────── Claims ───────────── */
  const claims: InsuranceClaim[] = invoices
    .filter((i) => i.hospitalId === H1 && i.total > 1500)
    .slice(0, 9)
    .map((inv, k) => {
      const pat = patients.find((p) => p.id === inv.patient.id)!;
      const status = (
        [
          "SUBMITTED",
          "UNDER_REVIEW",
          "APPROVED",
          "SETTLED",
          "REJECTED",
          "UNDER_REVIEW",
          "SUBMITTED",
          "APPROVED",
          "SETTLED",
        ] as const
      )[k]!;
      const c: InsuranceClaim = {
        id: id("clm"),
        number: `CLM-${++counters.claim!}`,
        hospitalId: H1,
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        patient: inv.patient,
        tpaName: pick(["MediAssist TPA", "Paramount Health", "Vidal Health TPA", "FHPL"]),
        insurer: pat.insurance?.provider ?? "Star Health",
        policyNumber: pat.insurance?.policyNumber ?? `POL${int(1000000, 9999999)}`,
        claimAmount: inv.total,
        approvedAmount:
          status === "APPROVED" || status === "SETTLED" ? Math.round(inv.total * 0.9) : undefined,
        status,
        submittedAt: inv.createdAt,
        updatedAt: iso(addDays(new Date(inv.createdAt), 2)),
        remarks: status === "REJECTED" ? "Pre-existing condition exclusion" : undefined,
      };
      inv.insuranceClaimId = c.id;
      return c;
    });

  /* ───────────── Nursing ───────────── */
  const vitals: VitalsEntry[] = [];
  const medicationAdministrations: MedicationAdministration[] = [];
  wards.forEach((w) =>
    w.beds
      .filter((b) => b.patientId)
      .forEach((b) => {
        for (let k = 0; k < 3; k++) {
          const t = subDays(now, 0);
          t.setHours(now.getHours() - k * 4 - 1);
          vitals.push({
            id: id("vit"),
            patientId: b.patientId!,
            patientName: b.patientName!,
            wardName: w.name,
            bedNumber: b.number,
            vitals: {
              bpSystolic: int(104, 168),
              bpDiastolic: int(64, 98),
              pulse: int(58, 118),
              temperature: Math.round((36.3 + rand() * 2.2) * 10) / 10,
              spo2: int(90, 99),
              respiratoryRate: int(12, 24),
            },
            recordedBy: k % 2 ? "Ravi Kumar" : "Priya Menon",
            recordedAt: t.toISOString(),
          });
        }
        if (rand() < 0.6) {
          medicationAdministrations.push({
            id: id("mar"),
            patientId: b.patientId!,
            patientName: b.patientName!,
            ...pick([
              { medicine: "Ceftriaxone 1 g", dose: "1 g", route: "IV" as const },
              { medicine: "Paracetamol 650 mg", dose: "650 mg", route: "ORAL" as const },
              { medicine: "Pantoprazole 40 mg", dose: "40 mg", route: "IV" as const },
              { medicine: "Insulin glargine", dose: "12 IU", route: "SC" as const },
              { medicine: "Ondansetron 4 mg", dose: "4 mg", route: "IV" as const },
            ]),
            administeredAt: iso(subDays(now, 0)),
            nurseName: "Priya Menon",
            notes: "Administered as per chart. No adverse reaction observed.",
          });
        }
      }),
  );

  /* ───────────── Billing config ───────────── */
  const billingConfigs: BillingConfig[] = [
    {
      hospitalId: H1,
      currency: "INR",
      taxRate: 5,
      invoicePrefix: "CC",
      paymentTermsDays: 7,
      enabledMethods: ["STRIPE_CARD", "RAZORPAY_UPI", "RAZORPAY_NETBANKING", "CASH"],
    },
    {
      hospitalId: H2,
      currency: "INR",
      taxRate: 0,
      invoicePrefix: "SF",
      paymentTermsDays: 0,
      enabledMethods: ["RAZORPAY_UPI", "CASH"],
    },
  ];

  /* ───────────── Notifications ───────────── */
  const notifications: AppNotification[] = [];
  // Channels per event exactly as in PRD §7.8.
  const channelsFor: Record<AppNotification["event"], AppNotification["channels"]> = {
    APPOINTMENT_CONFIRMED: ["EMAIL", "SMS", "IN_APP"],
    APPOINTMENT_REMINDER: ["EMAIL", "SMS"],
    LAB_REPORT_APPROVED: ["EMAIL", "IN_APP"],
    PRESCRIPTION_READY: ["SMS", "IN_APP"],
    INVOICE_GENERATED: ["EMAIL", "IN_APP"],
    PAYMENT_RECEIVED: ["EMAIL", "SMS"],
    LOW_STOCK_ALERT: ["EMAIL", "IN_APP"],
    EMERGENCY_APPOINTMENT: ["IN_APP", "SMS"],
  };
  const note = (
    userId: string,
    event: AppNotification["event"],
    title: string,
    body: string,
    minsAgo: number,
    link?: string,
    read = false,
  ) =>
    notifications.push({
      id: id("ntf"),
      userId,
      event,
      title,
      body,
      channels: channelsFor[event],
      link,
      read,
      createdAt: iso(new Date(now.getTime() - minsAgo * 60000)),
    });
  note(
    "usr_doc1",
    "EMERGENCY_APPOINTMENT",
    "Emergency appointment",
    `${h1Patients[5]!.firstName} ${h1Patients[5]!.lastName} — acute chest pain. Added to your queue.`,
    38,
    "/doctor/appointments",
  );
  note(
    "usr_doc1",
    "LAB_REPORT_APPROVED",
    "Lab report approved",
    "Lipid Profile for Arjun Nair has been approved.",
    180,
    "/doctor/lab-orders",
  );
  note(
    "usr_patient1",
    "LAB_REPORT_APPROVED",
    "Your lab report is ready",
    "Lipid Profile results are available to view and download.",
    175,
    "/portal/reports",
  );
  note(
    "usr_patient1",
    "INVOICE_GENERATED",
    "New invoice",
    "An invoice for your recent visit is ready for payment.",
    60 * 20,
    "/portal/invoices",
  );
  note(
    "usr_patient1",
    "APPOINTMENT_CONFIRMED",
    "Appointment confirmed",
    "Your follow-up with Dr. Rohan Mehta is confirmed.",
    60 * 48,
    "/portal/appointments",
    true,
  );
  note(
    "usr_pharm1",
    "LOW_STOCK_ALERT",
    "Low stock alert",
    "Clopidogrel 75 is below its reorder level.",
    95,
    "/pharmacy/inventory",
  );
  note(
    "usr_admin1",
    "LOW_STOCK_ALERT",
    "Low stock alert",
    "4 medicines are below reorder level.",
    92,
    "/admin",
  );

  /* ───────────── Audit log ───────────── */
  const auditLogs: AuditLog[] = [];
  // Each action is performed only by the roles allowed to do it.
  const actions: [AuditLog["action"], string, string, (u: MockUser) => boolean][] = [
    ["CREATE", "Appointment", "Booked appointment", (u) => u.role === Role.RECEPTIONIST],
    ["UPDATE", "Appointment", "Confirmed appointment", (u) => u.role === Role.RECEPTIONIST],
    ["CREATE", "MedicalRecord", "Created medical record", (u) => u.role === Role.DOCTOR],
    ["CREATE", "Prescription", "Issued prescription", (u) => u.role === Role.DOCTOR],
    ["UPDATE", "LabOrder", "Uploaded lab result", (u) => u.role === Role.LAB_TECHNICIAN],
    ["UPDATE", "LabOrder", "Approved lab report", (u) => !!u.isSeniorLabTech],
    [
      "CREATE",
      "Invoice",
      "Generated invoice",
      (u) => u.role === Role.RECEPTIONIST || u.role === Role.ACCOUNTANT,
    ],
    [
      "UPDATE",
      "Invoice",
      "Finalised invoice",
      (u) => u.role === Role.RECEPTIONIST || u.role === Role.ACCOUNTANT,
    ],
    ["UPDATE", "Medicine", "Dispensed medicines", (u) => u.role === Role.PHARMACIST],
    ["CREATE", "Patient", "Registered new patient", (u) => u.role === Role.RECEPTIONIST],
    ["LOGIN", "Session", "Signed in", () => true],
  ];
  // Activity for both hospitals so the platform-wide log shows where each entry came from.
  for (const [hospitalId, count] of [
    [H1, 60],
    [H2, 20],
  ] as const) {
    const actors = users.filter((u) => u.hospitalId === hospitalId && u.role !== Role.PATIENT);
    const possible = actions.filter(([, , , allowed]) => actors.some(allowed));
    for (let k = 0; k < count; k++) {
      const [action, entity, summary, allowed] = pick(possible);
      const actor = pick(actors.filter(allowed));
      auditLogs.push({
        id: id("aud"),
        hospitalId,
        userId: actor.id,
        userName: `${actor.firstName} ${actor.lastName}`,
        userRole: actor.role,
        action,
        entity,
        entityId: id(entity.slice(0, 3).toLowerCase()),
        summary,
        ip: `10.20.${int(1, 9)}.${int(2, 250)}`,
        timestamp: iso(new Date(now.getTime() - k * int(8, 40) * 60000)),
      });
    }
  }
  auditLogs.push({
    id: id("aud"),
    hospitalId: null,
    userId: "usr_super",
    userName: "Aisha Khan",
    userRole: Role.SUPER_ADMIN,
    action: "CREATE",
    entity: "Hospital",
    entityId: H3,
    summary: "Hospital onboarding started: Green Valley Diagnostics",
    ip: "10.0.0.4",
    timestamp: iso(subDays(now, 2)),
  });
  auditLogs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  hospitals.forEach((h) => {
    h.stats = {
      doctors: doctors.filter((d) => d.hospitalId === h.id).length,
      patients: patients.filter((p) => p.hospitalId === h.id).length,
      monthlyRevenue: invoices
        .filter((i) => i.hospitalId === h.id)
        .reduce((s, i) => s + i.amountPaid, 0),
    };
  });

  return {
    seededOn: day(today),
    counters,
    users,
    hospitals,
    departments,
    doctors,
    schedules,
    patients,
    appointments,
    medicalRecords,
    vitals,
    medicationAdministrations,
    wards,
    prescriptions,
    labTests,
    labOrders,
    medicines,
    invoices,
    payments,
    claims,
    billingConfigs,
    notifications,
    auditLogs,
    refreshTokens: [],
    otps: [],
  };
}
