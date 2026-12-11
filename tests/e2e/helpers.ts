import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

// Kakkanad site (Skyline Towers, Block B): 10.0089, 76.3487, 200 m radius.
export const SITE = { latitude: 10.0089, longitude: 76.3487, accuracy: 12 };
export const OUTSIDE = { latitude: 10.0089, longitude: 76.3487 + 0.011, accuracy: 12 }; // about 1.2 km east
export const BUILDER = "9000000001";

export async function signIn(browser: Browser, phone: string, geo = SITE, desktop = false): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({
    permissions: ["geolocation"],
    geolocation: geo,
    viewport: desktop ? { width: 1280, height: 900 } : { width: 393, height: 852 },
    hasTouch: !desktop,
    isMobile: !desktop,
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

/** Posts a masonry job through the wizard. `masons` is the headcount (default 2); `shiftStart` overrides the 08:00 default. */
export async function postJob(page: Page, title: string, opts: { masons?: number; shiftStart?: string; shiftEnd?: string } = {}): Promise<string> {
  const masons = opts.masons ?? 2;
  await page.goto("/b/post");
  await page.getByRole("button", { name: /^Mason/ }).click();
  for (let n = 2; n > masons; n--) await page.getByRole("button", { name: "Decrease Mason headcount" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Skyline Towers/ }).click();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const end = new Date(Date.now() + 2 * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  await page.getByLabel("Start date").fill(today);
  await page.getByLabel("End date").fill(end);
  if (opts.shiftStart) await page.getByLabel("Shift starts").fill(opts.shiftStart);
  if (opts.shiftEnd) await page.getByLabel("Shift ends").fill(opts.shiftEnd);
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

export async function applyAndAccept(builder: Page, contractor: Page, title: string, jobId: string) {
  await contractor.goto("/c");
  await contractor.getByText(title).first().click();
  await contractor.getByRole("button", { name: /^Apply at/ }).click();
  await expect(contractor.getByText(/Applied at/).first()).toBeVisible();

  await builder.goto(`/b/jobs/${jobId}/bids`);
  await builder.getByRole("button", { name: /^Accept bid from/ }).first().click();
  await builder.getByRole("button", { name: "Accept and confirm team" }).click();
  await expect(builder.getByText("Accepted").first()).toBeVisible();
}
