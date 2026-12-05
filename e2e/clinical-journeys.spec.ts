import { expect, test } from "@playwright/test";
import { login, resetDemoData } from "./helpers";

test.beforeEach(async ({ page }) => resetDemoData(page));

test("doctor documents an encounter and issues a prescription", async ({ page }) => {
  await login(page, "doctor@citycare.in");
  await page.goto("/doctor/appointments?status=PENDING%2CCONFIRMED");
  await page.getByRole("button", { name: "Start" }).first().click();
  await expect(page).toHaveURL(/\/doctor\/encounter\//);
  await page.getByLabel(/^Chief complaint/).fill("Chest tightness on exertion");
  await page.getByPlaceholder("Diagnosis").fill("Stable angina");
  await page.getByLabel(/^Treatment plan/).fill("Start antiplatelet and statin. TMT next week.");
  await page.getByRole("button", { name: "Save clinical note" }).click();
  // after saving, the workspace moves to the Prescription tab
  await expect(page.getByText(/Clinical note signed/)).toBeVisible();
  await expect(page.getByRole("tab", { name: /Prescription/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("button", { name: "Search medicine…" }).click();
  await page.getByPlaceholder("Brand, generic or class…").fill("Aspirin");
  await page.getByRole("option", { name: /Aspirin 75/ }).click();
  await page.getByRole("button", { name: "Sign & issue prescription" }).click();
  await expect(page.getByText(/Prescription RX-\d+/)).toBeVisible(); // summary panel; workflow moves on to Lab orders
});

test("RBAC: a nurse cannot open the pharmacy area", async ({ page }) => {
  await login(page, "nurse@citycare.in");
  await page.goto("/pharmacy/inventory");
  await expect(page).toHaveURL(/\/nurse$/);
});
