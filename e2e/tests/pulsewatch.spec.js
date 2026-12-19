import crypto from "node:crypto";
import { expect, test } from "@playwright/test";

const MOCK_BASE = "http://127.0.0.1:5101";
const API_BASE = "http://127.0.0.1:5100/api";

test.describe.serial("PulseWatch full-stack Playwright E2E", () => {
  test("1. Registration, SSE Live indicator, and theme persistence", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Playwright Tester");
    await page.getByLabel("Email address").fill("e2e@pulsewatch.local");
    await page.getByLabel("Password", { exact: true }).fill("TestPass123!");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("Live SSE")).toBeVisible({ timeout: 10000 });

    // Toggle dark mode and verify persistence across reload and /status
    await page.getByRole("button", { name: "Dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.goto("/status");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("2. Service monitoring with body assertion, POST custom headers, percentiles & SVG badge", async ({
    page,
    request,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("e2e@pulsewatch.local");
    await page.getByLabel("Password", { exact: true }).fill("TestPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Create GET monitor with expected body assertion
    await page.getByRole("button", { name: "Add service" }).first().click();
    await page.getByLabel("Service name").fill("Health API");
    await page.getByLabel("Endpoint URL").fill(`${MOCK_BASE}/ok`);
    await page.getByLabel("Body assertion (optional)").fill('"status":"ok"');
    await page.getByRole("button", { name: "Create service" }).click();

    await expect(page.locator(".service-card", { hasText: "Health API" })).toBeVisible();
    await expect(page.locator(".service-card", { hasText: "Health API" })).toContainText("up");
    await expect(
      page.locator(".service-card", { hasText: "Health API" }).locator(".uptime-bars"),
    ).toBeVisible();

    // Create POST monitor with custom header and JSON body
    await page.getByRole("button", { name: "Add service" }).first().click();
    await page.getByLabel("Service name").fill("GraphQL API");
    await page.getByLabel("Endpoint URL").fill(`${MOCK_BASE}/graphql`);
    await page.getByLabel("HTTP method").selectOption("POST");
    await page.getByLabel("POST JSON body (optional)").fill('{"query":"{ ok }"}');
    await page.getByLabel("Custom header name (optional)").fill("X-API-Key");
    await page.getByLabel("Custom header value").fill("secret123");
    await page.getByRole("button", { name: "Create service" }).click();

    await expect(page.locator(".service-card", { hasText: "GraphQL API" })).toContainText("up");

    // Open Health API detail and verify P50/P95/P99, body check pill, and SVG badge
    await page.locator(".service-card", { hasText: "Health API" }).click();
    await expect(page).toHaveURL(/\/services\/[0-9a-f]{24}$/);
    const serviceId = page.url().split("/").pop();

    await expect(page.getByText("Body check")).toBeVisible();
    await expect(page.getByText(/P50 \d+ms/)).toBeVisible();
    await expect(page.getByText(/P95 \d+ms/)).toBeVisible();
    await expect(page.getByText(/P99 \d+ms/)).toBeVisible();
    await expect(page.getByText("Embeddable Status Badge")).toBeVisible();

    // Verify SVG badge endpoint returns valid SVG
    const badgeRes = await request.get(`${API_BASE}/status/${serviceId}/badge.svg`);
    expect(badgeRes.status()).toBe(200);
    expect(badgeRes.headers()["content-type"]).toContain("image/svg+xml");
    const svgBody = await badgeRes.text();
    expect(svgBody).toContain("Health API");
    expect(svgBody).toContain("up");

    // Verify maintenance window toggle
    await page.getByRole("button", { name: "Maintenance 1h" }).click();
    await expect(page.getByText("1h maintenance window scheduled")).toBeVisible();
    await page.getByRole("button", { name: "End maintenance" }).click();
    await expect(page.getByText("Maintenance window ended")).toBeVisible();
  });

  test("3. Alert channels (HMAC webhook), auto-incident, timeline, postmortem & auto-recovery", async ({
    page,
    request,
  }) => {
    await request.get(`${MOCK_BASE}/reset-webhooks`);
    await request.get(`${MOCK_BASE}/toggle-flaky?down=1`);

    await page.goto("/login");
    await page.getByLabel("Email address").fill("e2e@pulsewatch.local");
    await page.getByLabel("Password", { exact: true }).fill("TestPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Add webhook alert channel and send test alert
    await page.getByRole("link", { name: "Alerts" }).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await page.getByRole("button", { name: "Add channel" }).first().click();
    await page.getByLabel("Channel name").fill("Mock Ops Hook");
    await page.getByLabel("Webhook URL").fill(`${MOCK_BASE}/webhook`);
    await page.getByLabel("Signing secret (optional)").fill("e2e-hmac-secret");
    await page.getByRole("button", { name: "Create channel" }).click();

    await expect(page.locator(".channel-card", { hasText: "Mock Ops Hook" })).toBeVisible();
    await page.getByRole("button", { name: "Send test" }).click();
    await expect(page.getByText("Test alert delivered to Mock Ops Hook")).toBeVisible();

    let hooks = await (await request.get(`${MOCK_BASE}/webhooks`)).json();
    expect(hooks.length).toBe(1);
    expect(hooks[0].event).toBe("test");
    const expectedTestSig =
      "sha256=" +
      crypto.createHmac("sha256", "e2e-hmac-secret").update(hooks[0].raw).digest("hex");
    expect(hooks[0].signature).toBe(expectedTestSig);

    // Create failing service and trigger 2nd failure to open incident + fire webhook
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.getByRole("button", { name: "Add service" }).first().click();
    await page.getByLabel("Service name").fill("Flaky Gateway");
    await page.getByLabel("Endpoint URL").fill(`${MOCK_BASE}/flaky`);
    await page.getByRole("button", { name: "Create service" }).click();
    await expect(page.locator(".service-card", { hasText: "Flaky Gateway" })).toContainText("down");

    await page.locator('button[aria-label="Run check for Flaky Gateway"]').click();
    await expect(page.getByText("Flaky Gateway is down").first()).toBeVisible();

    hooks = await (await request.get(`${MOCK_BASE}/webhooks`)).json();
    expect(hooks.some((h) => h.event === "incident.opened")).toBe(true);

    // Work the incident in Incidents -> IncidentDetail
    await page.getByRole("link", { name: "Incidents" }).click();
    await expect(page).toHaveURL(/\/incidents$/);
    await page.getByRole("button", { name: /Flaky Gateway is down/ }).click();
    await expect(page).toHaveURL(/\/incidents\/[0-9a-f]{24}$/);

    await page.getByRole("button", { name: "Assign to me" }).click();
    await expect(page.getByText("Assigned to Playwright Tester")).toBeVisible();

    await page.getByRole("button", { name: "Start investigating" }).click();
    await expect(page.getByText("open -> investigating")).toBeVisible();

    await page.getByLabel("Incident note").fill("Mitigating upstream 500 error.");
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByText("Mitigating upstream 500 error.")).toBeVisible();

    await page.getByRole("button", { name: "Copy Postmortem" }).click();
    await expect(page.getByText("Postmortem Markdown copied")).toBeVisible();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain("# Incident Postmortem: Flaky Gateway is down");
    expect(clipboardText).toContain("Mitigating upstream 500 error.");

    // Recover Flaky Gateway and verify auto-resolution + webhook
    await request.get(`${MOCK_BASE}/toggle-flaky?down=0`);
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.locator('button[aria-label="Run check for Flaky Gateway"]').click();
    await expect(page.locator(".service-card", { hasText: "Flaky Gateway" })).toContainText("up");

    hooks = await (await request.get(`${MOCK_BASE}/webhooks`)).json();
    expect(hooks.some((h) => h.event === "incident.resolved")).toBe(true);

    // Verify public status page shows all public operational services & segmented bars
    await page.goto("/status");
    await expect(page.getByText("All systems operational")).toBeVisible();
    await expect(page.locator(".public-service", { hasText: "Flaky Gateway" })).toBeVisible();
    await expect(page.locator(".public-service .uptime-bars").first()).toBeVisible();
  });

  test("4. Search, filter, and delete service cleanup", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("e2e@pulsewatch.local");
    await page.getByLabel("Password", { exact: true }).fill("TestPass123!");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByLabel("Filter services").fill("GraphQL");
    await expect(page.locator(".service-card")).toHaveCount(1);
    await expect(page.locator(".service-card")).toContainText("GraphQL API");

    await page.locator(".service-card", { hasText: "GraphQL API" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.locator(".modal").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
