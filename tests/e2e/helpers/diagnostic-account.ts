import type { Page } from "@playwright/test";

export async function mockDiagnosticAccount(page: Page) {
  let role: "admin" | "user" = "admin";
  await page.route("**/api/account/session", (route) =>
    route.fulfill({
      json: {
        account: {
          accountId: role,
          displayName: "Test " + role,
          status: "active",
          role,
        },
        session: {
          sessionId: "test-" + role,
          accountId: role,
          authStrength: "local_profile",
          expiresAt: "2099-01-01T00:00:00Z",
        },
        csrfToken: "test-only",
      },
    }),
  );
  await page.route("**/api/account/ui-preferences", (route) =>
    route.fulfill({
      json: { chronicleWidth: "wide", options: { portrait: "runner-1" } },
    }),
  );
  return async (next: "admin" | "user") => {
    role = next;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  };
}
