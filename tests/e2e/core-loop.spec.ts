import { expect, test } from "@playwright/test";

import { BUILDER, OUTSIDE, applyAndAccept, postJob, signIn } from "./helpers";

const CONTRACTOR = "9000000002";

test.describe("core loop", () => {
  test("builder posts, contractor applies, builder accepts, crew is approved by the supervisor, builder sees attendance", async ({ browser }) => {
    const title = `E2E masonry ${Date.now()}`;
    const b = await signIn(browser, BUILDER);
    const c = await signIn(browser, CONTRACTOR);
    try {
      const jobId = await postJob(b.page, title, { masons: 1 });
      await applyAndAccept(b.page, c.page, title, jobId);

      // No face set up yet: the contractor sends the worker to the supervisor, who approves.
      await c.page.goto("/c/today");
      await expect(c.page.getByTestId("crew-row")).toHaveCount(1);
      await expect(c.page.getByRole("button", { name: /^Send .* to supervisor$/ })).toBeEnabled();
      await c.page.getByRole("button", { name: /^Send .* to supervisor$/ }).click();
      await expect(c.page.getByTestId("crew-row")).toContainText(/Awaiting supervisor/);

      await b.page.goto(`/b/jobs/${jobId}`);
      await b.page.getByRole("button", { name: /^Approve / }).click();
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
      const jobId = await postJob(b.page, title, { masons: 1 });
      await applyAndAccept(b.page, c.page, title, jobId);

      await c.page.goto("/c/today");
      await expect(c.page.getByTestId("crew-row")).toHaveCount(1);
      // The phone is a kilometre away: the kiosk stays locked and the server would refuse anyway.
      await c.ctx.setGeolocation(OUTSIDE);
      await c.page.reload();
      await expect(c.page.getByTestId("kiosk-hint")).toContainText(/within 200 m of the site/);
      await expect(c.page.getByTestId("scan-next")).toBeDisabled();

      await b.page.goto(`/b/jobs/${jobId}`);
      await expect(b.page.getByTestId("attendance-count")).toHaveText(/0 of 1/);
    } finally {
      await b.ctx.close();
      await c.ctx.close();
    }
  });
});
