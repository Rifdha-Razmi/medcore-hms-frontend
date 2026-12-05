import { expect, type Page } from "@playwright/test";

export async function login(page: Page, email: string, password = "Demo@1234") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function resetDemoData(page: Page) {
  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.clear();
    document.cookie = "medcore_session=; Path=/; Max-Age=0";
  });
}
