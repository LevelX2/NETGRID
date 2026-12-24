import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import deMaintenance from "../../apps/web/messages/maintenance/de.json" with { type: "json" };
import enMaintenance from "../../apps/web/messages/maintenance/en.json" with { type: "json" };
import frMaintenance from "../../apps/web/messages/maintenance/fr.json" with { type: "json" };

import type {
  BetaAdminAction,
  BetaAdminSnapshot,
} from "../../apps/web/features/account/beta-administration-client";

const web = new URL("../../apps/web/", import.meta.url);
const bundle = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {BetaAdministration} from "./features/account/BetaAdministration";
      import {LanBetaAnnouncement} from "./features/account/BetaAnnouncement";
      const { locale, messages, lan } = window.fixture;
      const request = (path, init = {}) => {
        const headers = new Headers(init.headers);
        if (init.method === "POST") headers.set("x-netgrid-csrf", "test-maintenance");
        return fetch(path, { ...init, headers });
      };
      const root = createRoot(document.querySelector("main"));
      root.render(<IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
        {lan ? <LanBetaAnnouncement request={request} /> : <BetaAdministration csrfToken="test-administrator" />}
      </IntlProvider>);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const css = readFileSync(new URL("app/styles/account.css", web), "utf8");

function fixture(): BetaAdminSnapshot {
  return {
    now: 1_798_000_000_000,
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
    releaseChannel: { build: "12614", detected: "development", override: null },
    accounts: [
      {
        accountId: "a",
        loginName: "guest-a",
        displayName: "Ada",
        email: "ada@example.test",
        status: "active",
        state: "seated",
        createdAt: 1_790_000_000_000,
        priority: false,
        note: "PRIVATE-NOTE",
      },
      {
        accountId: "z",
        loginName: "guest-z",
        displayName: "Zoé",
        status: "active",
        state: "waiting",
        createdAt: 1_791_000_000_000,
        queuePosition: 1,
        queuedAt: 1_797_999_900_000,
        priority: false,
      },
    ],
    totals: {
      registered: 2,
      active: 2,
      connectedSeats: 0,
      occupiedSeats: 1,
      reservedSeats: 1,
      offeredSeats: 0,
      playing: 0,
      waiting: 1,
      aiMatches: 0,
      aiMatchesInUse: 0,
      humanMatches: 0,
    },
    metrics: null,
  };
}

for (const [locale, messages, width] of [
  ["de", { ...de, Maintenance: { ...de.Maintenance, ...deMaintenance } }, 1080],
  ["en", { ...en, Maintenance: { ...en.Maintenance, ...enMaintenance } }, 375],
  ["fr", { ...fr, Maintenance: { ...fr.Maintenance, ...frMaintenance } }, 640],
] as const) {
  test(
    "beta administration controls, private rows, and refresh " + locale,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const data = fixture();
      const writes: BetaAdminAction[] = [];
      let allowed = true;
      const t = messages.BetaAdministration;
      await page.route("https://netgrid.test/**", async (route) => {
        const req = route.request();
        const path = new URL(req.url()).pathname;
        if (path === "/") {
          await route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><main class="accountPanel"></main></html>',
          });
        } else if (path !== "/api/account/beta/admin") {
          await route.abort();
        } else if (!allowed) {
          await route.fulfill({
            status: 403,
            json: { error: { code: "forbidden" } },
          });
        } else if (req.method() === "GET") {
          await route.fulfill({ json: data });
        } else {
          expect(req.headers()["x-netgrid-csrf"]).toBe("test-administrator");
          const body = req.postDataJSON() as BetaAdminAction;
          writes.push(body);
          if (body.action === "configure")
            Object.assign(data.settings, body.settings);
          if (body.action === "setReleaseChannel")
            data.releaseChannel!.override = body.channel;
          if (body.action === "updateAccount")
            Object.assign(data.accounts[0]!, {
              note: body.note,
              priority: body.priority,
            });
          if (body.action === "release") data.accounts[0]!.state = "outside";
          if (body.action === "setAnnouncement")
            Object.assign(data.settings, {
              announcement: body.announcement,
              deadlineAt: body.deadlineAt,
              important: body.important,
            });
          await route.fulfill({ json: { ok: true } });
        }
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages }) +
          ";" +
          (await bundle).outputFiles[0]!.text,
      });
      await expect(page.getByText(t.metrics.unavailable)).toBeVisible();
      await expect(page.getByRole("row")).toHaveCount(3);
      await page.getByLabel(t.sort).selectOption("queue");
      await expect(page.getByRole("row").nth(1)).toContainText("Zoé");
      await page.getByLabel(t.filter).selectOption("waiting");
      await expect(page.getByRole("row")).toHaveCount(2);
      await page.getByLabel(t.filter).selectOption("all");
      await expect(
        page.getByRole("row").filter({ hasText: "Zoé" }),
      ).toContainText(t.noEmail);
      const row = page.getByRole("row").filter({ hasText: "Ada" });
      for (const query of ["ADA@example", "guest-a"]) {
        await page.getByLabel(t.search).fill(query);
        await expect(page.getByRole("row")).toHaveCount(2);
        await expect(row).toContainText("ada@example.test");
      }
      await row.getByText(t.manage, { exact: true }).click();
      await expect(row.getByLabel(t.accountNote)).toHaveValue("PRIVATE-NOTE");
      await row.getByLabel(t.accountNote).fill("new private note");
      await row.getByLabel(t.priority, { exact: true }).check();
      await row.getByRole("button", { name: t.saveAccount }).click();
      await expect(page.getByText(t.messages.saved)).toBeVisible();
      expect(writes.at(-1)).toEqual({
        action: "updateAccount",
        accountId: "a",
        note: "new private note",
        priority: true,
      });
      const release = row.getByRole("button", { name: t.actions.release });
      page.once("dialog", (dialog) => void dialog.accept());
      await release.click();
      await expect(release).toBeDisabled();
      await expect(row).toContainText(t.filters.outside);
      expect(writes.at(-1)).toEqual({ action: "release", accountId: "a" });
      await page.getByLabel(t.settings.limit).fill("21");
      const aiSwitch = page.getByLabel(t.settings.aiVsAiOpen, { exact: true });
      await expect(aiSwitch).toBeChecked();
      await aiSwitch.uncheck();
      const signup = page.getByLabel(t.settings.selfRegistrationOpen, {
        exact: true,
      });
      await expect(signup).not.toBeChecked();
      await signup.check();
      const withoutEmail = page.getByLabel(
        t.settings.registrationWithoutEmailOpen,
        { exact: true },
      );
      await expect(withoutEmail).toBeChecked();
      await withoutEmail.uncheck();
      await page.getByRole("button", { name: t.saveSettings }).click();
      await expect(page.getByText(t.messages.saved)).toBeVisible();
      expect(writes.at(-1)).toEqual({
        action: "configure",
        settings: {
          limit: 21,
          aiVsAiOpen: false,
          selfRegistrationOpen: true,
          registrationWithoutEmailOpen: false,
        },
      });
      await expect(aiSwitch).not.toBeChecked();
      await expect(signup).toBeChecked();
      await expect(withoutEmail).not.toBeChecked();
      const aiLimit = page.getByLabel(t.settings.aiMatchLimit);
      await expect(aiLimit).toHaveValue("");
      for (const [text, aiMatchLimit] of [
        ["10", 10],
        ["", null],
      ] as const) {
        await aiLimit.fill(text);
        await page.getByRole("button", { name: t.saveSettings }).click();
        await expect
          .poll(() => writes.at(-1))
          .toEqual({ action: "configure", settings: { aiMatchLimit } });
        await expect(
          page.getByRole("button", { name: t.saveSettings }),
        ).toBeDisabled();
        await expect(aiLimit).toBeEnabled();
        await expect(aiLimit).toHaveValue(text);
      }
      const channel = page.getByLabel(t.releaseChannel.label);
      await expect(channel).toHaveValue("auto");
      await expect(channel).toContainText(t.releaseChannel.development);
      for (const [value, choice] of [
        ["stable", "stable"],
        ["auto", null],
      ] as const) {
        await channel.selectOption(value);
        await expect
          .poll(() => writes.at(-1))
          .toEqual({ action: "setReleaseChannel", channel: choice });
        await expect(channel).toBeEnabled();
        await expect(channel).toHaveValue(value);
      }
      await page.getByLabel(t.announcement.text).fill("Private fixture notice");
      await page.getByLabel(t.announcement.important).check();
      await page.getByRole("button", { name: t.announcement.save }).click();
      await expect(page.getByText(t.messages.saved)).toBeVisible();
      expect(writes.at(-1)).toEqual({
        action: "setAnnouncement",
        announcement: "Private fixture notice",
        deadlineAt: null,
        important: true,
      });
      allowed = false;
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(page.getByRole("alert")).toHaveText(t.messages.denied);
      await expect(page.getByRole("row")).toHaveCount(0);
      await expect(page.getByLabel(t.accountNote)).toHaveCount(0);
    },
  );
}

test("LAN maintenance can change and withdraw a timed announcement without beta controls", async ({
  page,
}) => {
  const t = de.BetaAdministration;
  let settings = {
    announcement: "Wartung morgen",
    deadlineAt: null,
    important: false,
  } as BetaAdminSnapshot["settings"];
  const writes: BetaAdminAction[] = [];
  await page.route("https://netgrid.test/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === "/") {
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><main></main></html>",
      });
    }
    if (path !== "/api/storage/maintenance/beta-announcement")
      return route.abort();
    if (req.method() === "POST") {
      expect(req.headers()["x-netgrid-csrf"]).toBe("test-maintenance");
      const action = req.postDataJSON() as BetaAdminAction;
      writes.push(action);
      if (action.action !== "setAnnouncement")
        throw new Error("unexpected_test_action");
      settings = {
        ...settings,
        announcement: action.announcement,
        deadlineAt: action.deadlineAt,
        important: action.important,
      };
    }
    return route.fulfill({ json: { settings } });
  });
  await page.goto("https://netgrid.test/");
  await page.addScriptTag({
    content:
      "window.fixture=" +
      JSON.stringify({ locale: "de", messages: de, lan: true }) +
      ";" +
      (await bundle).outputFiles[0]!.text,
  });
  await expect(page.getByLabel(t.announcement.text)).toHaveValue(
    "Wartung morgen",
  );
  await expect(page.getByLabel(t.settings.limit)).toHaveCount(0);
  await page.getByLabel(t.announcement.text).fill("Späterer Neustart");
  await page.getByLabel(t.announcement.deadline).fill("2040-01-02T10:30");
  await page.getByLabel(t.announcement.important).check();
  await page.getByRole("button", { name: t.announcement.save }).click();
  await expect(page.getByText(t.messages.saved)).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    action: "setAnnouncement",
    announcement: "Späterer Neustart",
    deadlineAt: expect.any(Number),
    important: true,
  });
  page.once("dialog", (dialog) => void dialog.accept());
  const remove = page.getByRole("button", { name: t.announcement.remove });
  await remove.click();
  await expect(remove).toBeDisabled();
  await expect(page.getByLabel(t.announcement.text)).toHaveValue("");
  expect(writes.at(-1)).toEqual({
    action: "setAnnouncement",
    announcement: null,
    deadlineAt: null,
    important: false,
  });
});
