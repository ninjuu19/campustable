import { expect, test, type Page } from "@playwright/test";

/** Demo script steps 1–3: student pre-order → 4 pm cutoff → committee confirm → pickup code. */

const ROUTES: [RegExp, RegExp][] = [
  [/I'm a student/, /\/student$/],
  [/^Ops$/, /\/ops$/],
  [/Mess committee/, /\/committee$/],
];

async function asRole(page: Page, label: RegExp) {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // wait for hydration before clicking
  await page.getByRole("button", { name: label }).click();
  const url = ROUTES.find(([l]) => l.source === label.source)?.[1];
  if (url) await expect(page).toHaveURL(url, { timeout: 15_000 });
}

async function setClock(page: Page, label: string) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await expect(page.getByRole("status", { name: `Demo clock ${label}` })).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test("mess top-up: from tonight's mess to a pickup code", async ({ page }) => {
  // Reset and set the clock to 3:42 pm as ops
  await asRole(page, /^Ops\b/);
  await expect(page.getByRole("heading", { name: /Hostel B, tonight/ })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Reset demo/ }).click();
  await expect(page.getByText("63", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await setClock(page, "3:59 pm");

  // 1. Student: tonight's mess → AI suggests → confirm (timed: under 30 s)
  const started = Date.now();
  await asRole(page, /I'm a student/);
  await expect(page.getByText(/Hostel B · Dinner 8:00 pm/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Rajma", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Order by 4:00 pm/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Menu entered by mess committee").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: /See what to add/ }).click();
  await expect(page.getByRole("heading", { name: "Add some protein?" })).toBeVisible();
  await page.getByRole("button", { name: /Paneer Tikka/ }).click();
  await expect(page.getByText("Drop:").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Hostel B mess door").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: /Confirm · ₹60/ }).click();
  await expect(page.getByText(/Confirmed 3:59 pm/).filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel(/Pickup code 4 8 2 1/)).toBeVisible();
  expect(Date.now() - started).toBeLessThan(30_000);

  // 2. Ops: 4:00 pm → 64 add-ons become 3 kitchen batches and N sub-orders
  await asRole(page, /^Ops\b/);
  await setClock(page, "4:00 pm");
  await expect(page.getByText("64", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("kitchens cooking to count").filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Swiggy orders \(after ₹1,000 split\)/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/waiting for the mess committee/).filter({ visible: true })).toBeVisible();

  // Committee: the required explicit confirmation
  await asRole(page, /Mess committee/);
  await expect(page.getByRole("heading", { name: "Review & confirm batch" })).toBeVisible();
  await page.getByRole("button", { name: /^Confirm \d+ orders/ }).click();
  await expect(page.getByText("Confirmed", { exact: true }).filter({ visible: true })).toBeVisible();

  // 3. Ops: 7:50 pm → student sees shelf 3 · code 4821
  await asRole(page, /^Ops\b/);
  await setClock(page, "7:50 pm");
  await expect(page.getByText(/delivered/).filter({ visible: true }).first()).toBeVisible();
  await asRole(page, /I'm a student/);
  await expect(page.getByText(/Pickup rack, shelf 3/).filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel(/Pickup code 4 8 2 1/)).toBeVisible();
  await expect(page.getByText("Ready on the rack").filter({ visible: true })).toBeVisible();
});

test("after cutoff the student can't order", async ({ page }) => {
  await asRole(page, /^Ops\b/);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Reset demo/ }).click();
  await setClock(page, "4:00 pm");
  await asRole(page, /I'm a student/);
  await expect(page.getByRole("button", { name: "Slot closed — see you tomorrow" })).toBeDisabled();
});
