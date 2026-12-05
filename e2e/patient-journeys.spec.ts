import { expect, test } from "@playwright/test";
import { login, resetDemoData } from "./helpers";

test.beforeEach(async ({ page }) => resetDemoData(page));

test("registration with email and phone OTP verification", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("First name").fill("Meera");
  await page.getByLabel("Last name").fill("Srinivasan");
  await page.getByLabel("Email").fill(`meera.${Date.now()}@example.com`);
  await page.getByLabel("Mobile").fill("+91 9876501234");
  await page.getByLabel("Date of birth").fill("1992-04-18");
  await page.getByRole("combobox", { name: /gender/i }).click();
  await page.getByRole("option", { name: "Female" }).click();
  await page.getByRole("combobox", { name: /hospital/i }).click();
  await page.getByRole("option", { name: /CityCare/ }).click();
  await page.getByLabel("Password", { exact: true }).fill("Health@2026");
  await page.getByLabel("Confirm password").fill("Health@2026");
  await page.getByLabel(/I consent/).check();
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  await page.getByLabel("Digit 1").fill("1");
  for (const [i, d] of ["2", "3", "4", "5", "6"].entries())
    await page.getByLabel(`Digit ${i + 2}`).fill(d);
  await page.getByRole("button", { name: "Verify" }).click();

  await expect(page.getByRole("heading", { name: "Verify your phone" })).toBeVisible();
  await page.getByLabel("Digit 1").fill("123456"); // SMS autofill drops the whole code in the first box
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("patient books an appointment", async ({ page }) => {
  await login(page, "patient@citycare.in");
  await page.goto("/portal/appointments");
  await page.getByRole("button", { name: "Book appointment" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: /department/i }).click();
  await page.getByRole("option", { name: "General Medicine" }).click();
  await dialog.getByRole("combobox", { name: /doctor/i }).click();
  await page.getByRole("option").first().click();
  await dialog.getByLabel(/^Reason for visit/).fill("Persistent cough for a week");
  // pick the first upcoming day that has a free slot
  const fmt = (d: Date) =>
    d
      .toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
      .replace(/^(\w+) /, "$1, ");
  let shownMonth = new Date().getMonth();
  let picked = false;
  for (let i = 1; i <= 10 && !picked; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getMonth() !== shownMonth) {
      await dialog.getByLabel("Next month").click();
      shownMonth = d.getMonth();
    }
    await dialog.getByLabel(fmt(d), { exact: true }).click();
    await expect(dialog.getByText(/slots available|isn't available/)).toBeVisible();
    const free = dialog.locator('[role="radio"]:not([disabled])');
    if ((await free.count()) > 0) {
      await free.first().click();
      picked = true;
    }
  }
  expect(picked).toBe(true);
  await dialog.getByRole("button", { name: "Request appointment" }).click();
  await expect(page.getByText("Appointment booked")).toBeVisible();
  await expect(page.getByText(/Persistent cough/)).toBeVisible();
});

test("patient pays an invoice by card (webhook-confirmed)", async ({ page }) => {
  await login(page, "patient@citycare.in");
  await page.goto("/portal/invoices?status=FINALISED%2CPARTIALLY_PAID");
  await page.getByRole("row", { name: /INV-/ }).first().click();
  await page.getByRole("button", { name: "Pay now" }).click();
  await page.getByRole("radio", { name: /Card/ }).click();
  await page.getByRole("button", { name: "Continue to secure payment" }).click();
  const pay = page.getByRole("button", { name: /^Pay ₹/ });
  await expect(pay).toBeDisabled(); // nothing entered yet
  await page.getByLabel("Card number").fill("4242 4242 4242 4242"); // Stripe test card
  await page.getByLabel("Expiry").fill("12/30");
  await page.getByLabel("CVC").fill("123");
  await pay.click();
  await expect(page.getByText("Payment successful")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).first().click();
  await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
});

test("patient downloads a lab report", async ({ page }) => {
  await login(page, "patient@citycare.in");
  await page.goto("/portal/reports");
  await page.getByRole("button", { name: "PDF" }).first().click();
  // Opens in the same tab so the signed-in session carries over.
  await expect(page).toHaveURL(/\/print\/lab-reports\//);
  await expect(page.getByRole("button", { name: /Print \/ Save as PDF/ })).toBeVisible();
  await expect(page.getByText("Department of Laboratory Medicine")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/portal\/reports/);
});
