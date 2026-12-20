import { expect, test, type Page } from "@playwright/test";

/** Demo script steps 4–5: organiser → CodeSprint → poll counts → plan → approve → track; club meet repeat. */
async function asOrganiser(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /I'm an organiser/ }).click();
  await expect(page).toHaveURL(/\/organiser$/, { timeout: 15_000 });
}

test.describe.configure({ mode: "serial" });

test("hackathon: diet poll → AI plan → approve → order & track", async ({ page }) => {
  // fresh demo data
  await page.request.post("/api/demo/role", { data: { role: "ops" } });
  await page.request.post("/api/ops/reset");
  await asOrganiser(page);
  await page.getByRole("link", { name: /CodeSprint 24h/ }).click();

  // Step 2 — diet poll
  await expect(page.getByText(/118\s*of 120 replied/).filter({ visible: true })).toBeVisible();
  for (const chip of [/Veg 68/, /Non-veg 42/, /Jain 8/, /Peanut allergy 3/]) await expect(page.getByRole("listitem").filter({ hasText: chip }).first()).toBeVisible();
  await expect(page.getByLabel("QR code for the diet poll")).toBeVisible();
  await expect(page.getByText(/Check 2 unclear answers/).filter({ visible: true })).toBeVisible();

  // Step 3 — AI plan
  await page.getByRole("button", { name: /Plan the meals/ }).click();
  await page.getByRole("button", { name: "Generate plan" }).click();
  await expect(page.getByText(/a head/).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/peanut allergy/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Confirm with restaurant").filter({ visible: true }).first()).toBeVisible();
  for (const meal of ["Dinner", "Late snacks", "Breakfast"]) await expect(page.getByText(meal, { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/peanut-free/i).filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Approve plan" }).click();
  await page.getByRole("button", { name: /Confirm & schedule/ }).click();

  // Step 4 — order & track
  await expect(page.getByRole("heading", { name: /CodeSprint 24h, orders/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Dinner/ }).click();
  await page.getByRole("button", { name: /Demo: jump to/ }).click();
  await expect(page.getByText(/cooking|on the way|delivered/i).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
});

test("public diet poll accepts an answer and parses it", async ({ page, request }) => {
  await request.post("/api/demo/role", { data: { role: "organiser" } });
  const res = await request.post("/api/poll/poll_codesprint_7f3k", { data: { name: "Test Person", answer: "Jain, allergic to peanuts" } });
  const j = await res.json();
  expect(j.parsed.diet).toBe("jain");
  expect(j.parsed.allergies).toContain("peanut");
  await page.goto("/poll/poll_codesprint_7f3k");
  await expect(page.getByRole("heading", { name: "CodeSprint 24h" })).toBeVisible();
});

test("club meet: repeat last week for 25 in one tap", async ({ page }) => {
  await asOrganiser(page);
  await page.getByRole("button", { name: /Repeat last week for 25/ }).click();
  await expect(page).toHaveURL(/\/organiser\/.+step=plan/, { timeout: 30_000 });
  await expect(page.getByText(/a head/).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Meet snacks", { exact: true }).filter({ visible: true })).toBeVisible();
});
