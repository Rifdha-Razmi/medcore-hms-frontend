/**
 * In-browser mock of the MedCore NestJS API.
 *
 * It honours the same contract as the real backend (PRD §08): response envelopes,
 * error codes, pagination meta, JWT access tokens + rotating refresh tokens,
 * RBAC, tenant isolation, optimistic concurrency, FIFO dispensing and billing integrity.
 * Swap to the real API by setting NEXT_PUBLIC_USE_MOCK_API=false.
 */
import { formatCurrency } from "@/lib/format";
import { addDays, endOfDay, format, parseISO, startOfDay, subDays } from "date-fns";
import {
  AppointmentStatus,
  Role,
  type Appointment,
  type AppNotification,
  type AuditLog,
  type AuthUser,
  type Invoice,
  type LabOrder,
  type Medicine,
  type NotificationChannel,
  type NotificationEvent,
  type Payment,
  type SearchResult,
} from "@/types";
import { ROLE_PERMISSIONS } from "@/constants/roles";
import { APPOINTMENT_TRANSITIONS } from "@/constants/status";
import { calculateInvoiceTotals, lineAmount, roomStayCharge } from "@/lib/billing";
import { calculateBmi, flagLabValue } from "@/lib/clinical";
import {
  allocateFifo,
  DispenseError,
  EXPIRY_WARNING_DAYS,
  daysToExpiry,
  isExpired,
  totalDispensableStock,
} from "@/lib/pharmacy";
import { generateSlots, overlaps } from "@/lib/scheduling";
import { ICD10_CODES } from "./icd10";
import { loadDb, saveDb } from "./db";
import { mockBus } from "./realtime-bus";
import { DEMO_OTP, type MockDb, type MockUser } from "./seed";

export interface MockRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  headers: Record<string, string>;
}

export interface MockResponse {
  status: number;
  body: unknown;
}

interface Ctx {
  db: MockDb;
  params: Record<string, string>;
  query: URLSearchParams;
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  user: MockUser | null;
  now: Date;
}

class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const ACCESS_TTL_SECONDS = 15 * 60;
const RT_KEY = "medcore-mock-refresh-cookie";

/* ───────────────────────── helpers ───────────────────────── */

const ok = (data: unknown, message = "OK"): MockResponse => ({
  status: 200,
  body: { success: true, data, message },
});
const created = (data: unknown, message = "Created"): MockResponse => ({
  status: 201,
  body: { success: true, data, message },
});

function paged<T>(list: T[], q: URLSearchParams): MockResponse {
  const page = Math.max(1, Number(q.get("page") ?? 1));
  const limit = Math.min(100, Math.max(1, Number(q.get("limit") ?? 20)));
  const total = list.length;
  return {
    status: 200,
    body: {
      success: true,
      data: list.slice((page - 1) * limit, page * limit),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
  };
}

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const name = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName}`;
const like = (hay: string | undefined, needle: string) =>
  !!hay && hay.toLowerCase().includes(needle.toLowerCase());

function requireUser(ctx: Ctx): MockUser {
  if (!ctx.user) throw new HttpError(401, "UNAUTHORIZED", "Authentication required.");
  return ctx.user;
}

function requireRole(ctx: Ctx, ...roles: Role[]): MockUser {
  const u = requireUser(ctx);
  if (!roles.includes(u.role))
    throw new HttpError(403, "FORBIDDEN", "You do not have permission to perform this action.");
  return u;
}

/** Tenant isolation (PRD §03): every non-super-admin is scoped to their hospital. */
function scope<T extends { hospitalId: string | null }>(ctx: Ctx, list: T[]): T[] {
  const u = requireUser(ctx);
  if (u.role === Role.SUPER_ADMIN) return list;
  return list.filter((x) => x.hospitalId === u.hospitalId);
}

function findScoped<T extends { id: string; hospitalId: string | null }>(
  ctx: Ctx,
  list: T[],
  id: string,
  label: string,
): T {
  const item = list.find((x) => x.id === id);
  const u = requireUser(ctx);
  // Same 404 for "missing" and "other tenant" so record IDs cannot be probed.
  if (!item || (u.role !== Role.SUPER_ADMIN && item.hospitalId !== u.hospitalId)) {
    throw new HttpError(404, "NOT_FOUND", `${label} not found.`);
  }
  return item;
}

function patientIdForUser(ctx: Ctx): string | undefined {
  return ctx.db.patients.find((p) => p.userId === ctx.user?.id)?.id;
}
function doctorIdForUser(ctx: Ctx): string | undefined {
  return ctx.db.doctors.find((d) => d.userId === ctx.user?.id)?.id;
}

/** A patient can only ever see their own data. */
function assertPatientAccess(ctx: Ctx, patientId: string) {
  const u = requireUser(ctx);
  if (u.role === Role.PATIENT && patientIdForUser(ctx) !== patientId) {
    throw new HttpError(403, "FORBIDDEN", "You can only access your own records.");
  }
}

function audit(
  ctx: Ctx,
  action: AuditLog["action"],
  entity: string,
  entityId: string,
  summary: string,
) {
  const u = ctx.user;
  if (!u) return;
  ctx.db.auditLogs.unshift({
    id: uid("aud"),
    hospitalId: u.hospitalId,
    userId: u.id,
    userName: name(u),
    userRole: u.role,
    action,
    entity,
    entityId,
    summary,
    ip: "127.0.0.1",
    timestamp: ctx.now.toISOString(),
  });
  ctx.db.auditLogs = ctx.db.auditLogs.slice(0, 400);
}

function notify(
  ctx: Ctx,
  userIds: (string | undefined)[],
  event: NotificationEvent,
  title: string,
  body: string,
  link?: string,
  channels: NotificationChannel[] = ["IN_APP"],
) {
  for (const userId of userIds) {
    if (!userId) continue;
    const n: AppNotification = {
      id: uid("ntf"),
      userId,
      event,
      title,
      body,
      channels,
      link,
      read: false,
      createdAt: ctx.now.toISOString(),
    };
    ctx.db.notifications.unshift(n);
    // Defer so the response resolves before the toast appears (like a real socket push).
    setTimeout(() => mockBus.notify(n), 400);
  }
}

const usersByRole = (ctx: Ctx, hospitalId: string, ...roles: Role[]) =>
  ctx.db.users
    .filter((u) => u.hospitalId === hospitalId && roles.includes(u.role))
    .map((u) => u.id);

function toAuthUser(db: MockDb, u: MockUser): AuthUser {
  const { password: _pw, isSeniorLabTech, ...rest } = u;
  const hospital = u.hospitalId ? db.hospitals.find((h) => h.id === u.hospitalId) : null;
  const permissions = [...ROLE_PERMISSIONS[u.role]];
  if (isSeniorLabTech) permissions.push("lab:approve");
  return {
    ...rest,
    permissions,
    hospital: hospital ? { id: hospital.id, name: hospital.name, code: hospital.code } : null,
    doctorId: db.doctors.find((d) => d.userId === u.id)?.id,
    patientId: db.patients.find((p) => p.userId === u.id)?.id,
  };
}

function encodeToken(u: MockUser, now: Date) {
  const payload = {
    sub: u.id,
    role: u.role,
    hid: u.hospitalId,
    exp: Math.floor(now.getTime() / 1000) + ACCESS_TTL_SECONDS,
  };
  return `mock.${btoa(JSON.stringify(payload))}.sig`;
}

function decodeToken(db: MockDb, header: string | undefined, now: Date): MockUser | null {
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const raw = header.slice(7).split(".")[1] ?? "";
    const payload = JSON.parse(atob(raw)) as { sub: string; exp: number };
    if (payload.exp * 1000 < now.getTime())
      throw new HttpError(401, "TOKEN_EXPIRED", "Access token expired.");
    const u = db.users.find((x) => x.id === payload.sub);
    if (!u || u.status === "DISABLED") return null;
    return u;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    return null;
  }
}

/*
 * Mock stand-in for the httpOnly refresh cookie. Each browser tab keeps its own session in
 * sessionStorage (survives reload), so a doctor and a patient can be signed in side by side.
 * The latest sign-in is also kept in localStorage so a newly opened tab starts signed in.
 */
function storage(kind: "session" | "local"): Storage | null {
  try {
    return kind === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}
function readCookie(): { token: string | null; shared: boolean } {
  const own = storage("session")?.getItem(RT_KEY) ?? null;
  if (own) return { token: own, shared: false };
  return { token: storage("local")?.getItem(RT_KEY) ?? null, shared: true };
}
function writeCookie(v: string | null, previous?: string | null) {
  try {
    const local = storage("local");
    if (v) {
      storage("session")?.setItem(RT_KEY, v);
      // Keep the shared copy current when it pointed at this tab's session.
      if (previous === undefined || local?.getItem(RT_KEY) === previous) local?.setItem(RT_KEY, v);
    } else {
      storage("session")?.removeItem(RT_KEY);
      if (previous && local?.getItem(RT_KEY) === previous) local?.removeItem(RT_KEY);
    }
  } catch {
    /* ignore */
  }
}

function issueSession(ctx: Ctx, u: MockUser, previous?: string | null) {
  const token = uid("rt") + uid("");
  ctx.db.refreshTokens.push({
    token,
    userId: u.id,
    revoked: false,
    createdAt: ctx.now.toISOString(),
  });
  ctx.db.refreshTokens = ctx.db.refreshTokens.slice(-100);
  writeCookie(token, previous);
  u.lastLoginAt = ctx.now.toISOString();
  return {
    accessToken: encodeToken(u, ctx.now),
    expiresIn: ACCESS_TTL_SECONDS,
    user: toAuthUser(ctx.db, u),
  };
}

function deriveMedicine(m: Medicine, now: Date): Medicine {
  const totalStock = totalDispensableStock(m.batches, now);
  const live = m.batches
    .filter((b) => !b.quarantined && b.quantity > 0)
    .map((b) => b.expiryDate)
    .sort();
  return { ...m, totalStock, isLowStock: totalStock < m.reorderLevel, nearestExpiry: live[0] };
}

function recalcInvoice(inv: Invoice) {
  inv.items.forEach((i) => (i.amount = lineAmount(i)));
  const t = calculateInvoiceTotals(inv.items, inv.taxRate);
  Object.assign(inv, t);
  inv.amountPaid =
    Math.round(
      inv.payments.filter((p) => p.status === "SUCCEEDED").reduce((s, p) => s + p.amount, 0) * 100,
    ) / 100;
  inv.balance = Math.round((inv.total - inv.amountPaid) * 100) / 100;
  if (inv.status !== "DRAFT" && inv.status !== "CANCELLED") {
    inv.status = inv.balance <= 0 ? "PAID" : inv.amountPaid > 0 ? "PARTIALLY_PAID" : "FINALISED";
  }
}

function sortBy<T>(list: T[], key: (x: T) => string, dir: "asc" | "desc" = "desc") {
  return [...list].sort((a, b) =>
    dir === "asc" ? key(a).localeCompare(key(b)) : key(b).localeCompare(key(a)),
  );
}

/* ───────────────────────── route table ───────────────────────── */

type Handler = (ctx: Ctx) => MockResponse;
const routes: {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
  public?: boolean;
}[] = [];

function route(method: string, path: string, handler: Handler, isPublic = false) {
  const keys: string[] = [];
  const pattern = new RegExp(
    "^" +
      path.replace(/:[a-zA-Z]+/g, (m) => {
        keys.push(m.slice(1));
        return "([^/]+)";
      }) +
      "$",
  );
  routes.push({ method, pattern, keys, handler, public: isPublic });
}

/* ═════════════════════════ AUTH (PRD §7.1) ═════════════════════════ */

route(
  "POST",
  "/auth/login",
  (ctx) => {
    const { email, password } = ctx.body ?? {};
    const u = ctx.db.users.find((x) => x.email.toLowerCase() === String(email ?? "").toLowerCase());
    if (!u || u.password !== password)
      throw new HttpError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    if (u.status === "DISABLED")
      throw new HttpError(403, "ACCOUNT_DISABLED", "This account has been disabled.");
    if (!u.isEmailVerified)
      throw new HttpError(403, "EMAIL_NOT_VERIFIED", "Verify your email before signing in.");
    if (u.hospitalId) {
      const h = ctx.db.hospitals.find((x) => x.id === u.hospitalId);
      if (h?.status !== "ACTIVE")
        throw new HttpError(
          403,
          "HOSPITAL_NOT_VERIFIED",
          "Your hospital is awaiting verification.",
        );
    }
    ctx.user = u;
    audit(ctx, "LOGIN", "Session", u.id, "Signed in");
    return ok(issueSession(ctx, u), "Signed in");
  },
  true,
);

route(
  "POST",
  "/auth/register",
  (ctx) => {
    const b = ctx.body ?? {};
    if (ctx.db.users.some((u) => u.email.toLowerCase() === String(b.email).toLowerCase())) {
      throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists.");
    }
    const hospital = ctx.db.hospitals.find((h) => h.id === b.hospitalId && h.status === "ACTIVE");
    if (!hospital) throw new HttpError(400, "INVALID_HOSPITAL", "Select a valid hospital.");
    const userId = uid("usr");
    const user: MockUser = {
      id: userId,
      hospitalId: hospital.id,
      email: b.email,
      phone: b.phone,
      firstName: b.firstName,
      lastName: b.lastName,
      role: Role.PATIENT,
      status: "ACTIVE",
      isEmailVerified: false,
      isPhoneVerified: false,
      createdAt: ctx.now.toISOString(),
      password: b.password,
    };
    // Patient ↔ User is one-to-one (PRD §05). If the front desk already registered this
    // person at this hospital (same date of birth + same email or phone) and the record has
    // no login yet, link the new account to that record instead of creating a duplicate.
    const digits = (v?: string) =>
      String(v ?? "")
        .replace(/\D/g, "")
        .slice(-10);
    const existing = ctx.db.patients.find(
      (p) =>
        p.hospitalId === hospital.id &&
        p.dateOfBirth === b.dateOfBirth &&
        ((!!p.email && p.email.toLowerCase() === String(b.email).toLowerCase()) ||
          digits(p.phone) === digits(b.phone)),
    );
    if (existing?.userId) {
      throw new HttpError(
        409,
        "PATIENT_ALREADY_LINKED",
        "A portal account already exists for this patient record. Sign in or reset your password.",
      );
    }
    ctx.db.users.push(user);
    let message = "Account created. Enter the 6-digit code sent to your email.";
    if (existing) {
      existing.userId = userId;
      existing.email = existing.email || b.email;
      message = `Account linked to your hospital record (MRN ${existing.mrn}). Enter the 6-digit code sent to your email.`;
    } else {
      ctx.db.patients.push({
        id: uid("pat"),
        userId,
        hospitalId: hospital.id,
        mrn: `${hospital.code.slice(0, 2)}-${Math.floor(300000 + Math.random() * 99999)}`,
        firstName: b.firstName,
        lastName: b.lastName,
        dateOfBirth: b.dateOfBirth,
        gender: b.gender,
        phone: b.phone,
        email: b.email,
        address: {
          line1: "—",
          city: hospital.address.city,
          state: hospital.address.state,
          postalCode: "000000",
          country: "India",
        },
        emergencyContact: { name: "—", relation: "—", phone: b.phone },
        allergies: [],
        chronicConditions: [],
        createdAt: ctx.now.toISOString(),
      });
    }
    ctx.db.otps.push({ email: b.email, purpose: "EMAIL", code: DEMO_OTP });
    return created({ email: b.email, otpSentTo: b.email, linkedMrn: existing?.mrn }, message);
  },
  true,
);

route(
  "POST",
  "/auth/verify-email",
  (ctx) => {
    const { email, code } = ctx.body ?? {};
    const otp = ctx.db.otps.find((o) => o.email === email && o.purpose === "EMAIL");
    if (!otp || otp.code !== code)
      throw new HttpError(400, "INVALID_OTP", "The code is incorrect or has expired.");
    const u = ctx.db.users.find((x) => x.email === email);
    if (u) u.isEmailVerified = true;
    ctx.db.otps = ctx.db.otps.filter((o) => o !== otp);
    ctx.db.otps.push({ email, purpose: "PHONE", code: DEMO_OTP });
    return ok({ verified: true, phone: u?.phone }, "Email verified");
  },
  true,
);

route(
  "POST",
  "/auth/verify-phone",
  (ctx) => {
    const { email, code } = ctx.body ?? {};
    const otp = ctx.db.otps.find((o) => o.email === email && o.purpose === "PHONE");
    if (!otp || otp.code !== code)
      throw new HttpError(400, "INVALID_OTP", "The code is incorrect or has expired.");
    const u = ctx.db.users.find((x) => x.email === email);
    if (u) u.isPhoneVerified = true;
    ctx.db.otps = ctx.db.otps.filter((o) => o !== otp);
    return ok({ verified: true }, "Phone verified");
  },
  true,
);

route(
  "POST",
  "/auth/resend-otp",
  (ctx) => {
    const { email, purpose } = ctx.body ?? {};
    ctx.db.otps = ctx.db.otps.filter((o) => !(o.email === email && o.purpose === purpose));
    ctx.db.otps.push({ email, purpose, code: DEMO_OTP });
    return ok({ sent: true }, "A new code has been sent");
  },
  true,
);

route(
  "POST",
  "/auth/forgot-password",
  (ctx) => {
    const { email } = ctx.body ?? {};
    if (ctx.db.users.some((u) => u.email === email))
      ctx.db.otps.push({ email, purpose: "RESET", code: "reset-demo-token" });
    // Same response whether or not the account exists (no user enumeration).
    return ok({ sent: true }, "If an account exists, a reset link has been sent.");
  },
  true,
);

route(
  "POST",
  "/auth/reset-password",
  (ctx) => {
    const { token, password, email } = ctx.body ?? {};
    if (token !== "reset-demo-token")
      throw new HttpError(400, "INVALID_TOKEN", "This reset link is invalid or has expired.");
    const u = ctx.db.users.find((x) => x.email === email);
    if (u) {
      u.password = password;
      ctx.db.refreshTokens.forEach((t) => t.userId === u.id && (t.revoked = true));
    }
    return ok({ reset: true }, "Password updated. Sign in with your new password.");
  },
  true,
);

route(
  "POST",
  "/auth/refresh",
  (ctx) => {
    const { token: cookie, shared } = readCookie();
    const rec = ctx.db.refreshTokens.find((t) => t.token === cookie);
    if (!rec)
      throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Session expired. Please sign in again.");
    if (rec.revoked) {
      // Reuse of a rotated token → treat as theft and revoke every session for that user.
      ctx.db.refreshTokens.forEach((t) => t.userId === rec.userId && (t.revoked = true));
      writeCookie(null, cookie);
      throw new HttpError(
        401,
        "REFRESH_TOKEN_REUSED",
        "Session invalidated for security. Please sign in again.",
      );
    }
    // Rotation — the old token can never be used again. A new tab that picked up the shared
    // sign-in starts its own session instead, so the tab it came from stays signed in.
    if (!shared) rec.revoked = true;
    const u = ctx.db.users.find((x) => x.id === rec.userId);
    if (!u) throw new HttpError(401, "INVALID_REFRESH_TOKEN", "Session expired.");
    ctx.user = u;
    return ok(issueSession(ctx, u, shared ? null : cookie), "Token refreshed");
  },
  true,
);

route(
  "POST",
  "/auth/logout",
  (ctx) => {
    const { token: cookie } = readCookie();
    const rec = ctx.db.refreshTokens.find((t) => t.token === cookie);
    if (rec) rec.revoked = true;
    writeCookie(null, cookie);
    return ok({ loggedOut: true }, "Signed out");
  },
  true,
);

route("GET", "/auth/me", (ctx) => ok(toAuthUser(ctx.db, requireUser(ctx))));

/* ═════════════════════════ USERS / STAFF ═════════════════════════ */

route("GET", "/users", (ctx) => {
  requireRole(ctx, Role.HOSPITAL_ADMIN, Role.SUPER_ADMIN);
  const role = ctx.query.get("role");
  const search = ctx.query.get("search") ?? "";
  let list = scope(ctx, ctx.db.users).filter(
    (u) => u.role !== Role.PATIENT && u.role !== Role.SUPER_ADMIN,
  );
  if (role) list = list.filter((u) => u.role === role);
  if (search) list = list.filter((u) => like(name(u), search) || like(u.email, search));
  return paged(
    list.map((u) => toAuthUser(ctx.db, u)),
    ctx.query,
  );
});

route("POST", "/users", (ctx) => {
  const admin = requireRole(ctx, Role.HOSPITAL_ADMIN);
  const b = ctx.body;
  if (ctx.db.users.some((u) => u.email === b.email))
    throw new HttpError(409, "EMAIL_TAKEN", "A user with this email already exists.");
  const u: MockUser = {
    id: uid("usr"),
    hospitalId: admin.hospitalId,
    email: b.email,
    phone: b.phone,
    firstName: b.firstName,
    lastName: b.lastName,
    role: b.role,
    designation: b.designation,
    status: "ACTIVE",
    isEmailVerified: true,
    isPhoneVerified: false,
    createdAt: ctx.now.toISOString(),
    password: "Demo@1234",
  };
  ctx.db.users.push(u);
  audit(ctx, "CREATE", "User", u.id, `Added ${b.role.toLowerCase().replace("_", " ")} ${name(u)}`);
  return created(toAuthUser(ctx.db, u), "Staff member added");
});

route("PATCH", "/users/:id", (ctx) => {
  requireRole(ctx, Role.HOSPITAL_ADMIN);
  const u = findScoped(ctx, ctx.db.users, ctx.params.id!, "User");
  if (ctx.body.status) u.status = ctx.body.status;
  if (ctx.body.designation) u.designation = ctx.body.designation;
  audit(ctx, "UPDATE", "User", u.id, `Updated ${name(u)} (${u.status})`);
  return ok(toAuthUser(ctx.db, u), "User updated");
});

route("GET", "/users/:id", (ctx) => {
  const me = requireUser(ctx);
  if (me.id !== ctx.params.id && me.role !== Role.HOSPITAL_ADMIN && me.role !== Role.SUPER_ADMIN) {
    throw new HttpError(403, "FORBIDDEN", "Self or Admin only.");
  }
  return ok(toAuthUser(ctx.db, findScoped(ctx, ctx.db.users, ctx.params.id!, "User")));
});

/* ═════════════════════════ HOSPITALS ═════════════════════════ */

route(
  "GET",
  "/hospitals/directory",
  (ctx) =>
    ok(
      ctx.db.hospitals
        .filter((h) => h.status === "ACTIVE")
        .map((h) => ({ id: h.id, name: h.name, city: h.address.city })),
    ),
  true,
);

route("GET", "/hospitals", (ctx) => {
  requireRole(ctx, Role.SUPER_ADMIN);
  const status = ctx.query.get("status");
  const search = ctx.query.get("search") ?? "";
  let list = ctx.db.hospitals;
  if (status) list = list.filter((h) => h.status === status);
  if (search)
    list = list.filter(
      (h) => like(h.name, search) || like(h.code, search) || like(h.address.city, search),
    );
  return paged(
    sortBy(list, (h) => h.createdAt),
    ctx.query,
  );
});

route("POST", "/hospitals", (ctx) => {
  requireRole(ctx, Role.SUPER_ADMIN);
  const b = ctx.body;
  if (ctx.db.hospitals.some((h) => h.code === b.code))
    throw new HttpError(409, "CODE_TAKEN", "A hospital with this code already exists.");
  const fees = { STARTER: 14900, PROFESSIONAL: 39000, ENTERPRISE: 89000 } as const;
  const h = {
    ...b,
    id: uid("hsp"),
    status: "PENDING_VERIFICATION",
    monthlyFee: fees[b.plan as keyof typeof fees],
    createdAt: ctx.now.toISOString(),
    stats: { doctors: 0, patients: 0, monthlyRevenue: 0 },
  };
  ctx.db.hospitals.push(h);
  ctx.db.billingConfigs.push({
    hospitalId: h.id,
    currency: "INR",
    taxRate: 5,
    invoicePrefix: b.code.slice(0, 3),
    paymentTermsDays: 7,
    enabledMethods: ["CASH", "RAZORPAY_UPI"],
  });
  audit(ctx, "CREATE", "Hospital", h.id, `Hospital onboarding started: ${h.name}`);
  return created(h, "Hospital created — pending verification");
});

route("GET", "/hospitals/:id", (ctx) => {
  const u = requireUser(ctx);
  if (u.role !== Role.SUPER_ADMIN && u.hospitalId !== ctx.params.id)
    throw new HttpError(404, "NOT_FOUND", "Hospital not found.");
  const h = ctx.db.hospitals.find((x) => x.id === ctx.params.id);
  if (!h) throw new HttpError(404, "NOT_FOUND", "Hospital not found.");
  return ok(h);
});

route("PATCH", "/hospitals/:id/verify", (ctx) => {
  requireRole(ctx, Role.SUPER_ADMIN);
  const h = ctx.db.hospitals.find((x) => x.id === ctx.params.id);
  if (!h) throw new HttpError(404, "NOT_FOUND", "Hospital not found.");
  h.status = "ACTIVE";
  h.verifiedAt = ctx.now.toISOString();
  if (!ctx.db.users.some((u) => u.email === h.adminEmail)) {
    const [first, ...rest] = h.adminName.split(" ");
    ctx.db.users.push({
      id: uid("usr"),
      hospitalId: h.id,
      email: h.adminEmail,
      phone: h.phone,
      firstName: first ?? h.adminName,
      lastName: rest.join(" "),
      role: Role.HOSPITAL_ADMIN,
      status: "ACTIVE",
      isEmailVerified: true,
      isPhoneVerified: false,
      createdAt: ctx.now.toISOString(),
      password: "Demo@1234",
      designation: "Hospital Administrator",
    });
  }
  audit(ctx, "UPDATE", "Hospital", h.id, `Verified hospital ${h.name}`);
  return ok(h, "Hospital verified and activated");
});

/* ═════════════════════════ DEPARTMENTS ═════════════════════════ */

route("GET", "/hospitals/:id/departments", (ctx) => {
  const u = requireUser(ctx);
  if (u.role !== Role.SUPER_ADMIN && u.hospitalId !== ctx.params.id)
    throw new HttpError(403, "FORBIDDEN", "Hospital staff only.");
  return ok(ctx.db.departments.filter((d) => d.hospitalId === ctx.params.id));
});

route("POST", "/hospitals/:id/departments", (ctx) => {
  const admin = requireRole(ctx, Role.HOSPITAL_ADMIN);
  if (admin.hospitalId !== ctx.params.id)
    throw new HttpError(403, "FORBIDDEN", "Cross-tenant access denied.");
  const b = ctx.body;
  if (ctx.db.departments.some((d) => d.hospitalId === admin.hospitalId && d.code === b.code))
    throw new HttpError(409, "CODE_TAKEN", "Department code already exists.");
  const head = ctx.db.doctors.find((d) => d.id === b.headDoctorId);
  const d = {
    id: uid("dep"),
    hospitalId: admin.hospitalId!,
    name: b.name,
    code: b.code,
    floor: b.floor,
    description: b.description,
    totalBeds: b.totalBeds,
    occupiedBeds: 0,
    doctorCount: 0,
    isActive: true,
    headDoctorId: head?.id,
    headDoctorName: head ? `Dr. ${name(head)}` : undefined,
  };
  ctx.db.departments.push(d);
  audit(ctx, "CREATE", "Department", d.id, `Created department ${d.name}`);
  return created(d, "Department created");
});

route("PATCH", "/hospitals/:id/departments/:deptId", (ctx) => {
  requireRole(ctx, Role.HOSPITAL_ADMIN);
  const d = findScoped(ctx, ctx.db.departments, ctx.params.deptId!, "Department");
  const head = ctx.db.doctors.find((x) => x.id === ctx.body.headDoctorId);
  Object.assign(d, ctx.body, head ? { headDoctorName: `Dr. ${name(head)}` } : {});
  audit(ctx, "UPDATE", "Department", d.id, `Updated department ${d.name}`);
  return ok(d, "Department updated");
});

/* ═════════════════════════ DOCTORS & AVAILABILITY ═════════════════════════ */

route("GET", "/doctors", (ctx) => {
  const u = requireUser(ctx);
  const hospitalId = u.role === Role.SUPER_ADMIN ? ctx.query.get("hospitalId") : u.hospitalId;
  const spec = ctx.query.get("specialisation");
  const dept = ctx.query.get("departmentId");
  const search = ctx.query.get("search") ?? "";
  let list = ctx.db.doctors.filter((d) => !hospitalId || d.hospitalId === hospitalId);
  if (spec) list = list.filter((d) => like(d.specialisation, spec));
  if (dept) list = list.filter((d) => d.departmentIds.includes(dept));
  if (search) list = list.filter((d) => like(name(d), search) || like(d.specialisation, search));
  if (ctx.query.get("active") === "true") list = list.filter((d) => d.isActive);
  return paged(list, ctx.query);
});

route("POST", "/doctors", (ctx) => {
  const admin = requireRole(ctx, Role.HOSPITAL_ADMIN);
  const b = ctx.body;
  if (ctx.db.users.some((u) => u.email === b.email))
    throw new HttpError(409, "EMAIL_TAKEN", "A user with this email already exists.");
  const userId = uid("usr");
  ctx.db.users.push({
    id: userId,
    hospitalId: admin.hospitalId,
    email: b.email,
    phone: b.phone,
    firstName: b.firstName,
    lastName: b.lastName,
    role: Role.DOCTOR,
    status: "ACTIVE",
    isEmailVerified: true,
    isPhoneVerified: false,
    createdAt: ctx.now.toISOString(),
    password: "Demo@1234",
    designation: b.specialisation,
  });
  const deptNames = ctx.db.departments
    .filter((d) => b.departmentIds.includes(d.id))
    .map((d) => d.name);
  const doc = {
    ...b,
    id: uid("doc"),
    userId,
    hospitalId: admin.hospitalId!,
    departmentNames: deptNames,
    isActive: true,
  };
  ctx.db.doctors.push(doc);
  ctx.db.departments.forEach((d) => b.departmentIds.includes(d.id) && d.doctorCount++);
  ctx.db.schedules.push({
    doctorId: doc.id,
    slotDurationMinutes: 30,
    days: [0, 1, 2, 3, 4, 5, 6].map((dow) => ({
      dayOfWeek: dow,
      enabled: dow > 0 && dow < 6,
      blocks: [{ start: "09:00", end: "13:00" }],
    })),
    updatedAt: ctx.now.toISOString(),
  });
  audit(ctx, "CREATE", "Doctor", doc.id, `Added Dr. ${name(doc)}`);
  return created(doc, "Doctor profile created");
});

route("GET", "/doctors/:id", (ctx) =>
  ok(findScoped(ctx, ctx.db.doctors, ctx.params.id!, "Doctor")),
);

route("PATCH", "/doctors/:id", (ctx) => {
  const u = requireRole(ctx, Role.HOSPITAL_ADMIN, Role.DOCTOR);
  const doc = findScoped(ctx, ctx.db.doctors, ctx.params.id!, "Doctor");
  if (u.role === Role.DOCTOR && doc.userId !== u.id)
    throw new HttpError(403, "FORBIDDEN", "You can only edit your own profile.");
  Object.assign(doc, ctx.body);
  if (ctx.body.departmentIds)
    doc.departmentNames = ctx.db.departments
      .filter((d) => doc.departmentIds.includes(d.id))
      .map((d) => d.name);
  audit(ctx, "UPDATE", "Doctor", doc.id, `Updated Dr. ${name(doc)}`);
  return ok(doc, "Doctor updated");
});

route("GET", "/doctors/:id/availability", (ctx) => {
  findScoped(ctx, ctx.db.doctors, ctx.params.id!, "Doctor");
  const s = ctx.db.schedules.find((x) => x.doctorId === ctx.params.id);
  if (!s) throw new HttpError(404, "NOT_FOUND", "Schedule not found.");
  return ok(s);
});

route("PUT", "/doctors/:id/availability", (ctx) => {
  const u = requireRole(ctx, Role.DOCTOR, Role.HOSPITAL_ADMIN);
  const doc = findScoped(ctx, ctx.db.doctors, ctx.params.id!, "Doctor");
  if (u.role === Role.DOCTOR && doc.userId !== u.id)
    throw new HttpError(403, "FORBIDDEN", "You can only edit your own calendar.");
  const idx = ctx.db.schedules.findIndex((x) => x.doctorId === doc.id);
  const next = { ...ctx.body, doctorId: doc.id, updatedAt: ctx.now.toISOString() };
  if (idx >= 0) ctx.db.schedules[idx] = next;
  else ctx.db.schedules.push(next);
  audit(ctx, "UPDATE", "Availability", doc.id, "Updated weekly availability");
  return ok(next, "Availability saved");
});

route("GET", "/doctors/:id/slots", (ctx) => {
  const doc = findScoped(ctx, ctx.db.doctors, ctx.params.id!, "Doctor");
  const date = parseISO(ctx.query.get("date") ?? format(ctx.now, "yyyy-MM-dd"));
  const schedule = ctx.db.schedules.find((x) => x.doctorId === doc.id)!;
  const booked = ctx.db.appointments.filter(
    (a) =>
      a.doctorId === doc.id &&
      a.status !== AppointmentStatus.CANCELLED &&
      format(parseISO(a.startTime), "yyyy-MM-dd") === format(date, "yyyy-MM-dd"),
  );
  return ok(generateSlots(schedule, date, booked, ctx.now));
});

/* ═════════════════════════ PATIENTS ═════════════════════════ */

route("GET", "/patients", (ctx) => {
  requireRole(
    ctx,
    Role.HOSPITAL_ADMIN,
    Role.DOCTOR,
    Role.NURSE,
    Role.RECEPTIONIST,
    Role.ACCOUNTANT,
    Role.LAB_TECHNICIAN,
    Role.PHARMACIST,
  );
  const search = ctx.query.get("search") ?? "";
  let list = scope(ctx, ctx.db.patients);
  if (ctx.query.get("mine") === "true") {
    const docId = doctorIdForUser(ctx);
    const ids = new Set(
      ctx.db.appointments.filter((a) => a.doctorId === docId).map((a) => a.patientId),
    );
    list = list.filter((p) => ids.has(p.id));
  }
  if (search)
    list = list.filter(
      (p) =>
        like(name(p), search) ||
        like(p.mrn, search) ||
        like(p.phone.replace(/\s/g, ""), search.replace(/\s/g, "")),
    );
  const gender = ctx.query.get("gender");
  if (gender) list = list.filter((p) => p.gender === gender);
  return paged(
    sortBy(list, (p) => p.lastVisitAt ?? p.createdAt),
    ctx.query,
  );
});

route("POST", "/patients", (ctx) => {
  const u = requireRole(ctx, Role.RECEPTIONIST, Role.HOSPITAL_ADMIN);
  const b = ctx.body;
  const dupe = scope(ctx, ctx.db.patients).find(
    (p) =>
      p.phone.replace(/\s/g, "") === String(b.phone).replace(/\s/g, "") &&
      p.dateOfBirth === b.dateOfBirth,
  );
  if (dupe)
    throw new HttpError(
      409,
      "DUPLICATE_PATIENT",
      `A patient with this phone and date of birth already exists (${dupe.mrn}).`,
    );
  const hospital = ctx.db.hospitals.find((h) => h.id === u.hospitalId)!;
  const p = {
    ...b,
    id: uid("pat"),
    hospitalId: u.hospitalId!,
    mrn: `${hospital.code.slice(0, 2)}-${Math.floor(250000 + ctx.db.patients.length * 7)}`,
    allergies: b.allergies ?? [],
    chronicConditions: b.chronicConditions ?? [],
    createdAt: ctx.now.toISOString(),
  };
  ctx.db.patients.push(p);
  audit(ctx, "CREATE", "Patient", p.id, `Registered patient ${name(p)} (${p.mrn})`);
  return created(p, `Patient registered — MRN ${p.mrn}`);
});

route("GET", "/patients/:id", (ctx) => {
  assertPatientAccess(ctx, ctx.params.id!);
  return ok(findScoped(ctx, ctx.db.patients, ctx.params.id!, "Patient"));
});

route("PATCH", "/patients/:id", (ctx) => {
  requireRole(ctx, Role.RECEPTIONIST, Role.HOSPITAL_ADMIN, Role.DOCTOR);
  const p = findScoped(ctx, ctx.db.patients, ctx.params.id!, "Patient");
  Object.assign(p, ctx.body);
  audit(ctx, "UPDATE", "Patient", p.id, `Updated patient ${name(p)}`);
  return ok(p, "Patient updated");
});

/* ═════════════════════════ APPOINTMENTS (PRD §7.2) ═════════════════════════ */

/**
 * Front-desk / consultation queue order: patients still to be seen come first
 * (in consultation → emergencies → confirmed → pending), then finished visits. Same time order within each group.
 */
const QUEUE_RANK: Record<AppointmentStatus, number> = {
  [AppointmentStatus.IN_PROGRESS]: 0,
  [AppointmentStatus.CONFIRMED]: 2,
  [AppointmentStatus.PENDING]: 3,
  [AppointmentStatus.COMPLETED]: 4,
  [AppointmentStatus.NO_SHOW]: 5,
  [AppointmentStatus.CANCELLED]: 6,
};
function queueOrder(list: Appointment[]) {
  const rank = (a: Appointment) =>
    a.isEmergency && a.status === AppointmentStatus.CONFIRMED ? 1 : QUEUE_RANK[a.status];
  return [...list].sort((a, b) => rank(a) - rank(b) || a.startTime.localeCompare(b.startTime));
}

route("GET", "/appointments", (ctx) => {
  const u = requireUser(ctx);
  let list = scope(ctx, ctx.db.appointments);
  if (u.role === Role.PATIENT) list = list.filter((a) => a.patientId === patientIdForUser(ctx));
  const q = ctx.query;
  if (q.get("doctorId") === "me") {
    const id = doctorIdForUser(ctx);
    list = list.filter((a) => a.doctorId === id);
  } else if (q.get("doctorId")) list = list.filter((a) => a.doctorId === q.get("doctorId"));
  if (q.get("patientId")) list = list.filter((a) => a.patientId === q.get("patientId"));
  if (q.get("departmentId")) list = list.filter((a) => a.departmentId === q.get("departmentId"));
  if (q.get("date"))
    list = list.filter((a) => format(parseISO(a.startTime), "yyyy-MM-dd") === q.get("date"));
  if (q.get("from"))
    list = list.filter((a) => a.startTime >= startOfDay(parseISO(q.get("from")!)).toISOString());
  if (q.get("to"))
    list = list.filter((a) => a.startTime <= endOfDay(parseISO(q.get("to")!)).toISOString());
  if (q.get("status")) {
    const statuses = q.get("status")!.split(",");
    list = list.filter((a) => statuses.includes(a.status));
  }
  if (q.get("emergency") === "true") list = list.filter((a) => a.isEmergency);
  if (q.get("search"))
    list = list.filter(
      (a) =>
        like(a.patient.name, q.get("search")!) ||
        like(a.patient.mrn, q.get("search")!) ||
        like(a.doctor.name, q.get("search")!),
    );
  if (q.get("sort") === "queue") return paged(queueOrder(list), q);
  const dir = q.get("sort") === "desc" ? "desc" : "asc";
  return paged(
    sortBy(list, (a) => a.startTime, dir),
    q,
  );
});

route("GET", "/appointments/:id", (ctx) => {
  const a = findScoped(ctx, ctx.db.appointments, ctx.params.id!, "Appointment");
  assertPatientAccess(ctx, a.patientId);
  return ok(a);
});

route("POST", "/appointments", (ctx) => {
  const u = requireRole(ctx, Role.PATIENT, Role.RECEPTIONIST);
  const b = ctx.body;
  const patientId = u.role === Role.PATIENT ? patientIdForUser(ctx) : b.patientId;
  const patient = findScoped(ctx, ctx.db.patients, patientId, "Patient");
  const doctor = findScoped(ctx, ctx.db.doctors, b.doctorId, "Doctor");
  const dept = findScoped(ctx, ctx.db.departments, b.departmentId, "Department");
  const isEmergency = b.type === "EMERGENCY";
  if (isEmergency && u.role === Role.PATIENT)
    throw new HttpError(403, "FORBIDDEN", "Emergency bookings are made at the front desk.");
  const start = isEmergency ? ctx.now : parseISO(b.startTime);
  const schedule = ctx.db.schedules.find((s) => s.doctorId === doctor.id)!;
  const end = new Date(start.getTime() + schedule.slotDurationMinutes * 60000);
  const active = (a: Appointment) =>
    a.status !== AppointmentStatus.CANCELLED && a.status !== AppointmentStatus.NO_SHOW;

  if (!isEmergency) {
    if (start < ctx.now) throw new HttpError(400, "SLOT_IN_PAST", "This slot is in the past.");
    const slots = generateSlots(schedule, start, [], new Date(0));
    if (!slots.some((s) => s.start === start.toISOString()))
      throw new HttpError(400, "OUTSIDE_AVAILABILITY", "The doctor is not available at this time.");
    // Concurrency control: the real API uses SELECT … FOR UPDATE; here the check+insert is atomic.
    const clash = ctx.db.appointments.find(
      (a) =>
        a.doctorId === doctor.id &&
        active(a) &&
        overlaps(a.startTime, a.endTime, start.toISOString(), end.toISOString()),
    );
    if (clash)
      throw new HttpError(409, "SLOT_UNAVAILABLE", "This slot was just booked by another patient.");
  }
  const patientClash = ctx.db.appointments.find(
    (a) =>
      a.patientId === patient.id &&
      active(a) &&
      overlaps(a.startTime, a.endTime, start.toISOString(), end.toISOString()),
  );
  if (patientClash && !isEmergency) {
    throw new HttpError(
      409,
      "PATIENT_DOUBLE_BOOKED",
      `Patient already has an appointment at this time with ${patientClash.doctor.name}.`,
    );
  }

  const appt: Appointment = {
    id: uid("apt"),
    hospitalId: doctor.hospitalId,
    patientId: patient.id,
    doctorId: doctor.id,
    departmentId: dept.id,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    status:
      isEmergency || u.role === Role.RECEPTIONIST
        ? AppointmentStatus.CONFIRMED
        : AppointmentStatus.PENDING,
    type: b.type,
    isEmergency,
    reason: b.reason,
    patient: { id: patient.id, name: name(patient), mrn: patient.mrn },
    doctor: { id: doctor.id, name: `Dr. ${name(doctor)}`, specialisation: doctor.specialisation },
    department: { id: dept.id, name: dept.name },
    createdAt: ctx.now.toISOString(),
    updatedAt: ctx.now.toISOString(),
    version: 1,
  };
  ctx.db.appointments.push(appt);
  audit(
    ctx,
    "CREATE",
    "Appointment",
    appt.id,
    `${isEmergency ? "EMERGENCY " : ""}Booked ${appt.patient.name} with ${appt.doctor.name}`,
  );
  if (isEmergency) {
    notify(
      ctx,
      [doctor.userId],
      "EMERGENCY_APPOINTMENT",
      "Emergency appointment",
      `${appt.patient.name} — ${appt.reason}`,
      "/doctor/appointments",
      ["IN_APP", "SMS"],
    );
  } else if (appt.status === AppointmentStatus.CONFIRMED) {
    notify(
      ctx,
      [patient.userId],
      "APPOINTMENT_CONFIRMED",
      "Appointment confirmed",
      `${appt.doctor.name} · ${format(start, "EEE dd MMM, h:mm a")}`,
      "/portal/appointments",
      ["EMAIL", "SMS", "IN_APP"],
    );
  }
  return created(appt, isEmergency ? "Emergency appointment created" : "Appointment booked");
});

route("PATCH", "/appointments/:id/status", (ctx) => {
  requireRole(ctx, Role.DOCTOR, Role.RECEPTIONIST);
  const a = findScoped(ctx, ctx.db.appointments, ctx.params.id!, "Appointment");
  const next = ctx.body.status as AppointmentStatus;
  if (typeof ctx.body.version === "number" && ctx.body.version !== a.version) {
    throw new HttpError(
      409,
      "VERSION_CONFLICT",
      "This appointment was updated by someone else. Refresh and try again.",
    );
  }
  if (!APPOINTMENT_TRANSITIONS[a.status].includes(next)) {
    throw new HttpError(
      422,
      "INVALID_TRANSITION",
      `Cannot move an appointment from ${a.status} to ${next}.`,
    );
  }
  a.status = next;
  a.version++;
  a.updatedAt = ctx.now.toISOString();
  if (ctx.body.notes) a.notes = ctx.body.notes;
  audit(ctx, "UPDATE", "Appointment", a.id, `Changed appointment status to ${next}`);
  const patient = ctx.db.patients.find((p) => p.id === a.patientId);
  if (next === AppointmentStatus.CONFIRMED) {
    notify(
      ctx,
      [patient?.userId],
      "APPOINTMENT_CONFIRMED",
      "Appointment confirmed",
      `${a.doctor.name} · ${format(parseISO(a.startTime), "EEE dd MMM, h:mm a")}`,
      "/portal/appointments",
      ["EMAIL", "SMS", "IN_APP"],
    );
  }
  if (next === AppointmentStatus.COMPLETED) ensureDraftInvoice(ctx, a);
  return ok(a, "Status updated");
});

/** Creates an empty draft invoice for a patient (walk-in services, inpatient stays). */
function newDraftInvoice(
  ctx: Ctx,
  patient: { id: string; firstName: string; lastName: string; mrn: string },
  hospitalId: string,
): Invoice {
  const cfg = ctx.db.billingConfigs.find((c) => c.hospitalId === hospitalId)!;
  const inv: Invoice = {
    id: uid("inv"),
    number: `INV-${cfg.invoicePrefix}-${++ctx.db.counters.invoice!}`,
    hospitalId,
    patient: { id: patient.id, name: name(patient), mrn: patient.mrn },
    status: "DRAFT",
    items: [],
    subtotal: 0,
    taxRate: cfg.taxRate,
    tax: 0,
    total: 0,
    amountPaid: 0,
    balance: 0,
    payments: [],
    createdAt: ctx.now.toISOString(),
    dueDate: format(addDays(ctx.now, cfg.paymentTermsDays), "yyyy-MM-dd"),
  };
  ctx.db.invoices.push(inv);
  audit(ctx, "CREATE", "Invoice", inv.id, `Generated invoice ${inv.number}`);
  return inv;
}

function ensureDraftInvoice(ctx: Ctx, a: Appointment): Invoice {
  const existing = ctx.db.invoices.find((i) => i.appointmentId === a.id);
  if (existing) return existing;
  const doc = ctx.db.doctors.find((d) => d.id === a.doctorId)!;
  const cfg = ctx.db.billingConfigs.find((c) => c.hospitalId === a.hospitalId)!;
  const inv: Invoice = {
    id: uid("inv"),
    number: `INV-${cfg.invoicePrefix}-${++ctx.db.counters.invoice!}`,
    hospitalId: a.hospitalId,
    appointmentId: a.id,
    patient: a.patient,
    doctorName: a.doctor.name,
    status: "DRAFT",
    items: [
      {
        id: uid("ini"),
        category: "CONSULTATION",
        description: `Consultation — ${a.doctor.name}`,
        quantity: 1,
        unitPrice: doc.consultationFee,
        amount: doc.consultationFee,
      },
    ],
    subtotal: 0,
    taxRate: cfg.taxRate,
    tax: 0,
    total: 0,
    amountPaid: 0,
    balance: 0,
    payments: [],
    createdAt: ctx.now.toISOString(),
    dueDate: format(addDays(ctx.now, cfg.paymentTermsDays), "yyyy-MM-dd"),
  };
  recalcInvoice(inv);
  ctx.db.invoices.push(inv);
  a.invoiceId = inv.id;
  return inv;
}

/** Patient's most recent open (DRAFT) invoice, or a new one. Issued/paid invoices are never changed. */
function openDraftInvoice(
  ctx: Ctx,
  patient: { id: string; firstName: string; lastName: string; mrn: string },
  hospitalId: string,
): Invoice {
  return (
    [...ctx.db.invoices]
      .filter(
        (i) => i.patient.id === patient.id && i.hospitalId === hospitalId && i.status === "DRAFT",
      )
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0] ??
    newDraftInvoice(ctx, patient, hospitalId)
  );
}

function addInvoiceLine(
  ctx: Ctx,
  a: Appointment | undefined,
  line: Omit<Invoice["items"][number], "id" | "amount">,
) {
  if (!a) return;
  let inv = ensureDraftInvoice(ctx, a);
  if (inv.status !== "DRAFT") {
    // The visit's invoice is already issued or paid — bill the new charge separately.
    const patient = ctx.db.patients.find((p) => p.id === a.patient.id);
    if (!patient) return;
    inv = openDraftInvoice(ctx, patient, a.hospitalId);
    inv.doctorName ??= a.doctor.name;
  }
  inv.items.push({ ...line, id: uid("ini"), amount: lineAmount(line) });
  recalcInvoice(inv);
}

/* ═════════════════════════ EMR (PRD §7.3) ═════════════════════════ */

route("GET", "/icd10", (ctx) => {
  requireUser(ctx);
  const q = ctx.query.get("search") ?? "";
  return ok(
    ICD10_CODES.filter((c) => !q || like(c.code, q) || like(c.description, q)).slice(0, 15),
  );
});

route("POST", "/medical-records", (ctx) => {
  const u = requireRole(ctx, Role.DOCTOR);
  const b = ctx.body;
  const a = findScoped(ctx, ctx.db.appointments, b.appointmentId, "Appointment");
  if (a.doctorId !== doctorIdForUser(ctx))
    throw new HttpError(403, "FORBIDDEN", "Only the treating doctor can document this encounter.");
  if (ctx.db.medicalRecords.some((r) => r.appointmentId === a.id))
    throw new HttpError(
      409,
      "RECORD_EXISTS",
      "A medical record already exists for this encounter — add an addendum instead.",
    );
  const doc = ctx.db.doctors.find((d) => d.id === a.doctorId)!;
  const vitals = { ...b.vitals, bmi: calculateBmi(b.vitals?.heightCm, b.vitals?.weightKg) };
  const rec = {
    ...b,
    vitals,
    id: uid("emr"),
    hospitalId: a.hospitalId,
    patientId: a.patientId,
    doctorId: a.doctorId,
    doctorName: `Dr. ${name(doc)}`,
    departmentName: a.department.name,
    createdAt: ctx.now.toISOString(),
    attachments: b.attachments ?? [],
    addenda: [],
    labOrderIds: [],
  };
  ctx.db.medicalRecords.push(rec);
  a.medicalRecordId = rec.id;
  // Keep patient allergy list in sync
  const patient = ctx.db.patients.find((p) => p.id === a.patientId);
  if (patient)
    patient.allergies = Array.from(
      new Set([
        ...patient.allergies,
        ...(b.allergies ?? []).map((x: { substance: string }) => x.substance),
      ]),
    );
  audit(ctx, "CREATE", "MedicalRecord", rec.id, `Created medical record for ${a.patient.name}`);
  void u;
  return created(rec, "Medical record saved");
});

route("GET", "/medical-records/:patientId", (ctx) => {
  requireRole(ctx, Role.DOCTOR, Role.NURSE, Role.PATIENT);
  assertPatientAccess(ctx, ctx.params.patientId!);
  findScoped(ctx, ctx.db.patients, ctx.params.patientId!, "Patient");
  const list = scope(ctx, ctx.db.medicalRecords).filter(
    (r) => r.patientId === ctx.params.patientId,
  );
  return ok(sortBy(list, (r) => r.createdAt));
});

route("GET", "/medical-records/:patientId/:recordId", (ctx) => {
  requireRole(ctx, Role.DOCTOR, Role.NURSE, Role.PATIENT);
  assertPatientAccess(ctx, ctx.params.patientId!);
  const r = findScoped(ctx, ctx.db.medicalRecords, ctx.params.recordId!, "Medical record");
  if (r.patientId !== ctx.params.patientId)
    throw new HttpError(404, "NOT_FOUND", "Medical record not found.");
  return ok(r);
});

route("POST", "/medical-records/:patientId/:recordId/addenda", (ctx) => {
  const u = requireRole(ctx, Role.DOCTOR);
  const r = findScoped(ctx, ctx.db.medicalRecords, ctx.params.recordId!, "Medical record");
  const add = {
    id: uid("add"),
    authorName: `Dr. ${name(u)}`,
    note: ctx.body.note,
    createdAt: ctx.now.toISOString(),
  };
  r.addenda.push(add); // append-only — past entries are never edited or deleted
  audit(ctx, "UPDATE", "MedicalRecord", r.id, "Added addendum");
  return created(r, "Addendum added");
});

route("POST", "/medical-records/:patientId/:recordId/attachments", (ctx) => {
  requireRole(ctx, Role.DOCTOR);
  const r = findScoped(ctx, ctx.db.medicalRecords, ctx.params.recordId!, "Medical record");
  const att = { id: uid("att"), ...ctx.body, uploadedAt: ctx.now.toISOString() };
  r.attachments.push(att);
  audit(ctx, "UPDATE", "MedicalRecord", r.id, `Attached ${att.name}`);
  return created(r, "File attached");
});

route("GET", "/appointments/:id/encounter", (ctx) => {
  requireRole(ctx, Role.DOCTOR, Role.NURSE);
  const a = findScoped(ctx, ctx.db.appointments, ctx.params.id!, "Appointment");
  const record = ctx.db.medicalRecords.find((r) => r.appointmentId === a.id) ?? null;
  const prescription = record?.prescriptionId
    ? (ctx.db.prescriptions.find((p) => p.id === record.prescriptionId) ?? null)
    : null;
  const labOrders = record ? ctx.db.labOrders.filter((l) => record.labOrderIds.includes(l.id)) : [];
  const patient = ctx.db.patients.find((p) => p.id === a.patientId)!;
  const history = sortBy(
    ctx.db.medicalRecords.filter((r) => r.patientId === a.patientId && r.appointmentId !== a.id),
    (r) => r.createdAt,
  ).slice(0, 5);
  const latestVitals =
    sortBy(
      ctx.db.vitals.filter((v) => v.patientId === a.patientId),
      (v) => v.recordedAt,
    )[0] ?? null;
  return ok({ appointment: a, patient, record, prescription, labOrders, history, latestVitals });
});

/* ═════════════════════════ NURSING ═════════════════════════ */

route("GET", "/vitals", (ctx) => {
  requireRole(ctx, Role.NURSE, Role.DOCTOR);
  let list = ctx.db.vitals.filter((v) =>
    scope(ctx, ctx.db.patients).some((p) => p.id === v.patientId),
  );
  if (ctx.query.get("patientId"))
    list = list.filter((v) => v.patientId === ctx.query.get("patientId"));
  return paged(
    sortBy(list, (v) => v.recordedAt),
    ctx.query,
  );
});

route("POST", "/vitals", (ctx) => {
  const u = requireRole(ctx, Role.NURSE);
  const p = findScoped(ctx, ctx.db.patients, ctx.body.patientId, "Patient");
  const bed = ctx.db.wards
    .flatMap((w) => w.beds.map((b) => ({ w, b })))
    .find((x) => x.b.patientId === p.id);
  const v = {
    id: uid("vit"),
    patientId: p.id,
    patientName: name(p),
    wardName: bed?.w.name,
    bedNumber: bed?.b.number,
    vitals: {
      ...ctx.body.vitals,
      bmi: calculateBmi(ctx.body.vitals?.heightCm, ctx.body.vitals?.weightKg),
    },
    recordedBy: name(u),
    recordedAt: ctx.now.toISOString(),
    notes: ctx.body.notes,
  };
  ctx.db.vitals.unshift(v);
  audit(ctx, "CREATE", "Vitals", v.id, `Recorded vitals for ${v.patientName}`);
  return created(v, "Vitals recorded");
});

route("GET", "/medication-administrations", (ctx) => {
  requireRole(ctx, Role.NURSE, Role.DOCTOR);
  let list = ctx.db.medicationAdministrations.filter((v) =>
    scope(ctx, ctx.db.patients).some((p) => p.id === v.patientId),
  );
  if (ctx.query.get("patientId"))
    list = list.filter((v) => v.patientId === ctx.query.get("patientId"));
  return paged(
    sortBy(list, (v) => v.administeredAt),
    ctx.query,
  );
});

route("POST", "/medication-administrations", (ctx) => {
  const u = requireRole(ctx, Role.NURSE);
  const p = findScoped(ctx, ctx.db.patients, ctx.body.patientId, "Patient");
  const m = { ...ctx.body, id: uid("mar"), patientName: name(p), nurseName: name(u) };
  ctx.db.medicationAdministrations.unshift(m);
  audit(
    ctx,
    "CREATE",
    "MedicationAdministration",
    m.id,
    `Medication note for ${m.patientName}: ${m.medicine}`,
  );
  return created(m, "Medication administration recorded");
});

route("GET", "/wards", (ctx) => {
  requireRole(ctx, Role.NURSE, Role.HOSPITAL_ADMIN, Role.DOCTOR, Role.RECEPTIONIST);
  return ok(scope(ctx, ctx.db.wards));
});

route("POST", "/wards", (ctx) => {
  const admin = requireRole(ctx, Role.HOSPITAL_ADMIN);
  const b = ctx.body;
  const dept = findScoped(ctx, ctx.db.departments, b.departmentId, "Department");
  const w = {
    id: uid("wrd"),
    hospitalId: admin.hospitalId!,
    departmentId: dept.id,
    departmentName: dept.name,
    name: b.name,
    floor: dept.floor,
    type: b.type,
    dailyRate: b.dailyRate,
    beds: Array.from({ length: b.bedCount }, (_, i) => ({
      id: uid("bed"),
      number: `${b.prefix}-${String(i + 1).padStart(2, "0")}`,
      status: "AVAILABLE" as const,
    })),
  };
  ctx.db.wards.push(w);
  dept.totalBeds += b.bedCount;
  audit(ctx, "CREATE", "Ward", w.id, `Created ward ${w.name} with ${b.bedCount} beds`);
  return created(w, "Ward created");
});

route("PATCH", "/wards/:wardId/beds/:bedId", (ctx) => {
  requireRole(ctx, Role.NURSE, Role.HOSPITAL_ADMIN);
  const w = findScoped(ctx, ctx.db.wards, ctx.params.wardId!, "Ward");
  const bed = w.beds.find((b) => b.id === ctx.params.bedId);
  if (!bed) throw new HttpError(404, "NOT_FOUND", "Bed not found.");
  const { status, patientId } = ctx.body;
  let dischargeNote = "";
  if (status === "OCCUPIED") {
    const p = findScoped(ctx, ctx.db.patients, patientId, "Patient");
    if (ctx.db.wards.some((x) => x.beds.some((b) => b.patientId === p.id)))
      throw new HttpError(409, "ALREADY_ADMITTED", `${name(p)} already occupies a bed.`);
    Object.assign(bed, {
      status,
      patientId: p.id,
      patientName: name(p),
      admittedAt: ctx.now.toISOString(),
    });
  } else {
    // Discharge: bill the stay to the patient's open draft invoice (PRD §7.7 — room charges).
    if (bed.status === "OCCUPIED" && bed.patientId && bed.admittedAt) {
      const patient = ctx.db.patients.find((p) => p.id === bed.patientId);
      if (patient) {
        const { days, amount } = roomStayCharge(bed.admittedAt, ctx.now, w.dailyRate);
        const inv = openDraftInvoice(ctx, patient, w.hospitalId);
        inv.items.push({
          id: uid("ini"),
          category: "ROOM",
          description: `Room charges — ${w.name}, bed ${bed.number} (${days} day${days > 1 ? "s" : ""})`,
          quantity: days,
          unitPrice: w.dailyRate,
          amount: amount,
        });
        recalcInvoice(inv);
        audit(
          ctx,
          "UPDATE",
          "Invoice",
          inv.id,
          `Added room charges ${days}d × ₹${w.dailyRate} to ${inv.number}`,
        );
        dischargeNote = ` · ${formatCurrency(amount, true)} room charges (${days} day${days > 1 ? "s" : ""}) added to ${inv.number}`;
      }
    }
    Object.assign(bed, {
      status,
      patientId: undefined,
      patientName: undefined,
      admittedAt: undefined,
    });
  }
  const dept = ctx.db.departments.find((d) => d.id === w.departmentId);
  if (dept)
    dept.occupiedBeds = ctx.db.wards
      .filter((x) => x.departmentId === dept.id)
      .flatMap((x) => x.beds)
      .filter((b) => b.status === "OCCUPIED").length;
  audit(ctx, "UPDATE", "Bed", bed.id, `Bed ${bed.number} → ${status}`);
  return ok(w, dischargeNote ? `Patient discharged${dischargeNote}` : "Bed updated");
});

/* ═════════════════════════ PRESCRIPTIONS (PRD §7.4) ═════════════════════════ */

route("POST", "/prescriptions", (ctx) => {
  requireRole(ctx, Role.DOCTOR);
  const b = ctx.body;
  const rec = findScoped(ctx, ctx.db.medicalRecords, b.medicalRecordId, "Medical record");
  if (rec.prescriptionId)
    throw new HttpError(
      409,
      "PRESCRIPTION_EXISTS",
      "A prescription has already been issued for this encounter.",
    );
  const doc = ctx.db.doctors.find((d) => d.id === rec.doctorId)!;
  const patient = ctx.db.patients.find((p) => p.id === rec.patientId)!;
  const hospital = ctx.db.hospitals.find((h) => h.id === rec.hospitalId)!;
  const perDay = { OD: 1, BD: 2, TDS: 3, QID: 4, SOS: 1 } as const;
  const rx = {
    id: uid("rx"),
    number: `RX-${++ctx.db.counters.prescription!}`,
    hospitalId: rec.hospitalId,
    medicalRecordId: rec.id,
    appointmentId: rec.appointmentId,
    patient: { id: patient.id, name: name(patient), mrn: patient.mrn },
    doctor: {
      id: doc.id,
      name: `Dr. ${name(doc)}`,
      specialisation: doc.specialisation,
      registrationNumber: doc.registrationNumber,
      qualification: doc.qualification,
      signatureUrl: doc.signatureUrl,
    },
    hospitalName: hospital.name,
    diagnosisSummary: rec.diagnoses
      .map((d) => `${d.description}${d.icd10Code ? ` (${d.icd10Code})` : ""}`)
      .join("; "),
    items: b.items.map(
      (i: { form: string; frequency: keyof typeof perDay; durationDays: number }) => ({
        ...i,
        id: uid("rxi"),
        quantity:
          i.form === "TABLET" || i.form === "CAPSULE" ? perDay[i.frequency] * i.durationDays : 1,
      }),
    ),
    notes: b.notes,
    status: "ISSUED" as const,
    createdAt: ctx.now.toISOString(),
  };
  ctx.db.prescriptions.push(rx);
  rec.prescriptionId = rx.id;
  audit(
    ctx,
    "CREATE",
    "Prescription",
    rx.id,
    `Issued prescription ${rx.number} for ${rx.patient.name}`,
  );
  return created(rx, "Prescription issued");
});

route("GET", "/prescriptions", (ctx) => {
  const u = requireRole(ctx, Role.DOCTOR, Role.PHARMACIST, Role.PATIENT, Role.HOSPITAL_ADMIN);
  let list = scope(ctx, ctx.db.prescriptions);
  if (u.role === Role.PATIENT) list = list.filter((p) => p.patient.id === patientIdForUser(ctx));
  if (ctx.query.get("doctorId") === "me")
    list = list.filter((p) => p.doctor.id === doctorIdForUser(ctx));
  if (ctx.query.get("patientId"))
    list = list.filter((p) => p.patient.id === ctx.query.get("patientId"));
  if (ctx.query.get("status")) {
    const s = ctx.query.get("status")!.split(",");
    list = list.filter((p) => s.includes(p.status));
  }
  const search = ctx.query.get("search");
  if (search)
    list = list.filter(
      (p) => like(p.patient.name, search) || like(p.number, search) || like(p.patient.mrn, search),
    );
  return paged(
    sortBy(list, (p) => p.createdAt),
    ctx.query,
  );
});

route("GET", "/prescriptions/:id", (ctx) => {
  requireRole(ctx, Role.DOCTOR, Role.PHARMACIST, Role.PATIENT, Role.HOSPITAL_ADMIN);
  const rx = findScoped(ctx, ctx.db.prescriptions, ctx.params.id!, "Prescription");
  assertPatientAccess(ctx, rx.patient.id);
  return ok(rx);
});

route("PATCH", "/prescriptions/:id/verify", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const rx = findScoped(ctx, ctx.db.prescriptions, ctx.params.id!, "Prescription");
  if (rx.status !== "ISSUED")
    throw new HttpError(
      422,
      "INVALID_TRANSITION",
      "Only newly issued prescriptions can be verified.",
    );
  rx.status = "VERIFIED";
  rx.verifiedAt = ctx.now.toISOString();
  audit(ctx, "UPDATE", "Prescription", rx.id, `Verified ${rx.number}`);
  return ok(rx, "Prescription verified");
});

function buildDispensePlan(ctx: Ctx, rxId: string) {
  const rx = findScoped(ctx, ctx.db.prescriptions, rxId, "Prescription");
  return {
    rx,
    plan: rx.items.map((item) => {
      const med = ctx.db.medicines.find(
        (m) => m.id === item.medicineId && m.hospitalId === rx.hospitalId,
      );
      const remaining = item.quantity - (item.dispensedQuantity ?? 0);
      if (!med) return { item, med: undefined, error: "Medicine not stocked", allocations: [] };
      try {
        const alloc = allocateFifo(med.batches, remaining, ctx.now);
        return { item, med, error: undefined, code: undefined, allocations: alloc };
      } catch (e) {
        const err = e as DispenseError;
        return { item, med, error: err.message, code: err.code, allocations: [] };
      }
    }),
  };
}

route("POST", "/prescriptions/:id/dispense/preview", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const { plan } = buildDispensePlan(ctx, ctx.params.id!);
  return ok(
    plan.map((p) => ({
      itemId: p.item.id,
      medicineName: p.item.medicineName,
      required: p.item.quantity - (p.item.dispensedQuantity ?? 0),
      error: p.error,
      code: p.code,
      allocations: p.allocations.map((a) => ({
        batchId: a.batch.id,
        batchNumber: a.batch.batchNumber,
        quantity: a.quantity,
        expiryDate: a.batch.expiryDate,
        mrp: a.batch.mrp,
      })),
    })),
  );
});

route("POST", "/prescriptions/:id/dispense", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const { rx, plan } = buildDispensePlan(ctx, ctx.params.id!);
  if (rx.status === "ISSUED")
    throw new HttpError(422, "NOT_VERIFIED", "Verify the prescription before dispensing.");
  if (rx.status === "DISPENSED")
    throw new HttpError(422, "ALREADY_DISPENSED", "This prescription is already fully dispensed.");
  const selected: string[] | undefined = ctx.body?.itemIds;
  const toDispense = plan.filter((p) => !selected || selected.includes(p.item.id));
  const failure = toDispense.find((p) => p.code === "EXPIRED_MEDICINE");
  if (failure)
    throw new HttpError(422, "EXPIRED_MEDICINE", `${failure.item.medicineName}: ${failure.error}`);
  let total = 0;
  for (const p of toDispense) {
    if (p.error) continue;
    for (const a of p.allocations) {
      a.batch.quantity -= a.quantity;
      total += a.quantity * a.batch.mrp;
    }
    p.item.dispensedQuantity =
      (p.item.dispensedQuantity ?? 0) + p.allocations.reduce((s, a) => s + a.quantity, 0);
  }
  const all = rx.items.every((i) => (i.dispensedQuantity ?? 0) >= i.quantity);
  rx.status = all ? "DISPENSED" : "PARTIALLY_DISPENSED";
  rx.dispensedAt = ctx.now.toISOString();
  const appt = ctx.db.appointments.find((a) => a.id === rx.appointmentId);
  if (total > 0)
    addInvoiceLine(ctx, appt, {
      category: "PHARMACY",
      description: `Pharmacy — ${rx.number}`,
      quantity: 1,
      unitPrice: Math.round(total * 100) / 100,
    });
  audit(ctx, "UPDATE", "Prescription", rx.id, `Dispensed ${rx.number}`);
  const patient = ctx.db.patients.find((p) => p.id === rx.patient.id);
  notify(
    ctx,
    [patient?.userId],
    "PRESCRIPTION_READY",
    "Prescription ready",
    `Your medicines for ${rx.number} are ready for collection at the pharmacy.`,
    "/portal/prescriptions",
    ["SMS", "IN_APP"],
  );
  // Low-stock alerts after dispensing
  for (const p of toDispense) {
    if (!p.med) continue;
    const d = deriveMedicine(p.med, ctx.now);
    if (d.isLowStock) {
      notify(
        ctx,
        usersByRole(ctx, rx.hospitalId, Role.PHARMACIST, Role.HOSPITAL_ADMIN),
        "LOW_STOCK_ALERT",
        "Low stock alert",
        `${d.name} is below its reorder level (${d.totalStock}/${d.reorderLevel}).`,
        "/pharmacy/inventory",
        ["EMAIL", "IN_APP"],
      );
    }
  }
  return ok(rx, all ? "Prescription dispensed" : "Partially dispensed");
});

/* ═════════════════════════ LABORATORY (PRD §7.5) ═════════════════════════ */

route("GET", "/lab-tests", (ctx) => {
  requireUser(ctx);
  const s = ctx.query.get("search") ?? "";
  return ok(ctx.db.labTests.filter((t) => !s || like(t.name, s) || like(t.code, s)));
});

route("POST", "/lab-orders", (ctx) => {
  const u = requireRole(ctx, Role.DOCTOR);
  const b = ctx.body;
  const rec = findScoped(ctx, ctx.db.medicalRecords, b.medicalRecordId, "Medical record");
  const tests = ctx.db.labTests.filter((t) => b.testIds.includes(t.id));
  if (!tests.length) throw new HttpError(400, "VALIDATION_ERROR", "Select at least one test.");
  const patient = ctx.db.patients.find((p) => p.id === rec.patientId)!;
  const order: LabOrder = {
    id: uid("lab"),
    number: `LAB-${++ctx.db.counters.lab!}`,
    hospitalId: rec.hospitalId,
    medicalRecordId: rec.id,
    patient: { id: patient.id, name: name(patient), mrn: patient.mrn },
    doctor: { id: rec.doctorId, name: rec.doctorName },
    tests: tests.map((t) => ({ id: t.id, code: t.code, name: t.name, sampleType: t.sampleType })),
    priority: b.priority,
    status: "ORDERED",
    clinicalNotes: b.clinicalNotes,
    timeline: [{ status: "ORDERED", at: ctx.now.toISOString(), by: `Dr. ${name(u)}` }],
    createdAt: ctx.now.toISOString(),
    updatedAt: ctx.now.toISOString(),
  };
  ctx.db.labOrders.push(order);
  rec.labOrderIds.push(order.id);
  const appt = ctx.db.appointments.find((a) => a.id === rec.appointmentId);
  tests.forEach((t) =>
    addInvoiceLine(ctx, appt, {
      category: "LAB",
      description: `${t.name} (${t.code})`,
      quantity: 1,
      unitPrice: t.price,
    }),
  );
  audit(
    ctx,
    "CREATE",
    "LabOrder",
    order.id,
    `Ordered ${tests.map((t) => t.code).join(", ")} for ${order.patient.name}`,
  );
  return created(order, "Lab order created");
});

route("GET", "/lab-orders", (ctx) => {
  const u = requireRole(
    ctx,
    Role.DOCTOR,
    Role.LAB_TECHNICIAN,
    Role.RECEPTIONIST,
    Role.PATIENT,
    Role.NURSE,
  );
  let list = scope(ctx, ctx.db.labOrders);
  if (u.role === Role.PATIENT)
    list = list.filter((l) => l.patient.id === patientIdForUser(ctx) && l.status === "APPROVED"); // patients only see approved reports
  if (ctx.query.get("doctorId") === "me")
    list = list.filter((l) => l.doctor.id === doctorIdForUser(ctx));
  if (ctx.query.get("patientId"))
    list = list.filter((l) => l.patient.id === ctx.query.get("patientId"));
  if (ctx.query.get("status")) {
    const s = ctx.query.get("status")!.split(",");
    list = list.filter((l) => s.includes(l.status));
  }
  if (ctx.query.get("priority"))
    list = list.filter((l) => l.priority === ctx.query.get("priority"));
  const search = ctx.query.get("search");
  if (search)
    list = list.filter(
      (l) => like(l.patient.name, search) || like(l.number, search) || like(l.patient.mrn, search),
    );
  const prio = { STAT: 0, URGENT: 1, ROUTINE: 2 };
  const sorted =
    ctx.query.get("sort") === "priority"
      ? [...list].sort(
          (a, b) => prio[a.priority] - prio[b.priority] || a.createdAt.localeCompare(b.createdAt),
        )
      : sortBy(list, (l) => l.updatedAt);
  return paged(sorted, ctx.query);
});

route("GET", "/lab-orders/:id", (ctx) => {
  const u = requireUser(ctx);
  const l = findScoped(ctx, ctx.db.labOrders, ctx.params.id!, "Lab order");
  assertPatientAccess(ctx, l.patient.id);
  if (u.role === Role.PATIENT && l.status !== "APPROVED")
    throw new HttpError(404, "NOT_FOUND", "Report not available yet.");
  return ok(l);
});

function labTransition(
  ctx: Ctx,
  from: LabOrder["status"][],
  to: LabOrder["status"],
  roles: Role[],
) {
  const u = requireRole(ctx, ...roles);
  const l = findScoped(ctx, ctx.db.labOrders, ctx.params.id!, "Lab order");
  if (!from.includes(l.status))
    throw new HttpError(
      422,
      "INVALID_TRANSITION",
      `Order is ${l.status.replace(/_/g, " ").toLowerCase()}.`,
    );
  l.status = to;
  l.updatedAt = ctx.now.toISOString();
  l.timeline.push({ status: to, at: l.updatedAt, by: name(u) });
  return { u, l };
}

route("PATCH", "/lab-orders/:id/collect", (ctx) => {
  const { l } = labTransition(ctx, ["ORDERED"], "SAMPLE_COLLECTED", [
    Role.RECEPTIONIST,
    Role.LAB_TECHNICIAN,
  ]);
  audit(ctx, "UPDATE", "LabOrder", l.id, `Sample collected for ${l.number}`);
  return ok(l, "Sample marked as collected");
});

route("PATCH", "/lab-orders/:id/processing", (ctx) => {
  const { l } = labTransition(ctx, ["SAMPLE_COLLECTED"], "PROCESSING", [Role.LAB_TECHNICIAN]);
  audit(ctx, "UPDATE", "LabOrder", l.id, `Processing ${l.number}`);
  return ok(l, "Processing started");
});

route("PATCH", "/lab-orders/:id/result", (ctx) => {
  const { l } = labTransition(
    ctx,
    ["PROCESSING", "SAMPLE_COLLECTED", "REJECTED"],
    "RESULT_UPLOADED",
    [Role.LAB_TECHNICIAN],
  );
  const results = (ctx.body.results ?? []) as { testId: string; values: Record<string, string> }[];
  l.results = results.map((r) => {
    const test = ctx.db.labTests.find((t) => t.id === r.testId)!;
    return {
      testId: test.id,
      testName: test.name,
      values: test.parameters.map((p) => {
        const value = r.values[p.key] ?? "";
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
      }),
    };
  });
  if (ctx.body.reportFile)
    l.reportFile = { id: uid("att"), ...ctx.body.reportFile, uploadedAt: ctx.now.toISOString() };
  l.technicianRemarks = ctx.body.remarks;
  audit(ctx, "UPDATE", "LabOrder", l.id, `Uploaded lab result for ${l.number}`);
  return ok(l, "Results uploaded — sent for review");
});

route("PATCH", "/lab-orders/:id/review", (ctx) => {
  const u = requireRole(ctx, Role.LAB_TECHNICIAN);
  if (!u.isSeniorLabTech)
    throw new HttpError(403, "FORBIDDEN", "Only a senior lab technologist can approve reports.");
  const approve = ctx.body.decision === "APPROVE";
  const { l } = labTransition(ctx, ["RESULT_UPLOADED"], approve ? "APPROVED" : "REJECTED", [
    Role.LAB_TECHNICIAN,
  ]);
  l.reviewRemarks = ctx.body.remarks;
  audit(
    ctx,
    "UPDATE",
    "LabOrder",
    l.id,
    `${approve ? "Approved" : "Rejected"} lab report ${l.number}`,
  );
  if (approve) {
    const patient = ctx.db.patients.find((p) => p.id === l.patient.id);
    const doctor = ctx.db.doctors.find((d) => d.id === l.doctor.id);
    const critical = l.results?.some((r) => r.values.some((v) => v.flag === "CRITICAL"));
    notify(
      ctx,
      [doctor?.userId],
      "LAB_REPORT_APPROVED",
      critical ? "⚠ Critical lab result" : "Lab report approved",
      `${l.tests.map((t) => t.name).join(", ")} for ${l.patient.name}`,
      "/doctor/lab-orders",
      ["EMAIL", "IN_APP"],
    );
    notify(
      ctx,
      [patient?.userId],
      "LAB_REPORT_APPROVED",
      "Your lab report is ready",
      `${l.tests.map((t) => t.name).join(", ")} results are available.`,
      "/portal/reports",
      ["EMAIL", "IN_APP"],
    );
  }
  return ok(l, approve ? "Report approved and released" : "Report returned to technician");
});

/* ═════════════════════════ PHARMACY (PRD §7.6) ═════════════════════════ */

route("GET", "/medicines", (ctx) => {
  requireRole(ctx, Role.PHARMACIST, Role.DOCTOR, Role.HOSPITAL_ADMIN);
  const search = ctx.query.get("search") ?? "";
  let list = scope(ctx, ctx.db.medicines).map((m) => deriveMedicine(m, ctx.now));
  if (search)
    list = list.filter(
      (m) => like(m.name, search) || like(m.genericName, search) || like(m.category, search),
    );
  if (ctx.query.get("form")) list = list.filter((m) => m.form === ctx.query.get("form"));
  if (ctx.query.get("lowStock") === "true") list = list.filter((m) => m.isLowStock);
  if (ctx.query.get("expiring") === "true")
    list = list.filter((m) =>
      m.batches.some(
        (b) => !b.quarantined && b.quantity > 0 && daysToExpiry(b, ctx.now) <= EXPIRY_WARNING_DAYS,
      ),
    );
  return paged(
    list.sort((a, b) => a.name.localeCompare(b.name)),
    ctx.query,
  );
});

route("POST", "/medicines", (ctx) => {
  const u = requireRole(ctx, Role.PHARMACIST);
  const m = {
    ...ctx.body,
    id: uid("med"),
    hospitalId: u.hospitalId!,
    batches: [],
    totalStock: 0,
    isLowStock: true,
  };
  ctx.db.medicines.push(m);
  audit(ctx, "CREATE", "Medicine", m.id, `Added medicine ${m.name}`);
  return created(m, "Medicine added");
});

route("GET", "/medicines/:id", (ctx) => {
  requireRole(ctx, Role.PHARMACIST, Role.DOCTOR, Role.HOSPITAL_ADMIN);
  return ok(deriveMedicine(findScoped(ctx, ctx.db.medicines, ctx.params.id!, "Medicine"), ctx.now));
});

route("PATCH", "/medicines/:id", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const m = findScoped(ctx, ctx.db.medicines, ctx.params.id!, "Medicine");
  if (typeof ctx.body.reorderLevel === "number") m.reorderLevel = ctx.body.reorderLevel;
  audit(ctx, "UPDATE", "Medicine", m.id, `Reorder level for ${m.name} → ${m.reorderLevel}`);
  return ok(deriveMedicine(m, ctx.now), "Medicine updated");
});

route("POST", "/medicines/:id/batches", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const m = findScoped(ctx, ctx.db.medicines, ctx.params.id!, "Medicine");
  if (m.batches.some((b) => b.batchNumber === ctx.body.batchNumber))
    throw new HttpError(409, "BATCH_EXISTS", "This batch number already exists.");
  const batch = {
    ...ctx.body,
    id: uid("bat"),
    quarantined: isExpired(ctx.body, ctx.now),
    receivedAt: ctx.now.toISOString(),
  };
  m.batches.push(batch);
  audit(
    ctx,
    "CREATE",
    "MedicineBatch",
    batch.id,
    `Received batch ${batch.batchNumber} of ${m.name} (${batch.quantity})`,
  );
  return created(deriveMedicine(m, ctx.now), "Stock received");
});

route("PATCH", "/medicines/:id/batches/:batchId/quarantine", (ctx) => {
  requireRole(ctx, Role.PHARMACIST);
  const m = findScoped(ctx, ctx.db.medicines, ctx.params.id!, "Medicine");
  const b = m.batches.find((x) => x.id === ctx.params.batchId);
  if (!b) throw new HttpError(404, "NOT_FOUND", "Batch not found.");
  b.quarantined = ctx.body.quarantined ?? true;
  if (!b.quarantined && isExpired(b, ctx.now))
    throw new HttpError(
      422,
      "EXPIRED_MEDICINE",
      "Expired stock cannot be released from quarantine.",
    );
  audit(
    ctx,
    "UPDATE",
    "MedicineBatch",
    b.id,
    `${b.quarantined ? "Quarantined" : "Released"} batch ${b.batchNumber}`,
  );
  return ok(deriveMedicine(m, ctx.now), b.quarantined ? "Batch quarantined" : "Batch released");
});

/* ═════════════════════════ BILLING (PRD §7.7) ═════════════════════════ */

route("GET", "/billing-config", (ctx) => {
  const u = requireRole(ctx, Role.HOSPITAL_ADMIN, Role.ACCOUNTANT, Role.RECEPTIONIST);
  return ok(ctx.db.billingConfigs.find((c) => c.hospitalId === u.hospitalId));
});

route("PUT", "/billing-config", (ctx) => {
  const u = requireRole(ctx, Role.HOSPITAL_ADMIN);
  const idx = ctx.db.billingConfigs.findIndex((c) => c.hospitalId === u.hospitalId);
  const next = { ...ctx.body, hospitalId: u.hospitalId! };
  ctx.db.billingConfigs[idx] = next;
  audit(ctx, "UPDATE", "BillingConfig", u.hospitalId!, "Updated billing configuration");
  return ok(next, "Billing configuration saved");
});

route("GET", "/invoices", (ctx) => {
  const u = requireRole(ctx, Role.RECEPTIONIST, Role.ACCOUNTANT, Role.HOSPITAL_ADMIN, Role.PATIENT);
  let list = scope(ctx, ctx.db.invoices);
  if (u.role === Role.PATIENT)
    list = list.filter((i) => i.patient.id === patientIdForUser(ctx) && i.status !== "DRAFT");
  if (ctx.query.get("status")) {
    const s = ctx.query.get("status")!.split(",");
    list = list.filter((i) => s.includes(i.status));
  }
  if (ctx.query.get("patientId"))
    list = list.filter((i) => i.patient.id === ctx.query.get("patientId"));
  const search = ctx.query.get("search");
  if (search)
    list = list.filter(
      (i) => like(i.number, search) || like(i.patient.name, search) || like(i.patient.mrn, search),
    );
  if (ctx.query.get("from"))
    list = list.filter(
      (i) => i.createdAt >= startOfDay(parseISO(ctx.query.get("from")!)).toISOString(),
    );
  if (ctx.query.get("to"))
    list = list.filter(
      (i) => i.createdAt <= endOfDay(parseISO(ctx.query.get("to")!)).toISOString(),
    );
  return paged(
    sortBy(list, (i) => i.createdAt),
    ctx.query,
  );
});

route("POST", "/invoices", (ctx) => {
  const u = requireRole(ctx, Role.RECEPTIONIST, Role.ACCOUNTANT);
  const patient = findScoped(ctx, ctx.db.patients, ctx.body.patientId, "Patient");
  if (ctx.body.appointmentId) {
    const a = findScoped(ctx, ctx.db.appointments, ctx.body.appointmentId, "Appointment");
    const existing = ctx.db.invoices.find((i) => i.appointmentId === a.id);
    if (existing)
      throw new HttpError(
        409,
        "INVOICE_EXISTS",
        `Invoice ${existing.number} already exists for this visit.`,
      );
    const inv = ensureDraftInvoice(ctx, a);
    audit(ctx, "CREATE", "Invoice", inv.id, `Generated invoice ${inv.number}`);
    return created(inv, "Draft invoice created");
  }
  const inv = newDraftInvoice(ctx, patient, u.hospitalId!);
  return created(inv, "Draft invoice created");
});

route("GET", "/invoices/:id", (ctx) => {
  const u = requireRole(ctx, Role.RECEPTIONIST, Role.ACCOUNTANT, Role.HOSPITAL_ADMIN, Role.PATIENT);
  const inv = findScoped(ctx, ctx.db.invoices, ctx.params.id!, "Invoice");
  assertPatientAccess(ctx, inv.patient.id);
  if (u.role === Role.PATIENT && inv.status === "DRAFT")
    throw new HttpError(404, "NOT_FOUND", "Invoice not found.");
  return ok(inv);
});

const editableInvoice = (ctx: Ctx) => {
  requireRole(ctx, Role.RECEPTIONIST, Role.ACCOUNTANT);
  const inv = findScoped(ctx, ctx.db.invoices, ctx.params.id!, "Invoice");
  if (inv.status !== "DRAFT")
    throw new HttpError(422, "INVOICE_LOCKED", "Finalised invoices cannot be edited.");
  return inv;
};

route("POST", "/invoices/:id/items", (ctx) => {
  const inv = editableInvoice(ctx);
  inv.items.push({ ...ctx.body, id: uid("ini"), amount: lineAmount(ctx.body) });
  recalcInvoice(inv);
  audit(ctx, "UPDATE", "Invoice", inv.id, `Added line "${ctx.body.description}" to ${inv.number}`);
  return ok(inv, "Line item added");
});

route("DELETE", "/invoices/:id/items/:itemId", (ctx) => {
  const inv = editableInvoice(ctx);
  inv.items = inv.items.filter((i) => i.id !== ctx.params.itemId);
  recalcInvoice(inv);
  audit(ctx, "DELETE", "Invoice", inv.id, `Removed a line from ${inv.number}`);
  return ok(inv, "Line item removed");
});

route("PATCH", "/invoices/:id/finalise", (ctx) => {
  const inv = editableInvoice(ctx);
  if (!inv.items.length)
    throw new HttpError(422, "EMPTY_INVOICE", "Add at least one line item before finalising.");
  // Billing integrity check: the total must equal the sum of line items.
  const check = calculateInvoiceTotals(inv.items, inv.taxRate);
  if (check.total !== inv.total)
    throw new HttpError(500, "BILLING_INTEGRITY", "Invoice total does not match its line items.");
  inv.status = "FINALISED";
  inv.finalisedAt = ctx.now.toISOString();
  recalcInvoice(inv);
  audit(ctx, "UPDATE", "Invoice", inv.id, `Finalised invoice ${inv.number}`);
  const patient = ctx.db.patients.find((p) => p.id === inv.patient.id);
  notify(
    ctx,
    [patient?.userId],
    "INVOICE_GENERATED",
    "New invoice",
    `${inv.number} for ${formatCurrency(inv.total, true)} is ready for payment.`,
    `/portal/invoices/${inv.id}`,
    ["EMAIL", "IN_APP"],
  );
  return ok(inv, "Invoice finalised and shared with patient");
});

function settlePayment(ctx: Ctx, inv: Invoice, pay: Payment) {
  pay.status = "SUCCEEDED";
  inv.payments.push(pay);
  ctx.db.payments.push(pay);
  recalcInvoice(inv);
  if (inv.status === "PAID") inv.paidAt = ctx.now.toISOString();
  const patient = ctx.db.patients.find((p) => p.id === inv.patient.id);
  notify(
    ctx,
    [patient?.userId],
    "PAYMENT_RECEIVED",
    "Payment received",
    `${formatCurrency(pay.amount, true)} received for ${inv.number}. Receipt emailed.`,
    `/portal/invoices/${inv.id}`,
    ["EMAIL", "SMS"],
  );
}

route("POST", "/invoices/:id/payments/cash", (ctx) => {
  requireRole(ctx, Role.RECEPTIONIST, Role.ACCOUNTANT);
  const inv = findScoped(ctx, ctx.db.invoices, ctx.params.id!, "Invoice");
  if (inv.status === "DRAFT")
    throw new HttpError(422, "NOT_FINALISED", "Finalise the invoice before taking payment.");
  const amount = Number(ctx.body.amount);
  if (!(amount > 0) || amount > inv.balance)
    throw new HttpError(400, "INVALID_AMOUNT", `Amount must be between ₹1 and ₹${inv.balance}.`);
  const pay: Payment = {
    id: uid("pay"),
    invoiceId: inv.id,
    invoiceNumber: inv.number,
    patientName: inv.patient.name,
    amount,
    method: "CASH",
    status: "PENDING",
    reconciled: false,
    createdAt: ctx.now.toISOString(),
  };
  settlePayment(ctx, inv, pay);
  audit(ctx, "CREATE", "Payment", pay.id, `Cash payment ₹${amount} for ${inv.number}`);
  return created(inv, "Cash payment recorded");
});

/** Creates a gateway checkout session. The real API returns a Stripe Checkout / Razorpay order. */
route("POST", "/payments/checkout", (ctx) => {
  requireRole(ctx, Role.PATIENT, Role.RECEPTIONIST, Role.ACCOUNTANT);
  const inv = findScoped(ctx, ctx.db.invoices, ctx.body.invoiceId, "Invoice");
  assertPatientAccess(ctx, inv.patient.id);
  if (inv.status === "PAID")
    throw new HttpError(422, "ALREADY_PAID", "This invoice is already paid.");
  if (inv.status === "DRAFT")
    throw new HttpError(422, "NOT_FINALISED", "This invoice is not finalised yet.");
  const pending = {
    id: uid("pay"),
    invoiceId: inv.id,
    method: ctx.body.method,
    amount: inv.balance,
  };
  (ctx.db as MockDb & { pendingCheckouts?: (typeof pending)[] }).pendingCheckouts = [
    ...((ctx.db as MockDb & { pendingCheckouts?: (typeof pending)[] }).pendingCheckouts ?? []),
    pending,
  ];
  return created({
    paymentId: pending.id,
    provider: ctx.body.method === "STRIPE_CARD" ? "STRIPE" : "RAZORPAY",
    amount: inv.balance,
    currency: "INR",
    orderId: `order_${pending.id}`,
  });
});

/**
 * MOCK ONLY — simulates the gateway calling our webhook (POST /payments/webhook/stripe) after
 * the customer completes payment. The client never marks an invoice paid itself.
 */
route(
  "POST",
  "/payments/mock-gateway/:paymentId",
  (ctx) => {
    const db = ctx.db as MockDb & {
      pendingCheckouts?: {
        id: string;
        invoiceId: string;
        method: Payment["method"];
        amount: number;
      }[];
    };
    const pending = db.pendingCheckouts?.find((p) => p.id === ctx.params.paymentId);
    if (!pending) throw new HttpError(404, "NOT_FOUND", "Checkout session not found.");
    db.pendingCheckouts = db.pendingCheckouts!.filter((p) => p !== pending);
    if (ctx.body?.outcome === "fail")
      throw new HttpError(
        402,
        "PAYMENT_DECLINED",
        "Your card was declined. Try another payment method.",
      );
    const inv = ctx.db.invoices.find((i) => i.id === pending.invoiceId)!;
    const pay: Payment = {
      id: pending.id,
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      patientName: inv.patient.name,
      amount: pending.amount,
      method: pending.method,
      status: "PENDING",
      gatewayReference: pending.method === "STRIPE_CARD" ? `pi_${pending.id}` : `pay_${pending.id}`,
      reconciled: false,
      createdAt: ctx.now.toISOString(),
    };
    settlePayment(ctx, inv, pay);
    return ok({ received: true });
  },
  true,
);

route("GET", "/payments", (ctx) => {
  requireRole(ctx, Role.ACCOUNTANT, Role.HOSPITAL_ADMIN);
  let list = ctx.db.payments.filter((p) =>
    scope(ctx, ctx.db.invoices).some((i) => i.id === p.invoiceId),
  );
  if (ctx.query.get("method")) list = list.filter((p) => p.method === ctx.query.get("method"));
  if (ctx.query.get("reconciled"))
    list = list.filter((p) => String(p.reconciled) === ctx.query.get("reconciled"));
  const search = ctx.query.get("search");
  if (search)
    list = list.filter(
      (p) =>
        like(p.invoiceNumber, search) ||
        like(p.patientName, search) ||
        like(p.gatewayReference, search),
    );
  return paged(
    sortBy(list, (p) => p.createdAt),
    ctx.query,
  );
});

route("PATCH", "/payments/:id/reconcile", (ctx) => {
  requireRole(ctx, Role.ACCOUNTANT);
  const p = ctx.db.payments.find((x) => x.id === ctx.params.id);
  if (!p) throw new HttpError(404, "NOT_FOUND", "Payment not found.");
  findScoped(ctx, ctx.db.invoices, p.invoiceId, "Invoice");
  p.reconciled = ctx.body.reconciled ?? true;
  audit(
    ctx,
    "UPDATE",
    "Payment",
    p.id,
    `${p.reconciled ? "Reconciled" : "Un-reconciled"} payment for ${p.invoiceNumber}`,
  );
  return ok(p, p.reconciled ? "Payment reconciled" : "Marked as unreconciled");
});

route("GET", "/insurance-claims", (ctx) => {
  requireRole(ctx, Role.ACCOUNTANT, Role.HOSPITAL_ADMIN);
  let list = scope(ctx, ctx.db.claims);
  if (ctx.query.get("status")) list = list.filter((c) => c.status === ctx.query.get("status"));
  const search = ctx.query.get("search");
  if (search)
    list = list.filter(
      (c) => like(c.number, search) || like(c.patient.name, search) || like(c.policyNumber, search),
    );
  return paged(
    sortBy(list, (c) => c.updatedAt),
    ctx.query,
  );
});

route("POST", "/insurance-claims", (ctx) => {
  const u = requireRole(ctx, Role.ACCOUNTANT);
  const inv = findScoped(ctx, ctx.db.invoices, ctx.body.invoiceId, "Invoice");
  if (inv.insuranceClaimId)
    throw new HttpError(409, "CLAIM_EXISTS", "A claim already exists for this invoice.");
  if (ctx.body.claimAmount > inv.total)
    throw new HttpError(400, "INVALID_AMOUNT", "Claim amount cannot exceed the invoice total.");
  const c = {
    ...ctx.body,
    id: uid("clm"),
    number: `CLM-${++ctx.db.counters.claim!}`,
    hospitalId: u.hospitalId!,
    invoiceNumber: inv.number,
    patient: inv.patient,
    status: "SUBMITTED",
    submittedAt: ctx.now.toISOString(),
    updatedAt: ctx.now.toISOString(),
  };
  ctx.db.claims.push(c);
  inv.insuranceClaimId = c.id;
  audit(ctx, "CREATE", "InsuranceClaim", c.id, `Submitted claim ${c.number} to ${c.tpaName}`);
  return created(c, "Claim submitted to TPA");
});

route("PATCH", "/insurance-claims/:id/status", (ctx) => {
  requireRole(ctx, Role.ACCOUNTANT);
  const c = findScoped(ctx, ctx.db.claims, ctx.params.id!, "Claim");
  const flow: Record<string, string[]> = {
    SUBMITTED: ["UNDER_REVIEW", "REJECTED"],
    UNDER_REVIEW: ["APPROVED", "REJECTED"],
    APPROVED: ["SETTLED"],
    REJECTED: [],
    SETTLED: [],
  };
  if (!flow[c.status]!.includes(ctx.body.status))
    throw new HttpError(
      422,
      "INVALID_TRANSITION",
      `Cannot move claim from ${c.status} to ${ctx.body.status}.`,
    );
  c.status = ctx.body.status;
  if (ctx.body.approvedAmount !== undefined) c.approvedAmount = ctx.body.approvedAmount;
  if (ctx.body.remarks) c.remarks = ctx.body.remarks;
  c.updatedAt = ctx.now.toISOString();
  if (c.status === "SETTLED" && c.approvedAmount) {
    const inv = ctx.db.invoices.find((i) => i.id === c.invoiceId);
    if (inv && inv.balance > 0) {
      const amount = Math.min(inv.balance, c.approvedAmount);
      inv.payments.push({
        id: uid("pay"),
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        patientName: inv.patient.name,
        amount,
        method: "RAZORPAY_NETBANKING",
        status: "SUCCEEDED",
        gatewayReference: `TPA-${c.number}`,
        reconciled: false,
        createdAt: ctx.now.toISOString(),
      });
      ctx.db.payments.push(inv.payments[inv.payments.length - 1]!);
      recalcInvoice(inv);
    }
  }
  audit(ctx, "UPDATE", "InsuranceClaim", c.id, `Claim ${c.number} → ${c.status}`);
  return ok(c, "Claim updated");
});

/* ═════════════════════════ ANALYTICS ═════════════════════════ */

route("GET", "/analytics/hospital-dashboard", (ctx) => {
  const u = requireRole(ctx, Role.HOSPITAL_ADMIN);
  const hid = u.hospitalId!;
  const today = format(ctx.now, "yyyy-MM-dd");
  const yday = format(subDays(ctx.now, 1), "yyyy-MM-dd");
  const appts = ctx.db.appointments.filter((a) => a.hospitalId === hid);
  const dayOf = (iso: string) => format(parseISO(iso), "yyyy-MM-dd");
  const patientsOn = (d: string) =>
    new Set(
      appts
        .filter((a) => dayOf(a.startTime) === d && a.status !== "CANCELLED")
        .map((a) => a.patientId),
    ).size;
  const payments = ctx.db.payments.filter(
    (p) =>
      ctx.db.invoices.some((i) => i.id === p.invoiceId && i.hospitalId === hid) &&
      p.status === "SUCCEEDED",
  );
  const revenueOn = (d: string) =>
    payments.filter((p) => dayOf(p.createdAt) === d).reduce((s, p) => s + p.amount, 0);
  const beds = ctx.db.wards.filter((w) => w.hospitalId === hid).flatMap((w) => w.beds);
  const docs = ctx.db.doctors.filter((d) => d.hospitalId === hid);
  const activeToday = new Set(
    appts.filter((a) => dayOf(a.startTime) === today).map((a) => a.doctorId),
  );
  const volume = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(ctx.now, 6 - i);
    const key = format(d, "yyyy-MM-dd");
    const dayAppts = appts.filter((a) => dayOf(a.startTime) === key);
    return {
      label: format(d, "EEE dd"),
      value: dayAppts.length,
      completed: dayAppts.filter((a) => a.status === "COMPLETED").length,
      cancelled: dayAppts.filter((a) => a.status === "CANCELLED" || a.status === "NO_SHOW").length,
    };
  });
  // Heat map: department × hour-of-day (08–19) for the last 7 days, as occupancy % of capacity.
  const hours = Array.from({ length: 12 }, (_, i) => 8 + i);
  const occupancy = ctx.db.departments
    .filter((d) => d.hospitalId === hid)
    .map((d) => {
      const deptAppts = appts.filter(
        (a) =>
          a.departmentId === d.id &&
          a.startTime >= subDays(ctx.now, 7).toISOString() &&
          a.status !== "CANCELLED",
      );
      const capacity = Math.max(1, d.doctorCount * 2 * 6);
      const bedRatio = d.totalBeds ? d.occupiedBeds / d.totalBeds : 0;
      return {
        departmentId: d.id,
        department: d.name,
        hours: hours.map((h) => {
          const n = deptAppts.filter((a) => parseISO(a.startTime).getHours() === h).length;
          return Math.min(100, Math.round((n / capacity) * 100 * 0.7 + bedRatio * 30));
        }),
      };
    });
  const lowStock = scope(ctx, ctx.db.medicines)
    .map((m) => deriveMedicine(m, ctx.now))
    .filter((m) => m.isLowStock)
    .slice(0, 6);
  const delta = (a: number, b: number) =>
    b === 0 ? (a > 0 ? 100 : 0) : Math.round(((a - b) / b) * 100);
  return ok({
    patientsToday: patientsOn(today),
    patientsTodayDelta: delta(patientsOn(today), patientsOn(yday)),
    revenueToday: revenueOn(today),
    revenueTodayDelta: delta(revenueOn(today), revenueOn(yday)),
    occupiedBeds: beds.filter((b) => b.status === "OCCUPIED").length,
    totalBeds: beds.length,
    activeDoctors: activeToday.size,
    totalDoctors: docs.length,
    appointmentVolume: volume,
    departmentOccupancy: occupancy,
    lowStock,
    recentActivity: ctx.db.auditLogs.filter((l) => l.hospitalId === hid).slice(0, 12),
  });
});

route("GET", "/analytics/revenue", (ctx) => {
  const u = requireRole(ctx, Role.HOSPITAL_ADMIN, Role.ACCOUNTANT);
  const hid = u.hospitalId!;
  const from = startOfDay(
    parseISO(ctx.query.get("from") ?? format(subDays(ctx.now, 13), "yyyy-MM-dd")),
  );
  const to = endOfDay(parseISO(ctx.query.get("to") ?? format(ctx.now, "yyyy-MM-dd")));
  const inRange = (iso: string) => iso >= from.toISOString() && iso <= to.toISOString();
  const invoices = ctx.db.invoices.filter(
    (i) =>
      i.hospitalId === hid &&
      i.status !== "DRAFT" &&
      i.status !== "CANCELLED" &&
      inRange(i.createdAt),
  );
  const payments = ctx.db.payments.filter(
    (p) =>
      p.status === "SUCCEEDED" &&
      inRange(p.createdAt) &&
      ctx.db.invoices.some((i) => i.id === p.invoiceId && i.hospitalId === hid),
  );
  const days: { label: string; value: number; billed: number }[] = [];
  for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
    const key = format(d, "yyyy-MM-dd");
    days.push({
      label: format(d, "dd MMM"),
      value: Math.round(
        payments
          .filter((p) => format(parseISO(p.createdAt), "yyyy-MM-dd") === key)
          .reduce((s, p) => s + p.amount, 0),
      ),
      billed: Math.round(
        invoices
          .filter((i) => format(parseISO(i.createdAt), "yyyy-MM-dd") === key)
          .reduce((s, i) => s + i.total, 0),
      ),
    });
  }
  const cats = ["CONSULTATION", "LAB", "PHARMACY", "ROOM", "PROCEDURE", "OTHER"] as const;
  const methods = ["STRIPE_CARD", "RAZORPAY_UPI", "RAZORPAY_NETBANKING", "CASH"] as const;
  const growth = Array.from({ length: 6 }, (_, i) => {
    const m = new Date(ctx.now.getFullYear(), ctx.now.getMonth() - 5 + i, 1);
    const end = new Date(m.getFullYear(), m.getMonth() + 1, 1).toISOString();
    return {
      label: format(m, "MMM"),
      value: ctx.db.patients.filter((p) => p.hospitalId === hid && p.createdAt < end).length,
    };
  });
  const total = invoices.reduce((s, i) => s + i.total, 0);
  const collected = payments.reduce((s, p) => s + p.amount, 0);
  return ok({
    from: from.toISOString(),
    to: to.toISOString(),
    total: Math.round(total),
    collected: Math.round(collected),
    outstanding: Math.round(invoices.reduce((s, i) => s + i.balance, 0)),
    byDay: days,
    byCategory: cats
      .map((c) => ({
        category: c,
        amount: Math.round(
          invoices
            .flatMap((i) => i.items)
            .filter((it) => it.category === c)
            .reduce((s, it) => s + it.amount, 0),
        ),
      }))
      .filter((x) => x.amount > 0),
    byMethod: methods.map((m) => ({
      method: m,
      amount: Math.round(payments.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0)),
    })),
    patientGrowth: growth,
  });
});

route("GET", "/analytics/platform", (ctx) => {
  requireRole(ctx, Role.SUPER_ADMIN);
  const hs = ctx.db.hospitals;
  const active = hs.filter((h) => h.status === "ACTIVE");
  const months = Array.from(
    { length: 12 },
    (_, i) => new Date(ctx.now.getFullYear(), ctx.now.getMonth() - 11 + i, 1),
  );
  return ok({
    hospitals: hs.length,
    activeHospitals: active.length,
    pendingVerification: hs.filter((h) => h.status === "PENDING_VERIFICATION").length,
    totalPatients: ctx.db.patients.length,
    totalDoctors: ctx.db.doctors.length,
    mrr: active.reduce((s, h) => s + h.monthlyFee, 0),
    revenueByMonth: months.map((m) => {
      const end = new Date(m.getFullYear(), m.getMonth() + 1, 1).toISOString();
      return {
        label: format(m, "MMM yy"),
        value: hs
          .filter((h) => h.verifiedAt && h.verifiedAt < end)
          .reduce((s, h) => s + h.monthlyFee, 0),
      };
    }),
    hospitalGrowth: months.map((m) => {
      const end = new Date(m.getFullYear(), m.getMonth() + 1, 1).toISOString();
      return { label: format(m, "MMM yy"), value: hs.filter((h) => h.createdAt < end).length };
    }),
    appointmentsByHospital: active.map((h) => ({
      label: h.code,
      value: ctx.db.appointments.filter((a) => a.hospitalId === h.id).length,
      name: h.name,
    })),
    planMix: (["STARTER", "PROFESSIONAL", "ENTERPRISE"] as const).map((p) => ({
      plan: p,
      count: hs.filter((h) => h.plan === p).length,
    })),
  });
});

/* ═════════════════════════ NOTIFICATIONS & AUDIT ═════════════════════════ */

route("GET", "/notifications/me", (ctx) => {
  const u = requireUser(ctx);
  let list = ctx.db.notifications.filter((n) => n.userId === u.id);
  if (ctx.query.get("unread") === "true") list = list.filter((n) => !n.read);
  return paged(
    sortBy(list, (n) => n.createdAt),
    ctx.query,
  );
});

route("PATCH", "/notifications/read-all", (ctx) => {
  const u = requireUser(ctx);
  ctx.db.notifications.forEach((n) => n.userId === u.id && (n.read = true));
  return ok({ updated: true }, "All notifications marked as read");
});

route("PATCH", "/notifications/:id/read", (ctx) => {
  const u = requireUser(ctx);
  const n = ctx.db.notifications.find((x) => x.id === ctx.params.id && x.userId === u.id);
  if (!n) throw new HttpError(404, "NOT_FOUND", "Notification not found.");
  n.read = true;
  return ok(n);
});

route("GET", "/audit-logs", (ctx) => {
  requireRole(ctx, Role.HOSPITAL_ADMIN, Role.SUPER_ADMIN);
  let list = scope(ctx, ctx.db.auditLogs);
  if (ctx.query.get("action")) list = list.filter((l) => l.action === ctx.query.get("action"));
  if (ctx.query.get("entity")) list = list.filter((l) => l.entity === ctx.query.get("entity"));
  const search = ctx.query.get("search");
  if (search) {
    const hospitalName = (id: string | null) =>
      ctx.db.hospitals.find((h) => h.id === id)?.name ?? "Platform";
    list = list.filter(
      (l) =>
        like(l.userName, search) ||
        like(l.summary, search) ||
        like(hospitalName(l.hospitalId), search),
    );
  }
  return paged(list, ctx.query);
});

/* ═════════════════════════ GLOBAL SEARCH ═════════════════════════ */

route("GET", "/search", (ctx) => {
  const u = requireUser(ctx);
  const q = (ctx.query.get("q") ?? "").trim();
  const entity = ctx.query.get("entity");
  const results: SearchResult[] = [];
  if (!q) return paged(results, ctx.query);
  const canPatients = [
    Role.HOSPITAL_ADMIN,
    Role.DOCTOR,
    Role.NURSE,
    Role.RECEPTIONIST,
    Role.ACCOUNTANT,
  ].includes(u.role);
  const canMeds = [Role.PHARMACIST, Role.DOCTOR, Role.HOSPITAL_ADMIN].includes(u.role);
  if ((!entity || entity === "patients") && canPatients) {
    scope(ctx, ctx.db.patients)
      .filter(
        (p) =>
          like(name(p), q) ||
          like(p.mrn, q) ||
          like(p.phone.replace(/\s/g, ""), q.replace(/\s/g, "")),
      )
      .forEach((p) =>
        results.push({
          entity: "patients",
          id: p.id,
          title: name(p),
          subtitle: `${p.mrn} · ${p.gender.toLowerCase()} · ${p.phone}`,
          meta: p.lastVisitAt
            ? `Last visit ${format(parseISO(p.lastVisitAt), "dd MMM yyyy")}`
            : "No visits yet",
          href: `/patients/${p.id}`,
        }),
      );
  }
  if (!entity || entity === "doctors") {
    scope(ctx, ctx.db.doctors)
      .filter(
        (d) =>
          like(name(d), q) ||
          like(d.specialisation, q) ||
          d.departmentNames.some((n) => like(n, q)),
      )
      .forEach((d) =>
        results.push({
          entity: "doctors",
          id: d.id,
          title: `Dr. ${name(d)}`,
          subtitle: `${d.specialisation} · ${d.departmentNames.join(", ")}`,
          meta: `₹${d.consultationFee} consultation`,
          href:
            u.role === Role.HOSPITAL_ADMIN
              ? `/admin/doctors?focus=${d.id}`
              : `/search?q=${encodeURIComponent(name(d))}&entity=doctors`,
        }),
      );
  }
  if ((!entity || entity === "medicines") && canMeds) {
    scope(ctx, ctx.db.medicines)
      .map((m) => deriveMedicine(m, ctx.now))
      .filter((m) => like(m.name, q) || like(m.genericName, q) || like(m.category, q))
      .forEach((m) =>
        results.push({
          entity: "medicines",
          id: m.id,
          title: `${m.name} (${m.strength})`,
          subtitle: `${m.genericName} · ${m.category} · ${m.form.toLowerCase()}`,
          meta: `${m.totalStock} in stock${m.isLowStock ? " · LOW" : ""}`,
          href:
            u.role === Role.PHARMACIST
              ? `/pharmacy/inventory?focus=${m.id}`
              : `/search?q=${encodeURIComponent(m.name)}&entity=medicines`,
        }),
      );
  }
  return paged(results, ctx.query);
});

/* ═════════════════════════ dispatcher ═════════════════════════ */

export async function handleMockRequest(req: MockRequest): Promise<MockResponse> {
  // Simulated network latency so loading states are visible.
  if (process.env.NODE_ENV !== "test")
    await new Promise((r) => setTimeout(r, 180 + Math.random() * 260));
  const db = loadDb();
  const now = new Date();
  const match = routes
    .filter((r) => r.method === req.method)
    .map((r) => ({ r, m: req.path.match(r.pattern) }))
    .find((x) => x.m);
  if (!match) {
    return {
      status: 404,
      body: {
        success: false,
        error: {
          code: "ROUTE_NOT_FOUND",
          message: `${req.method} ${req.path} is not implemented in the mock API.`,
        },
      },
    };
  }
  const params: Record<string, string> = {};
  match.r.keys.forEach((k, i) => (params[k] = decodeURIComponent(match.m![i + 1]!)));
  try {
    let user: MockUser | null = null;
    try {
      user = decodeToken(db, req.headers.authorization, now);
    } catch (e) {
      // Public routes (login, refresh…) must work even if a stale access token is attached.
      if (!match.r.public) throw e;
    }
    if (!match.r.public && !user)
      throw new HttpError(401, "UNAUTHORIZED", "Authentication required.");
    const res = match.r.handler({ db, params, query: req.query, body: req.body, user, now });
    if (req.method !== "GET") saveDb(db);
    return res;
  } catch (e) {
    if (e instanceof HttpError) {
      if (req.method !== "GET" && e.code === "REFRESH_TOKEN_REUSED") saveDb(db);
      return {
        status: e.status,
        body: { success: false, error: { code: e.code, message: e.message } },
      };
    }
    console.error("[mock-api]", e);
    return {
      status: 500,
      body: {
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." },
      },
    };
  }
}
