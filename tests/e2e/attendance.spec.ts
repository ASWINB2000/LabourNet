import { expect, test, type Page } from "@playwright/test";
import { BUILDER, SITE, applyAndAccept, postJob, signIn } from "./helpers";

/** Runs with NEXT_PUBLIC_FACE_ENGINE=fake: no camera, "Simulate face" buttons stand in for a real face. */

async function crewNames(page: Page): Promise<string[]> {
  await page.goto("/c/today");
  const rows = page.getByTestId("crew-row");
  await expect(rows.first()).toBeVisible();
  const n = await rows.count();
  const names: string[] = [];
  for (let i = 0; i < n; i++) names.push(((await rows.nth(i).innerText()).split("\n")[1] ?? "").replace(/\s*\(you\)\s*$/, "").trim());
  return names;
}

async function enrol(page: Page, name: string) {
  await page.goto("/c/team");
  const row = page.locator("li").filter({ hasText: name }).first();
  await row.getByRole("button", { name: /Set up face check-in/ }).click();
  await expect(page.getByTestId("face-consent")).toBeVisible();
  await page.getByRole("button", { name: "I agree" }).click();
  await page.getByRole("button", { name: "Simulate face" }).click();
  await expect(page.getByTestId("face-success-tick")).toBeVisible();
  await expect(row.getByText("Face set up")).toBeVisible({ timeout: 20_000 });
}

test.describe("layered attendance", () => {
  test("enrol with consent, face check-in, wrong person falls back to supervisor, builder approves and confirms the day", async ({ browser }) => {
    const title = `E2E face crew ${Date.now()}`;
    const b = await signIn(browser, BUILDER, SITE, true);
    const c = await signIn(browser, "9000000005");
    try {
      const jobId = await postJob(b.page, title, { masons: 2 });
      await applyAndAccept(b.page, c.page, title, jobId);

      const [a, bName] = await crewNames(c.page);
      expect(a).toBeTruthy();
      expect(bName).toBeTruthy();
      expect(a).not.toBe(bName);

      // Consent screen first, then the scan.
      await enrol(c.page, a);
      await enrol(c.page, bName);

      await c.page.goto("/c/today");
      await expect(c.page.getByTestId("scan-next")).toBeEnabled({ timeout: 30_000 });

      // Worker A: face ok.
      await c.page.getByRole("button", { name: `Scan ${a}` }).click();
      await c.page.getByRole("button", { name: "Simulate face" }).click();
      await expect(c.page.getByTestId("face-success-name")).toHaveText(a);

      // The kiosk hands over to the next person; worker B is not recognised, twice.
      await expect(c.page.getByTestId("face-capture")).toBeVisible();

      await c.page.getByLabel("Simulate which crew member").selectOption({ label: bName });
      await c.page.getByRole("button", { name: "Simulate wrong person" }).click();
      await expect(c.page.getByTestId("face-fail-message")).toBeVisible();
      await c.page.getByRole("button", { name: "Try again" }).click();
      await c.page.getByLabel("Simulate which crew member").selectOption({ label: bName });
      await c.page.getByRole("button", { name: "Simulate wrong person" }).click();
      await expect(c.page.getByTestId("face-fail-message")).toBeVisible();
      await c.page.getByRole("button", { name: /Send to supervisor for approval/ }).click();
      // The phone does not know who this is: pick the worker.
      await c.page.getByRole("button", { name: bName }).click();
      await expect(c.page.locator('[data-testid="crew-row"]', { hasText: bName })).toContainText(/Awaiting supervisor/);
      await expect(c.page.locator('[data-testid="crew-row"]', { hasText: a })).toContainText(/Face verified/);

      // Builder: approve B, confirm the day.
      await b.page.goto(`/b/jobs/${jobId}`);
      await expect(b.page.getByTestId("attendance-count")).toHaveText(/1 of 2/);
      await expect(b.page.getByTestId("approval-row")).toHaveCount(1);
      await b.page.getByRole("button", { name: `Approve ${bName}` }).click();
      await expect(b.page.getByTestId("attendance-count")).toHaveText(/2 of 2/);
      await b.page.getByTestId("confirm-day").click();
      await expect(b.page.getByTestId("day-status")).toHaveText(/confirmed/i);
    } finally {
      await b.ctx.close();
      await c.ctx.close();
    }
  });

  test("no-show alert: builder requests a replacement and sees the new job", async ({ browser }) => {
    const title = `E2E no-show ${Date.now()}`;
    const b = await signIn(browser, BUILDER, SITE, true);
    const c = await signIn(browser, "9000000006");
    try {
      // The shift ran from midnight to 23:59, so the 30-minute alert is due whatever time the test runs.
      const jobId = await postJob(b.page, title, { masons: 2, shiftStart: "00:00", shiftEnd: "23:59" });
      await applyAndAccept(b.page, c.page, title, jobId);

      await b.page.goto(`/b/jobs/${jobId}`);
      const alert = b.page.getByTestId("no-show-alert");
      await expect(alert).toContainText(/2 of 2 workers haven.t checked in/);
      await b.page.getByTestId("request-replacement").click();
      const link = b.page.getByTestId("replacement-link");
      await expect(link).toBeVisible();
      await expect(link).toContainText(/Replacement: 2 Mason/);
      await link.click();
      await b.page.waitForURL(/\/b\/jobs\/[^/]+\/bids/);
      await expect(b.page.getByText(/Replacement: 2 Mason/).first()).toBeVisible();
    } finally {
      await b.ctx.close();
      await c.ctx.close();
    }
  });
});
