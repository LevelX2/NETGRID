import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import type {
  BetaAdminAction,
  BetaAdminSnapshot,
} from "../../apps/web/features/account/beta-administration-client";

const bundle = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
      import {MaintenanceServerView} from "./app/maintenance/server-view";
      const { messages, area, internet, locale = "de" } = window.fixture;
      const request = (path, init = {}) => {
        const headers = new Headers(init.headers);
        if (init.method === "POST") headers.set("x-netgrid-csrf", "fixture-maintenance");
        return fetch(path, { ...init, headers });
      };
      createRoot(document.querySelector("#root")).render(
        <IntlProvider locale={locale} timeZone="Europe/Berlin" messages={messages}>
          <MaintenanceSessionContext.Provider value={{status:"authenticated", accountAdmin: internet, internet, csrfToken:"fixture-maintenance", request}}>
            <MaintenanceServerView area={area} />
          </MaintenanceSessionContext.Provider>
        </IntlProvider>);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  plugins: [
    {
      name: "unmounted-language-navigation",
      setup(builder) {
        // The unmounted locale control imports Next routing. The fixture
        // itself uses actual document navigation between fixed test routes.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "maintenance-announcement-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "maintenance-announcement-fixture" },
          () => ({
            contents: "export const useRouter = () => ({refresh() {}});",
          }),
        );
      },
    },
  ],
});

function snapshot(): BetaAdminSnapshot {
  return {
    accountEmailMode: "optional",
    legalPages: {
      imprint: "",
      privacyDe: "",
      privacyEn: "",
      privacyFr: "",
      termsDe: "",
      termsEn: "",
      termsFr: "",
    },
    settings: {
      limit: 20,
      registrationOpen: true,
      selfRegistrationOpen: false,
      registrationWithoutEmailOpen: true,
      admissionOpen: true,
      newMatchesOpen: true,
      aiVsAiOpen: true,
      aiMatchLimit: null,
      maintenance: "off",
      announcement: null,
      disconnectGraceMs: 300000,
      offerMs: 90000,
      menuWarningMs: 780000,
      menuIdleMs: 900000,
      aiWarningMs: 1200000,
      aiIdleMs: 1500000,
      matchInterruptVisibilityMs: 30_000,
      humanAiPreparationTimeoutMs: 300_000,
      humanAiRegularTimeoutMs: 86_400_000,
      humanHumanAbortAfterMs: 300_000,
      humanHumanPauseTimeoutMs: 172_800_000,
      fullStorageReconnectGraceMs: 300_000,
      matchInactivityWarningMs: 1_500_000,
      matchInactivityTimeoutMs: 1_800_000,
      maxActiveMatchesPerAccount: 1,
      maxStoredHumanMatchesPerHost: 5,
      maxStoredAiMatchesPerAccount: 1,
    },
    accounts: [
      {
        accountId: "fixture-private-account",
        loginName: "fixture-private-login",
        displayName: "Fixture private user",
        status: "active",
        state: "waiting",
        createdAt: null,
        priority: false,
      },
    ],
    totals: {
      registered: 1,
      active: 1,
      occupiedSeats: 2,
      connectedSeats: 1,
      reservedSeats: 1,
      offeredSeats: 0,
      playing: 1,
      waiting: 3,
      aiMatches: 1,
      aiMatchesInUse: 0,
      humanMatches: 0,
    },
    metrics: null,
  };
}

const styles = [
  "styles/tokens.css",
  "styles/base.css",
  "styles/shell.css",
  "styles/theme.css",
  "styles/account.css",
  "maintenance/maintenance.css",
]
  .map((file) =>
    readFileSync(
      new URL("../../apps/web/app/" + file, import.meta.url),
      "utf8",
    ),
  )
  .join("\n");

test.use({ timezoneId: "Europe/Berlin" });

for (const [locale, width, internet] of [
  ["de", 1440, false],
  ["fr", 390, true],
] as const) {
  test(`BE-05 announcement ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const messages = locale === "fr" ? fr : de;
    const t = messages.BetaAdministration;
    const currentText = internet
      ? "Annonce fictive : " + "Long avis synthétique. ".repeat(20)
      : null;
    const data = snapshot();
    data.settings.announcement = currentText;
    data.settings.deadlineAt = internet
      ? Date.parse("2027-01-03T11:30:00Z")
      : null;
    data.settings.important = internet;
    const path = internet
      ? "/api/account/beta/admin"
      : "/api/storage/maintenance/beta-announcement";
    const writes: BetaAdminAction[] = [];
    let reject = false;
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/announcements")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname !== path) return route.abort();
      if (req.method() === "GET") return route.fulfill({ json: data });
      const write = req.postDataJSON() as BetaAdminAction;
      writes.push(write);
      expect(req.headers()["x-netgrid-csrf"]).toBe("fixture-maintenance");
      if (reject)
        return route.fulfill({
          status: 409,
          json: { error: { code: "synthetic_reject" } },
        });
      if (write.action !== "setAnnouncement") return route.abort();
      const { announcement, deadlineAt, important } = write;
      Object.assign(data.settings, { announcement, deadlineAt, important });
      return route.fulfill({ json: internet ? { ok: true } : data });
    });
    await page.goto("https://netgrid.test/maintenance/announcements");
    await page.addStyleTag({ content: styles });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages, area: "announcements", internet, locale }) +
        ";" +
        (await bundle).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.announcement.title, exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel(t.announcement.text)).toHaveValue(
      currentText ?? "",
    );
    const dir = process.env.NETGRID_BE_CAPTURE,
      phase = process.env.NETGRID_BE_STAGE ?? "after";
    if (dir) {
      await mkdir(dir, { recursive: true });
      await page.screenshot({
        path: `${dir}/${phase}-${width}.png`,
        animations: "disabled",
      });
    }
    if (phase === "before") return;
    const offset = await page
      .getByRole("checkbox", { name: t.announcement.important, exact: true })
      .evaluate((box) => {
        const label = box.closest("label")!;
        const text = document.createRange();
        text.setStartAfter(box);
        text.setEnd(label, label.childNodes.length);
        const line = Array.from(text.getClientRects()).find(
          (rect) => rect.width > 0,
        )!;
        const check = box.getBoundingClientRect();
        return Math.abs(
          check.top + check.height / 2 - (line.top + line.height / 2),
        );
      });
    expect(offset).toBeLessThanOrEqual(2);
    const published = page.getByRole("region", {
      name: t.announcement.editor.published,
    });
    const editor = page.getByRole("form", {
      name: t.announcement.editor.draft,
    });
    const text = editor.getByRole("textbox", {
      name: t.announcement.text,
      exact: true,
    });
    const deadline = editor.getByLabel(t.announcement.deadline, {
      exact: true,
    });
    const save = editor.getByRole("button", {
      name: internet ? t.announcement.editor.update : t.announcement.save,
      exact: true,
    });
    await expect(deadline).toHaveAccessibleDescription(
      t.announcement.editor.timeZone.replace("{zone}", "Europe/Berlin"),
    );
    if (currentText) {
      await expect(
        published.getByText(currentText, { exact: true }),
      ).toBeVisible();
      await expect(published.locator("time")).toHaveAttribute(
        "datetime",
        "2027-01-03T11:30:00.000Z",
      );
      await expect(deadline).toHaveValue("2027-01-03T12:30");
      await expect(
        published.getByText(t.announcement.editor.markedImportant),
      ).toBeVisible();
    } else {
      await expect(
        published.getByText(t.announcement.editor.empty),
      ).toBeVisible();
    }
    await expect(save).toBeDisabled();
    await text.fill("Ein verworfener Entwurf");
    await expect(editor.getByText(t.announcement.editor.unsaved)).toBeVisible();
    await editor
      .getByRole("button", { name: t.announcement.editor.discard, exact: true })
      .click();
    await expect(text).toHaveValue(currentText ?? "");
    expect(writes).toHaveLength(0);
    const replacement = "Neue synthetische Meldung";
    await text.fill(replacement);
    await expect(text).toHaveAccessibleDescription(
      t.announcement.editor.characters
        .replace("{count}", String(replacement.length))
        .replace("{limit}", "500"),
    );
    await expect(published.getByText(replacement, { exact: true })).toHaveCount(
      0,
    );
    await deadline.fill(internet ? "" : "2027-02-02T15:40");
    reject = true;
    await save.click();
    await expect(page.getByRole("alert")).toContainText(t.messages.rejected);
    await expect(text).toHaveValue(replacement);
    await expect(published.getByText(replacement, { exact: true })).toHaveCount(
      0,
    );
    reject = false;
    await save.click();
    await expect(page.getByRole("status")).toContainText(t.messages.saved);
    await expect(
      published.getByText(replacement, { exact: true }),
    ).toBeVisible();
    expect(writes.at(-1)).toMatchObject({
      action: "setAnnouncement",
      announcement: replacement,
      deadlineAt: internet ? null : Date.parse("2027-02-02T14:40:00Z"),
    });
    if (internet)
      await expect(
        published.getByText(t.announcement.editor.unlimited),
      ).toBeVisible();
    else
      await expect(published.locator("time")).toHaveAttribute(
        "datetime",
        "2027-02-02T14:40:00.000Z",
      );
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    const remove = editor.getByRole("button", {
      name: t.announcement.remove,
      exact: true,
    });
    page.once("dialog", (dialog) => dialog.dismiss());
    await remove.click();
    expect(writes).toHaveLength(2);
    page.once("dialog", (dialog) => dialog.accept());
    await remove.click();
    await expect(
      published.getByText(t.announcement.editor.empty),
    ).toBeVisible();
    expect(writes.at(-1)).toMatchObject({
      action: "setAnnouncement",
      announcement: null,
      deadlineAt: null,
      important: false,
    });
  });
}
