/**
 * Contract tests against the in-browser mock API. They mirror the mandatory
 * scenarios in PRD §11 so the frontend's assumptions about the backend are pinned down.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { addDays, format } from "date-fns";
import { handleMockRequest } from "@/services/mock/server";
import { resetDb, loadDb, saveDb } from "@/services/mock/db";

type Body = {
  success: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: any;
  message?: string;
  error?: { code: string };
  meta?: { total: number };
};

async function call(
  method: string,
  path: string,
  token?: string,
  body?: unknown,
  query: Record<string, string> = {},
) {
  const res = await handleMockRequest({
    method,
    path,
    query: new URLSearchParams(query),
    body,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return { status: res.status, body: res.body as Body };
}

async function login(email: string) {
  const r = await call("POST", "/auth/login", undefined, { email, password: "Demo@1234" });
  expect(r.status).toBe(200);
  return r.body.data.accessToken as string;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDb();
});

describe("authentication", () => {
  it("returns the standard success envelope with user permissions", async () => {
    const r = await call("POST", "/auth/login", undefined, {
      email: "lab@citycare.in",
      password: "Demo@1234",
    });
    expect(r.body.success).toBe(true);
    expect(r.body.data.user.permissions).toContain("lab:approve");
  });

  it("rejects bad credentials with an error envelope", async () => {
    const r = await call("POST", "/auth/login", undefined, {
      email: "doctor@citycare.in",
      password: "wrong",
    });
    expect(r.status).toBe(401);
    expect(r.body).toMatchObject({ success: false, error: { code: "INVALID_CREDENTIALS" } });
  });

  it("a refresh token cannot be reused after rotation", async () => {
    await login("doctor@citycare.in");
    const oldCookie = sessionStorage.getItem("medcore-mock-refresh-cookie");
    const first = await call("POST", "/auth/refresh");
    expect(first.status).toBe(200);
    sessionStorage.setItem("medcore-mock-refresh-cookie", oldCookie!); // replay the rotated token
    const replay = await call("POST", "/auth/refresh");
    expect(replay.status).toBe(401);
    expect(replay.body.error?.code).toBe("REFRESH_TOKEN_REUSED");
  });

  it("each browser tab keeps its own session across reloads", async () => {
    await login("doctor@citycare.in"); // tab A
    const tabA = sessionStorage.getItem("medcore-mock-refresh-cookie")!;
    sessionStorage.clear(); // tab B signs in as someone else
    await login("reception@citycare.in");
    const tabB = sessionStorage.getItem("medcore-mock-refresh-cookie")!;
    await call("POST", "/auth/logout"); // …and signs out

    sessionStorage.setItem("medcore-mock-refresh-cookie", tabA); // tab A reloads
    const r = await call("POST", "/auth/refresh");
    expect(r.status).toBe(200);
    expect(r.body.data.user.email).toBe("doctor@citycare.in");
    expect(tabB).not.toBe(tabA);
  });

  it("a new tab starts signed in without signing out the original tab", async () => {
    await login("patient@citycare.in");
    const original = sessionStorage.getItem("medcore-mock-refresh-cookie")!;
    sessionStorage.clear(); // new tab: only the shared sign-in is available
    const newTab = await call("POST", "/auth/refresh");
    expect(newTab.status).toBe(200);
    sessionStorage.setItem("medcore-mock-refresh-cookie", original); // original tab reloads
    const again = await call("POST", "/auth/refresh");
    expect(again.status).toBe(200);
  });

  it("sessions survive a demo data reset", async () => {
    await login("doctor@citycare.in");
    resetDb();
    const r = await call("POST", "/auth/refresh");
    expect(r.status).toBe(200);
  });

  it("requires authentication for protected routes", async () => {
    const r = await call("GET", "/patients");
    expect(r.status).toBe(401);
  });
});

describe("patient registration (Patient ↔ User one-to-one)", () => {
  const form = (over: Record<string, string>) => ({
    firstName: "Lalitha",
    lastName: "Rao",
    gender: "FEMALE",
    hospitalId: "hsp_citycare",
    password: "Health@2026",
    ...over,
  });

  it("links a self sign-up to the record the front desk already created", async () => {
    const reception = await login("reception@citycare.in");
    const reg = await call("POST", "/patients", reception, {
      firstName: "Lalitha",
      lastName: "Rao",
      dateOfBirth: "1988-03-14",
      gender: "FEMALE",
      phone: "+91 90000 11122",
      address: {
        line1: "1 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
        country: "India",
      },
      emergencyContact: { name: "Ravi", relation: "Spouse", phone: "+91 90000 11123" },
    });
    const record = reg.body.data;
    const before = loadDb().patients.length;
    const r = await call(
      "POST",
      "/auth/register",
      undefined,
      form({ email: "lalitha@example.com", phone: "9000011122", dateOfBirth: "1988-03-14" }),
    );
    expect(r.status).toBe(201);
    expect(r.body.data.linkedMrn).toBe(record.mrn);
    const db = loadDb();
    expect(db.patients.length).toBe(before); // no duplicate record
    expect(db.patients.find((p) => p.id === record.id)?.userId).toBeTruthy();
    // a second sign-up for the same person is refused
    const again = await call(
      "POST",
      "/auth/register",
      undefined,
      form({ email: "other@example.com", phone: "9000011122", dateOfBirth: "1988-03-14" }),
    );
    expect(again.body.error?.code).toBe("PATIENT_ALREADY_LINKED");
  });

  it("does not link when the date of birth differs", async () => {
    const before = loadDb().patients.length;
    const r = await call(
      "POST",
      "/auth/register",
      undefined,
      form({
        email: "new.person@example.com",
        phone: "+91 98450 12345",
        dateOfBirth: "2001-01-01",
      }),
    );
    expect(r.status).toBe(201);
    expect(r.body.data.linkedMrn).toBeUndefined();
    expect(loadDb().patients.length).toBe(before + 1);
  });
});

describe("RBAC & tenancy isolation", () => {
  it("a doctor cannot access another hospital's patient records", async () => {
    const sunriseDoctor = await login("doctor@sunrise.in");
    const r = await call("GET", "/patients/pat_arjun", sunriseDoctor);
    expect(r.status).toBe(404); // same response as a missing record — IDs can't be probed
    const records = await call("GET", "/medical-records/pat_arjun", sunriseDoctor);
    expect(records.status).toBe(404);
  });

  it("a patient cannot view another patient's medical records", async () => {
    const patient = await login("patient@citycare.in");
    const other = loadDb().patients.find(
      (p) => p.hospitalId === "hsp_citycare" && p.id !== "pat_arjun",
    )!;
    const r = await call("GET", `/medical-records/${other.id}`, patient);
    expect(r.status).toBe(403);
    const own = await call("GET", "/medical-records/pat_arjun", patient);
    expect(own.status).toBe(200);
  });

  it("roles are enforced on endpoints", async () => {
    const nurse = await login("nurse@citycare.in");
    expect((await call("GET", "/hospitals", nurse)).status).toBe(403);
    expect((await call("POST", "/prescriptions", nurse, {})).status).toBe(403);
  });

  it("patients only see approved lab reports", async () => {
    const patient = await login("patient@citycare.in");
    const r = await call("GET", "/lab-orders", patient);
    expect(r.body.data.every((o: { status: string }) => o.status === "APPROVED")).toBe(true);
  });
});

describe("appointments", () => {
  async function freeSlot(token: string, doctorId: string) {
    for (let i = 1; i < 10; i++) {
      const date = format(addDays(new Date(), i), "yyyy-MM-dd");
      const r = await call("GET", `/doctors/${doctorId}/slots`, token, undefined, { date });
      const slot = r.body.data.find((s: { available: boolean }) => s.available);
      if (slot) return slot.start as string;
    }
    throw new Error("no slot");
  }

  /** Patients with no active appointment overlapping `start` — keeps the test independent of the clock. */
  function freePatients(start: string, count: number) {
    const db = loadDb();
    const end = new Date(new Date(start).getTime() + 30 * 60000).toISOString();
    const busy = new Set(
      db.appointments
        .filter(
          (a) =>
            !["CANCELLED", "NO_SHOW"].includes(a.status) && a.startTime < end && start < a.endTime,
        )
        .map((a) => a.patientId),
    );
    return db.patients
      .filter((p) => p.hospitalId === "hsp_citycare" && !busy.has(p.id))
      .slice(0, count);
  }

  it("booking two appointments in the same slot — only one succeeds", async () => {
    const reception = await login("reception@citycare.in");
    const start = await freeSlot(reception, "doc_mehta");
    const [p1, p2] = freePatients(start, 2);
    const payload = (patientId: string) => ({
      patientId,
      doctorId: "doc_mehta",
      departmentId: "dep_card",
      startTime: start,
      type: "CONSULTATION",
      reason: "Review",
    });
    const [a, b] = await Promise.all([
      call("POST", "/appointments", reception, payload(p1!.id)),
      call("POST", "/appointments", reception, payload(p2!.id)),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    expect([a, b].find((r) => r.status === 409)!.body.error?.code).toBe("SLOT_UNAVAILABLE");
  });

  it("enforces the status lifecycle and optimistic concurrency", async () => {
    const reception = await login("reception@citycare.in");
    const start = await freeSlot(reception, "doc_mehta");
    const patient = freePatients(start, 1)[0]!;
    const created = await call("POST", "/appointments", reception, {
      patientId: patient.id,
      doctorId: "doc_mehta",
      departmentId: "dep_card",
      startTime: start,
      type: "CONSULTATION",
      reason: "Review",
    });
    expect(created.status).toBe(201);
    const appt = created.body.data;
    const bad = await call("PATCH", `/appointments/${appt.id}/status`, reception, {
      status: "COMPLETED",
      version: appt.version,
    });
    expect(bad.body.error?.code).toBe("INVALID_TRANSITION");
    const stale = await call("PATCH", `/appointments/${appt.id}/status`, reception, {
      status: "CANCELLED",
      version: appt.version - 1,
    });
    expect(stale.body.error?.code).toBe("VERSION_CONFLICT");
  });

  it("emergency bookings bypass slot availability", async () => {
    const reception = await login("reception@citycare.in");
    const patient = loadDb().patients.find(
      (p) => p.hospitalId === "hsp_citycare" && p.id !== "pat_arjun",
    )!;
    const r = await call("POST", "/appointments", reception, {
      patientId: patient.id,
      doctorId: "doc_mehta",
      departmentId: "dep_card",
      type: "EMERGENCY",
      reason: "Collapse",
    });
    expect(r.status).toBe(201);
    expect(r.body.data).toMatchObject({ isEmergency: true, status: "CONFIRMED" });
  });
});

describe("pharmacy & billing", () => {
  it("an expired medicine cannot be dispensed", async () => {
    const db = loadDb();
    // Make every batch of a prescribed medicine expired, then try to dispense.
    const rx = db.prescriptions.find(
      (p) => p.hospitalId === "hsp_citycare" && p.status === "VERIFIED",
    )!;
    const med = db.medicines.find((m) => m.id === rx.items[0]!.medicineId)!;
    med.batches.forEach((b) => (b.expiryDate = "2020-01-01"));
    localStorage.setItem("medcore-mock-db-v5", JSON.stringify(db));
    const pharmacist = await login("pharmacy@citycare.in");
    const r = await call("POST", `/prescriptions/${rx.id}/dispense`, pharmacist, {});
    expect(r.status).toBe(422);
    expect(r.body.error?.code).toBe("EXPIRED_MEDICINE");
  });

  it("every seeded invoice total matches the sum of its line items", async () => {
    for (const inv of loadDb().invoices) {
      const subtotal = inv.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      expect(inv.subtotal).toBeCloseTo(subtotal, 2);
      expect(inv.total).toBeCloseTo(subtotal + inv.tax, 2);
    }
  });

  it("an invoice is only marked PAID after the gateway webhook, never by the client", async () => {
    const patient = await login("patient@citycare.in");
    const unpaid = (await call("GET", "/invoices", patient, undefined, { status: "FINALISED" }))
      .body.data[0];
    const session = await call("POST", "/payments/checkout", patient, {
      invoiceId: unpaid.id,
      method: "STRIPE_CARD",
    });
    expect(session.status).toBe(201);
    expect((await call("GET", `/invoices/${unpaid.id}`, patient)).body.data.status).toBe(
      "FINALISED",
    );
    await call("POST", `/payments/mock-gateway/${session.body.data.paymentId}`, undefined, {
      outcome: "success",
    });
    expect((await call("GET", `/invoices/${unpaid.id}`, patient)).body.data.status).toBe("PAID");
  });

  it("returns paginated envelopes", async () => {
    const acct = await login("accounts@citycare.in");
    const r = await call("GET", "/invoices", acct, undefined, { page: "2", limit: "5" });
    expect(r.body.meta).toMatchObject({ page: 2, limit: 5 });
    expect(r.body.data).toHaveLength(5);
  });
});

describe("inpatient room charges", () => {
  it("discharging a patient adds a ROOM line to their draft invoice", async () => {
    const nurse = await login("nurse@citycare.in");
    const db = loadDb();
    const ward = db.wards.find((w) => w.beds.some((b) => b.status === "OCCUPIED" && b.patientId))!;
    const bed = ward.beds.find((b) => b.status === "OCCUPIED" && b.patientId)!;
    const patientId = bed.patientId!;
    const r = await call("PATCH", `/wards/${ward.id}/beds/${bed.id}`, nurse, {
      status: "CLEANING",
    });
    expect(r.status).toBe(200);
    expect(r.body.message).toMatch(/room charges/);
    const inv = loadDb()
      .invoices.filter((i) => i.patient.id === patientId && i.status === "DRAFT")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]!;
    const line = inv.items.find((i) => i.category === "ROOM")!;
    expect(line.unitPrice).toBe(ward.dailyRate);
    expect(line.quantity).toBeGreaterThanOrEqual(1);
    const subtotal = inv.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    expect(inv.subtotal).toBeCloseTo(subtotal, 2);
  });
});

describe("appointment queue order", () => {
  it("patients still to be seen come before finished visits", async () => {
    const reception = await login("reception@citycare.in");
    const today = format(new Date(), "yyyy-MM-dd");
    const r = await call("GET", "/appointments", reception, undefined, {
      date: today,
      sort: "queue",
      limit: "100",
    });
    const rank = (a: { status: string; isEmergency: boolean }) =>
      ({
        IN_PROGRESS: 0,
        CONFIRMED: a.isEmergency ? 1 : 2,
        PENDING: 3,
        COMPLETED: 4,
        NO_SHOW: 5,
        CANCELLED: 6,
      })[a.status]!;
    const ranks = (r.body.data as { status: string; isEmergency: boolean }[]).map(rank);
    expect(ranks.length).toBeGreaterThan(0);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });
});

describe("charges after an invoice is paid", () => {
  it("a lab test ordered after the visit invoice is paid goes on a new draft invoice", async () => {
    const doctor = await login("doctor@citycare.in");
    const db = loadDb();
    const rec = db.medicalRecords.find((r) => {
      const a = db.appointments.find((x) => x.id === r.appointmentId);
      const docId = db.doctors.find((d) => d.userId === "usr_doc1")?.id;
      return r.doctorId === docId && a?.invoiceId;
    })!;
    const appt = db.appointments.find((x) => x.id === rec.appointmentId)!;
    const paid = db.invoices.find((i) => i.id === appt.invoiceId)!;
    paid.status = "PAID";
    saveDb(db);
    const paidItems = paid.items.length;
    const cbc = db.labTests.find((t) => t.code === "CBC")!;

    const r = await call("POST", "/lab-orders", doctor, {
      medicalRecordId: rec.id,
      testIds: [cbc.id],
      priority: "URGENT",
    });
    expect(r.status).toBe(201);

    const after = loadDb();
    expect(after.invoices.find((i) => i.id === paid.id)!.items).toHaveLength(paidItems);
    const draft = after.invoices
      .filter((i) => i.patient.id === rec.patientId && i.status === "DRAFT")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]!;
    const line = draft.items.find((i) => i.category === "LAB" && i.description.includes("CBC"));
    expect(line?.unitPrice).toBe(cbc.price);
  });
});

describe("seed data integrity", () => {
  it("every user and doctor has a unique id", () => {
    const db = loadDb();
    const ids = db.users.map((u) => u.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(db.doctors.every((d) => db.users.some((u) => u.id === d.userId))).toBe(true);
  });
});

describe("seed data is clinically consistent", () => {
  it("each visit's reason matches the chief complaint in its medical record", () => {
    const db = loadDb();
    const withRecord = db.appointments.filter((a) => a.medicalRecordId);
    expect(withRecord.length).toBeGreaterThan(20);
    for (const a of withRecord) {
      const r = db.medicalRecords.find((m) => m.id === a.medicalRecordId)!;
      expect(r.chiefComplaint).toBe(a.reason);
    }
  });

  it("no patient is prescribed a medicine they are allergic to", () => {
    const db = loadDb();
    const banned: Record<string, string[]> = {
      Penicillin: ["Amoxicillin"],
      NSAIDs: ["Ibuprofen", "Diclofenac", "Acetylsalicylic acid"],
    };
    for (const rx of db.prescriptions) {
      const patient = db.patients.find((p) => p.id === rx.patient.id)!;
      const generics = rx.items.map(
        (i) => db.medicines.find((m) => m.id === i.medicineId)!.genericName,
      );
      for (const allergy of patient.allergies)
        for (const g of banned[allergy] ?? []) expect(generics).not.toContain(g);
    }
  });

  it("children have child-sized height and weight", () => {
    const db = loadDb();
    const now = Date.now();
    for (const r of db.medicalRecords) {
      const p = db.patients.find((x) => x.id === r.patientId)!;
      const age = (now - new Date(p.dateOfBirth).getTime()) / (365.25 * 86_400_000);
      if (age < 10) {
        expect(r.vitals.heightCm).toBeLessThan(150);
        expect(r.vitals.weightKg).toBeLessThan(40);
      }
    }
  });

  it("nursing medication notes use a dose and route that fit the medicine", () => {
    const db = loadDb();
    const ok: Record<string, [string, string]> = {
      "Ceftriaxone 1 g": ["1 g", "IV"],
      "Paracetamol 650 mg": ["650 mg", "ORAL"],
      "Pantoprazole 40 mg": ["40 mg", "IV"],
      "Insulin glargine": ["12 IU", "SC"],
      "Ondansetron 4 mg": ["4 mg", "IV"],
    };
    const seeded = db.medicationAdministrations.filter((m) => ok[m.medicine]);
    expect(seeded.length).toBeGreaterThan(0);
    for (const m of seeded) expect([m.dose, m.route]).toEqual(ok[m.medicine]);
  });

  it("audit log actions are done by the role that is allowed to do them", () => {
    const db = loadDb();
    const byRole: Record<string, string[]> = {
      "Issued prescription": ["DOCTOR"],
      "Created medical record": ["DOCTOR"],
      "Dispensed medicines": ["PHARMACIST"],
      "Registered new patient": ["RECEPTIONIST"],
      "Uploaded lab result": ["LAB_TECHNICIAN"],
      "Approved lab report": ["LAB_TECHNICIAN"],
    };
    for (const log of db.auditLogs)
      if (byRole[log.summary]) expect(byRole[log.summary]).toContain(log.userRole);
  });

  it("seeded notifications only use the PRD §7.8 channels for their event", () => {
    const db = loadDb();
    const prd: Record<string, string[]> = {
      APPOINTMENT_CONFIRMED: ["EMAIL", "SMS", "IN_APP"],
      APPOINTMENT_REMINDER: ["EMAIL", "SMS"],
      LAB_REPORT_APPROVED: ["EMAIL", "IN_APP"],
      PRESCRIPTION_READY: ["SMS", "IN_APP"],
      INVOICE_GENERATED: ["EMAIL", "IN_APP"],
      PAYMENT_RECEIVED: ["EMAIL", "SMS"],
      LOW_STOCK_ALERT: ["EMAIL", "IN_APP"],
      EMERGENCY_APPOINTMENT: ["IN_APP", "SMS"],
    };
    for (const n of db.notifications) expect(n.channels).toEqual(prd[n.event]);
  });
});

describe("appointment status permissions (PRD §08)", () => {
  it("a patient cannot change an appointment's status", async () => {
    const token = await login("patient@citycare.in");
    const appt = loadDb().appointments.find(
      (a) => a.patientId === "pat_arjun" && ["PENDING", "CONFIRMED"].includes(a.status),
    );
    expect(appt).toBeDefined();
    const r = await call("PATCH", `/appointments/${appt!.id}/status`, token, {
      status: "CANCELLED",
      version: appt!.version,
    });
    expect(r.status).toBe(403);
  });
});

describe("audit log scope", () => {
  async function allHospitalIds(email: string) {
    const token = await login(email);
    const ids = new Set<string | null>();
    for (let page = 1; ; page++) {
      const r = await call("GET", "/audit-logs", token, undefined, {
        page: String(page),
        limit: "100",
      });
      for (const l of r.body.data as { hospitalId: string | null }[]) ids.add(l.hospitalId);
      if (page * 100 >= (r.body.meta?.total ?? 0)) return ids;
    }
  }

  it("the super admin sees every hospital's entries; a hospital admin sees only their own", async () => {
    expect(await allHospitalIds("superadmin@medcore.app")).toEqual(
      new Set(["hsp_citycare", "hsp_sunrise", null]),
    );
    expect(await allHospitalIds("admin@citycare.in")).toEqual(new Set(["hsp_citycare"]));
  });

  it("the super admin can search the log by hospital name", async () => {
    const token = await login("superadmin@medcore.app");
    const r = await call("GET", "/audit-logs", token, undefined, {
      search: "sunrise",
      limit: "100",
    });
    const rows = r.body.data as { hospitalId: string | null }[];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((l) => l.hospitalId === "hsp_sunrise")).toBe(true);
  });
});
