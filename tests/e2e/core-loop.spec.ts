import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

// Kakkanad site (Skyline Towers, Block B): 10.0089, 76.3487, 200 m radius.
const SITE = { latitude: 10.0089, longitude: 76.3487, accuracy: 12 };
const OUTSIDE = { latitude: 10.0089, longitude: 76.3487 + 0.011, accuracy: 12 }; // about 1.2 km east
const BUILDER = "9000000001";
const CONTRACTOR = "9000000002";

async function signIn(browser: Browser, phone: string, geo = SITE): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({
    permissions: ["geolocation"],
    geolocation: geo,
    viewport: { width: 393, height: 852 },
    hasTouch: true,
    isMobile: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    baseURL: "http://localhost:3100",
  });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.waitForURL(/\/login\/otp/);
  await page.getByLabel("6-digit code").fill("123456");
  await page.waitForURL(/\/(b|c)(\/|$|\?)/, { timeout: 30_000 });
  return { ctx, page };
}

async function postJob(page: Page, title: string): Promise<string> {
  await page.goto("/b/post");
  await page.getByRole("button", { name: /^Mason/ }).click();
  await page.getByRole("button", { name: "Decrease Mason headcount" }).click(); // 2 -> 1
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Skyline Towers/ }).click();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const end = new Date(Date.now() + 2 * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  await page.getByLabel("Start date").fill(today);
  await page.getByLabel("End date").fill(end);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/^Mason/).fill("1000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Job title (optional)").fill(title);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Post job" }).click();
  await page.getByRole("link", { name: "View bids" }).click();
  await page.waitForURL(/\/b\/jobs\/[^/]+\/bids/);
  return page.url().match(/\/b\/jobs\/([^/]+)\/bids/)![1];
}

async function applyAndAccept(builder: Page, contractor: Page, title: string, jobId: string) {
  await contractor.goto("/c");
  await contractor.getByText(title).first().click();
  await contractor.getByRole("button", { name: /^Apply at/ }).click();
  await expect(contractor.getByText(/Applied at/).first()).toBeVisible();

  await builder.goto(`/b/jobs/${jobId}/bids`);
  await builder.getByRole("button", { name: /^Accept bid from/ }).first().click();
  await builder.getByRole("button", { name: "Accept and confirm team" }).click();
  await expect(builder.getByText("Accepted").first()).toBeVisible();
}

test.describe("core loop", () => {
  test("builder posts, contractor applies, builder accepts, crew checks in, builder sees attendance", async ({ browser }) => {
    const title = `E2E masonry ${Date.now()}`;
    const b = await signIn(browser, BUILDER);
    const c = await signIn(browser, CONTRACTOR);
    try {
      const jobId = await postJob(b.page, title);
      await applyAndAccept(b.page, c.page, title, jobId);

      await c.page.goto("/c/today");
      await expect(c.page.getByText(/You're at the site/)).toBeVisible();
      await c.page.getByRole("button", { name: "Check in" }).click();
      await c.page.getByRole("button", { name: /^Confirm check-in/ }).click();
      await expect(c.page.getByText(/Checked in \d+ on site/).first()).toBeVisible();

      await b.page.goto(`/b/jobs/${jobId}`);
      await expect(b.page.getByTestId("attendance-count")).toHaveText(/1 of 1/);
    } finally {
      await b.ctx.close();
      await c.ctx.close();
    }
  });

  test("check-in from outside the geofence is rejected with a friendly error", async ({ browser }) => {
    const title = `E2E outside ${Date.now()}`;
    const b = await signIn(browser, BUILDER);
    const c = await signIn(browser, "9000000003");
    try {
      const jobId = await postJob(b.page, title);
      await applyAndAccept(b.page, c.page, title, jobId);

      await c.page.goto("/c/today");
      await expect(c.page.getByText(/You're at the site/)).toBeVisible();
      await c.page.getByRole("button", { name: "Check in" }).click();
      // The phone moves away after the sheet opened; the server must still refuse.
      await c.ctx.setGeolocation(OUTSIDE);
      await c.page.getByRole("button", { name: /^Confirm check-in/ }).click();
      await expect(c.page.getByTestId("presence-error")).toContainText(/from the site/);

      await b.page.goto(`/b/jobs/${jobId}`);
      await expect(b.page.getByTestId("attendance-count")).toHaveText(/0 of 1/);
    } finally {
      await b.ctx.close();
      await c.ctx.close();
    }
  });
});
