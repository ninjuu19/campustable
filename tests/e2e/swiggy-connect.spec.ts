import { expect, test } from "@playwright/test";
import { startFakeSwiggy } from "../support/fake-swiggy";

/**
 * Phase 7: Ops → Connect Swiggy → (stand-in) Swiggy login → back to Ops → Live check.
 * Runs against a local stand-in for mcp.swiggy.com (port 3199), never the real service.
 */
let stop: (() => Promise<void>) | undefined;
test.beforeAll(async () => {
  ({ stop } = await startFakeSwiggy(3199));
});
test.afterAll(async () => stop?.());

test("ops connects the batch owner's Swiggy account and runs a read-only live check", async ({ page }) => {
  await page.request.post("/api/demo/role", { data: { role: "ops" } });
  await page.goto("/ops");
  await expect(page.getByRole("heading", { name: "Swiggy connection" })).toBeVisible();
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible();
  await expect(page.getByText("Off (safe)")).toBeVisible();

  await page.getByRole("link", { name: /Connect Swiggy/ }).click();
  await expect(page).toHaveURL(/\/ops\?swiggy=connected/, { timeout: 15_000 });
  await expect(page.getByText("Swiggy account connected.")).toBeVisible();

  await page.getByRole("button", { name: /Live check/ }).click();
  await expect(page.getByText(/Live: \d+ Food tools, 2 saved addresses/)).toBeVisible();
  await expect(page.getByText("Real Biryani")).toBeVisible();
  await expect(page.getByText("Shut Cafe")).toHaveCount(0); // closed kitchens hidden
  await expect(page.getByText(/Nothing was ordered/)).toBeVisible();

  await page.getByRole("button", { name: /Disconnect/ }).click();
  await expect(page.getByRole("link", { name: /Connect Swiggy/ })).toBeVisible();
});

test("a forged Swiggy callback is refused", async ({ page }) => {
  await page.goto("/api/swiggy/callback?code=stolen&state=forged");
  await expect(page).toHaveURL(/swiggy=error/);
});
