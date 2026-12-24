import { expect, test, type Page } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import {
  BASE_URL,
  createHumanVsAiGame,
  createHumanVsHumanLobby,
} from "./helpers/match-flow";

const server = process.env.NETGRID_E2E_SERVER_URL;
const password = "Statistik Browser Beta 2026!";
const messages = { de, en, fr };
async function invite(
  admin: Page,
  player: Page,
  loginName: string,
  displayName: string,
) {
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  const login = await admin.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);
  const account = await login.json();
  const invitation = await admin.request.post(
    server + "/api/account/admin/invites",
    {
      headers: { origin: BASE_URL, "x-netgrid-csrf": account.csrfToken },
      data: { note: "Isolated menu logout E2E" },
    },
  );
  expect(invitation.ok()).toBe(true);
  const token = (await invitation.json()).inviteToken;
  const accepted = await player.request.post(
    server + `/api/account/invites/${encodeURIComponent(token)}/accept`,
    {
      headers: { origin: BASE_URL },
      data: { loginName, displayName, password },
    },
  );
  expect(accepted.ok()).toBe(true);
}
async function login(page: Page, loginName: string) {
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  const result = await page.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: { loginName, password },
  });
  expect(result.ok()).toBe(true);
}
async function openMenu(page: Page, locale: keyof typeof messages) {
  await page
    .context()
    .addCookies([{ name: "netgrid.locale", value: locale, url: BASE_URL }]);
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  const nav = page.getByRole("navigation", {
    name: messages[locale].AppShell.navigation.startAriaLabel,
  });
  await expect(
    nav.getByRole("button", {
      name: messages[locale].Account.panel.logout,
      exact: true,
    }),
  ).toBeVisible();
  return nav;
}

test("real menu logout is adjacent, responsive, accessible, single-session and retryable in DE EN FR", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const adminContext = await browser.newContext();
  const contexts = await Promise.all(
    ["de", "en", "fr"].map(() =>
      browser.newContext({ viewport: { width: 1440, height: 900 } }),
    ),
  );
  try {
    const pages = await Promise.all(
      contexts.map((context) => context.newPage()),
    );
    const admin = await adminContext.newPage();
    await invite(admin, pages[0]!, "menu_logout", "WunderRunner");
    await login(pages[1]!, "menu_logout");
    await login(pages[2]!, "menu_logout");
    await adminContext.close();
    for (const [index, locale] of (["de", "en", "fr"] as const).entries()) {
      const page = pages[index]!;
      const t = messages[locale];
      const nav = await openMenu(page, locale);
      const logout = nav.getByRole("button", {
        name: t.Account.panel.logout,
        exact: true,
      });
      const profile = nav.locator(".entryAccountActions > button").first();
      await expect(profile).toContainText(t.AppShell.navigation.profile);
      // The real maximum-length display name, not a fabricated oversized string.
      await expect(
        profile.getByText("WunderRunner", { exact: true }),
      ).toBeAttached();
      await expect(logout).toHaveAttribute("title", t.Account.panel.logout);
      await expect(logout.locator("svg")).toBeVisible();
      await expect(logout.locator("span")).toBeVisible();
      for (const width of [1440, 960, 940, 720, 430, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(logout.locator("span")).toHaveCount(1);
        if (width > 940) await expect(logout.locator("span")).toBeVisible();
        else await expect(logout.locator("span")).not.toBeVisible();
        const box = await nav.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          const entries = Array.from(element.querySelectorAll("button")).map(
            (e) => e.getBoundingClientRect(),
          );
          const accountButton = element.querySelector<HTMLElement>(
            ".entryAccountActions > button",
          )!;
          const exitButton =
            element.querySelector<HTMLElement>(".entryLogout")!;
          const account = accountButton.getBoundingClientRect();
          const exit = exitButton.getBoundingClientRect();
          return {
            bounds: [bounds.left, bounds.right] as const,
            entries: entries.map((e) => [e.left, e.right, e.top, e.bottom]),
            profile: [account.left, account.right, account.top] as const,
            exit: [exit.left, exit.right, exit.top] as const,
            profileOverflow:
              accountButton.scrollWidth - accountButton.clientWidth,
            exitOverflow: exitButton.scrollWidth - exitButton.clientWidth,
          };
        });
        expect(box.bounds[0]).toBeGreaterThanOrEqual(-1);
        expect(box.bounds[1]).toBeLessThanOrEqual(width + 1);
        expect(box.exit[0]).toBeGreaterThanOrEqual(box.profile[1]);
        expect(box.exit[2]).toBeCloseTo(box.profile[2], 0);
        expect(box.profileOverflow).toBeLessThanOrEqual(1);
        expect(box.exitOverflow).toBeLessThanOrEqual(1);
        for (let a = 0; a < box.entries.length; a++)
          for (let b = a + 1; b < box.entries.length; b++) {
            const x = box.entries[a]!,
              y = box.entries[b]!;
            expect(
              Math.min(x[1]!, y[1]!) - Math.max(x[0]!, y[0]!) > 1 &&
                Math.min(x[3]!, y[3]!) - Math.max(x[2]!, y[2]!) > 1,
            ).toBe(false);
          }
      }
      // Profile is still an independent action. Hover and focus must be visible.
      await profile.click();
      await expect(page.locator(".accountPanel")).toBeVisible();
      await nav
        .getByRole("button", { name: t.AppShell.navigation.games, exact: true })
        .click();
      await page.mouse.move(1, 1);
      const normalBackground = await logout.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      await logout.hover();
      expect(
        await logout.evaluate(
          (element) => getComputedStyle(element).backgroundColor,
        ),
      ).not.toBe(normalBackground);
      await page.mouse.move(1, 1);
      // Distinct profile action, focus order and visible focus.
      await profile.focus();
      await page.keyboard.press("Tab");
      await expect(logout).toBeFocused();
      expect(
        await logout.evaluate(
          (element) => getComputedStyle(element).outlineStyle,
        ),
      ).not.toBe("none");
      let logoutRequests = 0,
        revokeRequests = 0;
      page.on("request", (request) => {
        const pathname = new URL(request.url()).pathname;
        if (pathname === "/api/account/logout" && request.method() === "POST")
          logoutRequests++;
        if (pathname === "/api/account/sessions/revoke-all") revokeRequests++;
      });
      if (locale === "de") {
        // Controlled HTTP failure only for the sign-out request, not the live account/session server.
        let release!: () => void;
        const waiting = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/account/logout", async (route) => {
          if (route.request().method() !== "POST") return route.continue();
          await waiting;
          await route.fulfill({
            status: 503,
            headers: {
              "access-control-allow-origin": BASE_URL,
              "access-control-allow-credentials": "true",
            },
            json: {
              error: {
                code: "fixture_unavailable",
                message: "Test-Abmeldung vorübergehend nicht möglich",
              },
            },
          });
        });
        const bounds = await logout.boundingBox();
        await page.mouse.dblclick(
          bounds!.x + bounds!.width / 2,
          bounds!.y + bounds!.height / 2,
        );
        await expect(logout).toBeDisabled();
        expect(logoutRequests).toBe(1);
        expect(revokeRequests).toBe(0);
        release();
        await expect(
          page
            .getByRole("alert")
            .filter({ hasText: "Test-Abmeldung vorübergehend nicht möglich" }),
        ).toBeVisible();
        await expect(logout).toBeEnabled();
        await page.unroute("**/api/account/logout");
      }
      const actual = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/account/logout" &&
          response.request().method() === "POST",
      );
      if (locale === "de") {
        await logout.focus();
        await page.keyboard.press("Enter");
      } else await logout.click();
      expect((await actual).ok()).toBe(true);
      await expect(
        nav.getByRole("button", { name: t.Account.panel.logout, exact: true }),
      ).toHaveCount(0);
      await expect(
        nav.getByRole("button", {
          name: t.AppShell.navigation.account,
          exact: true,
        }),
      ).toBeVisible();
      expect(logoutRequests).toBe(locale === "de" ? 2 : 1);
      expect(revokeRequests).toBe(0);
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    }
  } finally {
    await Promise.allSettled(
      [...contexts, adminContext].map((context) => context.close()),
    );
  }
});

test("real active-game and waiting-room profile retain the existing sign-out routes", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const adminContext = await browser.newContext();
  const activeContext = await browser.newContext();
  const waitContext = await browser.newContext();
  try {
    const admin = await adminContext.newPage();
    const active = await activeContext.newPage();
    const waiting = await waitContext.newPage();
    await invite(admin, active, "menu_active", "AktivRunner");
    await invite(admin, waiting, "menu_waiting", "WarteRunner");
    await adminContext.close();
    for (const page of [active, waiting])
      await page
        .context()
        .addCookies([{ name: "netgrid.locale", value: "de", url: BASE_URL }]);
    await createHumanVsAiGame(active, "menu-logout-active");
    const nav = active.getByRole("navigation", {
      name: de.AppShell.navigation.ariaLabel,
    });
    await expect(
      nav.getByRole("button", { name: de.Account.panel.logout, exact: true }),
    ).toHaveCount(0);
    await nav
      .getByRole("button", {
        name: de.AppShell.navigation.openProfile,
        exact: true,
      })
      .click();
    await expect(
      nav.getByRole("button", { name: de.Account.panel.logout, exact: true }),
    ).toHaveCount(0);
    let requests = 0;
    active.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/account/logout") requests++;
    });
    await active
      .locator(".accountPanel")
      .getByRole("button", { name: de.Account.panel.logout, exact: true })
      .click();
    const dialog = active.getByRole("alertdialog");
    await expect(
      dialog.getByText(de.Account.panel.matchDisconnect),
    ).toBeVisible();
    expect(requests).toBe(0);
    await dialog
      .getByRole("button", {
        name: de.AppShell.confirmationDialog.cancel,
        exact: true,
      })
      .click();
    await expect(dialog).toHaveCount(0);
    expect(requests).toBe(0);
    await nav
      .getByRole("button", {
        name: de.AppShell.navigation.backToActiveGame,
        exact: true,
      })
      .click();
    await expect(active.getByTestId("active-board")).toBeVisible();

    await createHumanVsHumanLobby(waiting, "runner");
    const menu = waiting.getByRole("navigation", {
      name: de.AppShell.navigation.startAriaLabel,
    });
    await expect(
      menu.getByRole("button", { name: de.Account.panel.logout, exact: true }),
    ).toHaveCount(0);
    await menu
      .getByRole("button", {
        name: new RegExp(de.AppShell.navigation.profile + "$"),
      })
      .click();
    const logout = waiting
      .locator(".accountPanel")
      .getByRole("button", { name: de.Account.panel.logout, exact: true });
    await expect(logout).toBeVisible();
    const response = waiting.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/account/logout" &&
        r.request().method() === "POST",
    );
    await logout.click();
    expect((await response).ok()).toBe(true);
    await expect(waiting.getByRole("alertdialog")).toHaveCount(0);
  } finally {
    await Promise.allSettled(
      [activeContext, waitContext, adminContext].map((c) => c.close()),
    );
  }
});
