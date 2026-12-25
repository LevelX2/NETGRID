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
          namespace: "maintenance-server-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "maintenance-server-fixture" },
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

for (const internet of [false, true]) {
  test(`publishes and withdraws from the separate ${internet ? "VPS" : "LAN"} announcement route`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    const data = snapshot();
    const writes: BetaAdminAction[] = [];
    let reject = true;
    const path = internet
      ? "/api/account/beta/admin"
      : "/api/storage/maintenance/beta-announcement";
    await page.route("https://netgrid.test/**", async (route) => {
      const current = new URL(route.request().url()).pathname;
      if (current === "/maintenance/announcements")
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><div id="root"></div></body></html>',
        });
      if (current !== path) return route.abort();
      if (route.request().method() === "GET")
        return route.fulfill({ json: data });
      expect(route.request().headers()["x-netgrid-csrf"]).toBe(
        "fixture-maintenance",
      );
      const action = route.request().postDataJSON() as BetaAdminAction;
      writes.push(action);
      if (reject)
        return route.fulfill({
          status: 409,
          json: { error: { code: "synthetic_reject" } },
        });
      if (action.action !== "setAnnouncement")
        throw new Error("unexpected_announcement_action");
      const { announcement, deadlineAt, important } = action;
      Object.assign(data.settings, { announcement, deadlineAt, important });
      return route.fulfill({ json: internet ? { ok: true } : data });
    });
    const t = de.BetaAdministration;
    await page.goto("https://netgrid.test/maintenance/announcements");
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages: de, area: "announcements", internet }) +
        ";" +
        (await bundle).outputFiles[0]!.text,
    });
    const text = page.getByLabel(t.announcement.text);
    await expect(text).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.getByLabel(t.settings.limit)).toHaveCount(0);
    await text.fill("Isolierte Testmeldung");
    await page.getByRole("button", { name: t.announcement.save }).click();
    await expect(page.getByRole("alert")).toContainText(t.messages.rejected);
    await expect(text).toHaveValue("Isolierte Testmeldung");
    reject = false;
    await page.getByRole("button", { name: t.announcement.save }).click();
    await expect(page.getByRole("status")).toContainText(t.messages.saved);
    expect(writes.at(-1)).toMatchObject({
      action: "setAnnouncement",
      announcement: "Isolierte Testmeldung",
    });
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: t.announcement.remove }).click();
    await expect(text).toHaveValue("");
    expect(writes.at(-1)).toMatchObject({
      action: "setAnnouncement",
      announcement: null,
      deadlineAt: null,
      important: false,
    });
  });
}

test("VPS capacity and controls load separately, and dirty settings survive canceled navigation", async ({
  page,
}) => {
  const data = snapshot();
  const writes: BetaAdminAction[] = [];
  let reading = 0;
  let reject = true;
  const js = (await bundle).outputFiles[0]!.text;
  await page.route("https://netgrid.test/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/maintenance/controls" || path === "/maintenance/capacity") {
      const area = path.endsWith("controls") ? "controls" : "capacity";
      const script = (
        `window.fixture=${JSON.stringify({ messages: de, area, internet: true })};` +
        js
      ).replace(/<\/script/gi, "<\\/script");
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><nav><a href="/maintenance/capacity">Kapazität</a><a href="/maintenance/controls">Steuerung</a></nav><div id="root"></div><script>${script}</script></body></html>`,
      });
    }
    if (path !== "/api/account/beta/admin") return route.abort();
    if (route.request().method() === "GET") {
      reading++;
      return route.fulfill({ json: data });
    }
    expect(route.request().headers()["x-netgrid-csrf"]).toBe(
      "fixture-maintenance",
    );
    const action = route.request().postDataJSON() as BetaAdminAction;
    writes.push(action);
    if (reject)
      return route.fulfill({
        status: 409,
        json: { error: { code: "synthetic_reject" } },
      });
    if (action.action !== "configure")
      throw new Error("unexpected_control_action");
    Object.assign(data.settings, action.settings);
    return route.fulfill({ json: { ok: true } });
  });
  const t = de.BetaAdministration;
  await page.goto("https://netgrid.test/maintenance/capacity");
  await expect(page.getByText(t.totals.occupiedSeats)).toBeVisible();
  await expect(page.getByText(t.totals.waiting)).toBeVisible();
  await expect(page.getByText(t.totals.reservedSeats)).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByLabel(t.settings.limit)).toHaveCount(0);
  await page.getByRole("link", { name: "Steuerung" }).click();
  const limit = page.getByLabel(t.settings.limit);
  await expect(limit).toHaveValue("20");
  const oldReading = reading;
  await limit.fill("18");
  const prevented = page.waitForEvent("dialog");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .getByRole("link", { name: "Kapazität" })
    .click({ noWaitAfter: true });
  expect((await prevented).type()).toBe("beforeunload");
  await expect(page).toHaveURL(/\/maintenance\/controls$/);
  await expect(limit).toHaveValue("18");
  await page.getByRole("button", { name: t.saveSettings }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: t.messages.rejected }),
  ).toBeVisible();
  await expect(limit).toHaveValue("18");
  reject = false;
  await page.getByRole("button", { name: t.saveSettings }).click();
  await expect(
    page.getByRole("status").filter({ hasText: t.messages.saved }),
  ).toBeVisible();
  expect(writes).toEqual([
    { action: "configure", settings: { limit: 18 } },
    { action: "configure", settings: { limit: 18 } },
  ]);
  expect(reading).toBeGreaterThan(oldReading);
  await page.getByRole("link", { name: "Kapazität" }).click();
  await expect(page).toHaveURL(/\/maintenance\/capacity$/);
  await page.goBack();
  await expect(limit).toHaveValue("18");
});

const capacityCss = [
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

for (const [locale, width] of [
  ["de", 1440],
  ["fr", 390],
] as const) {
  test(`BE-03 server capacity ${locale} ${width}px`, async ({ page }) => {
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    const messages = locale === "fr" ? fr : de;
    const t = messages.BetaAdministration;
    const data = snapshot();
    if (locale === "fr") {
      Object.assign(data.totals, {
        occupiedSeats: 20,
        connectedSeats: 17,
        reservedSeats: 3,
        offeredSeats: 2,
        waiting: 6,
      });
      data.metrics = {
        measuredAt: "2026-12-21T18:44:00Z",
        cpuPercent: null,
        ramUsedMiB: null,
        ramTotalMiB: 8192,
        stale: true,
      };
    } else {
      data.metrics = {
        measuredAt: "2026-12-21T18:44:00Z",
        cpuPercent: 53.5,
        ramUsedMiB: 2450,
        ramTotalMiB: 8192,
        stale: false,
      };
    }
    await page.route("**/*", (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/capacity")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname === "/api/account/beta/admin" && req.method() === "GET")
        return route.fulfill({ json: data });
      return route.abort();
    });
    await page.goto("https://netgrid.test/maintenance/capacity");
    await page.addStyleTag({ content: capacityCss });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages, area: "capacity", internet: true, locale }) +
        ";" +
        (await bundle).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.utilization, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(t.totals.waiting, { exact: true }),
    ).toBeVisible();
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
    const renderedValue = (label: string) =>
      page
        .getByText(label, { exact: true })
        .locator("..")
        .getByRole("definition");
    const number = new Intl.NumberFormat(locale);
    const usage = (used: number) =>
      t.capacityView.usedOfLimit
        .replace("{used}", number.format(used))
        .replace("{limit}", number.format(20));
    const memory = (value: number) =>
      t.capacityView.mebibytes.replace("{value}", number.format(value));
    await expect(renderedValue(t.totals.occupiedSeats)).toHaveText(
      usage(locale === "fr" ? 20 : 2),
    );
    await expect(renderedValue(t.totals.connectedSeats)).toHaveText(
      locale === "fr" ? "17" : "1",
    );
    await expect(renderedValue(t.totals.reservedSeats)).toHaveText(
      locale === "fr" ? "3" : "1",
    );
    await expect(renderedValue(t.totals.offeredSeats)).toHaveText(
      locale === "fr" ? "2" : "0",
    );
    await expect(renderedValue(t.totals.waiting)).toHaveText(
      locale === "fr" ? "6" : "3",
    );
    await expect(renderedValue(t.totals.aiMatches)).toHaveText("1");
    await expect(renderedValue(t.capacityView.ramTotal)).toHaveText(
      memory(8192),
    );
    await expect(page.locator("time")).toHaveAttribute(
      "datetime",
      "2026-12-21T18:44:00.000Z",
    );
    if (locale === "fr") {
      await expect(page.getByRole("status")).toContainText(t.metrics.stale);
      await expect(renderedValue(t.capacityView.cpu)).toHaveText(t.missing);
      await expect(renderedValue(t.capacityView.ramUsed)).toHaveText(t.missing);
      data.metrics = null;
      await page.clock.fastForward(5_100);
      await expect(page.getByText(t.metrics.unavailable)).toBeVisible();
      await expect(renderedValue(t.capacityView.cpu)).toHaveCount(0);
    } else {
      await expect(renderedValue(t.capacityView.cpu)).toHaveText(
        new Intl.NumberFormat(locale, {
          style: "percent",
          maximumFractionDigits: 1,
        }).format(0.535),
      );
      await expect(renderedValue(t.capacityView.ramUsed)).toHaveText(
        memory(2450),
      );
      await expect(page.getByText(t.metrics.stale)).toHaveCount(0);
    }
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}

const controlsCss = [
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

for (const [locale, width] of [
  ["de", 1440],
  ["fr", 390],
] as const) {
  test(`BE-04 controls ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const messages = locale === "fr" ? fr : de;
    const t = messages.BetaAdministration;
    const data = snapshot();
    data.accountEmailMode = locale === "fr" ? "off" : "optional";
    let pending = false;
    let reject = false;
    const writes: BetaAdminAction[] = [];
    let release!: () => void;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/controls")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname !== "/api/account/beta/admin") return route.abort();
      if (req.method() === "GET") return route.fulfill({ json: data });
      const write = req.postDataJSON() as BetaAdminAction;
      writes.push(write);
      expect(req.headers()["x-netgrid-csrf"]).toBe("fixture-maintenance");
      if (pending) await released;
      if (reject)
        return route.fulfill({
          status: 409,
          json: { error: { code: "synthetic_reject" } },
        });
      if (write.action !== "configure") return route.abort();
      Object.assign(data.settings, write.settings);
      return route.fulfill({ json: { ok: true } });
    });
    await page.goto("https://netgrid.test/maintenance/controls");
    await page.addStyleTag({ content: controlsCss });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages, area: "controls", internet: true, locale }) +
        ";" +
        (await bundle).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.serverControls, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", {
        name: t.settings.registrationOpen,
        exact: true,
      }),
    ).toBeChecked();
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
    await expect(
      page.getByLabel(t.legalPages.imprint, { exact: true }),
    ).toHaveCount(0);
    const confirmed = page.getByRole("region", {
      name: t.controlView.confirmed,
    });
    const config = page.getByRole("form", { name: t.controlView.draftTitle });
    const currentRegistration = confirmed
      .getByText(t.settings.registrationOpen, { exact: true })
      .locator("..")
      .getByRole("definition");
    const registration = config.getByRole("checkbox", {
      name: t.settings.registrationOpen,
      exact: true,
    });
    const mode = config.getByRole("combobox", {
      name: t.maintenance,
      exact: true,
    });
    const warning = config.getByRole("spinbutton", {
      name: t.settings.menuWarningMs,
      exact: true,
    });
    const save = config.getByRole("button", {
      name: t.saveSettings,
      exact: true,
    });
    const withoutEmail = config.getByRole("checkbox", {
      name: t.settings.registrationWithoutEmailOpen,
      exact: true,
    });
    await expect(withoutEmail).toBeChecked();
    await expect(withoutEmail).toBeEnabled({
      enabled: data.accountEmailMode === "optional",
    });
    await expect(withoutEmail).toHaveAccessibleDescription(
      data.accountEmailMode === "optional"
        ? t.controlView.effects.registrationWithoutEmailOpen
        : t.controlView.emailFixed.off,
    );
    await expect(currentRegistration).toHaveText(t.controlView.on);
    await expect(save).toBeDisabled();
    await mode.selectOption("drain");
    await expect(mode).toHaveAccessibleDescription(
      t.controlView.modeEffects.drain,
    );
    await mode.selectOption("closed");
    await expect(mode).toHaveAccessibleDescription(
      t.controlView.modeEffects.closed,
    );
    await mode.selectOption("off");
    await registration.uncheck();
    await expect(currentRegistration).toHaveText(t.controlView.on);
    await expect(
      config.getByText(t.controlView.unsaved, { exact: true }),
    ).toBeVisible();
    await expect(warning).toHaveAccessibleDescription(t.controlView.seconds);
    await warning.fill("950");
    await save.click();
    await expect(warning).toHaveAttribute("aria-invalid", "true");
    await expect(warning).toHaveAccessibleDescription(
      t.controlView.seconds + " " + t.controlView.warningBeforeIdle,
    );
    await expect(config.getByRole("alert")).toContainText(t.invalidSettings);
    expect(writes).toHaveLength(0);
    await warning.fill("780");
    pending = true;
    await save.click();
    await expect(
      config.getByRole("button", { name: t.controlView.saving, exact: true }),
    ).toBeDisabled();
    await expect(registration).toBeDisabled();
    await expect(currentRegistration).toHaveText(t.controlView.on);
    release();
    await expect(
      config.getByText(t.messages.saved, { exact: true }),
    ).toBeVisible();
    await expect(currentRegistration).toHaveText(t.controlView.off);
    await expect(save).toBeDisabled();
    expect(writes[0]).toMatchObject({
      action: "configure",
      settings: { registrationOpen: false },
    });
    pending = false;
    reject = true;
    await registration.check();
    await save.click();
    await expect(config.getByRole("alert")).toContainText(t.messages.rejected);
    await expect(registration).toBeChecked();
    await expect(currentRegistration).toHaveText(t.controlView.off);
    await expect(save).toBeEnabled();
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      const positions = await config
        .getByRole("checkbox")
        .evaluateAll((boxes) =>
          boxes.map((box) => {
            const label = box.closest("label")!;
            const help = document.getElementById(
              box.getAttribute("aria-describedby")!,
            )!;
            const text = document.createRange();
            text.setStartAfter(box);
            text.setEnd(label, label.childNodes.length);
            const line = Array.from(text.getClientRects()).find(
              (rect) => rect.width > 0,
            )!;
            const check = box.getBoundingClientRect();
            text.selectNodeContents(help);
            return {
              offset: Math.abs(
                check.top + check.height / 2 - (line.top + line.height / 2),
              ),
              indent: Math.abs(text.getClientRects()[0]!.left - line.left),
              gap: line.left - check.right,
            };
          }),
        );
      expect(positions.length).toBeGreaterThan(0);
      for (const { offset, indent, gap } of positions) {
        expect(offset).toBeLessThanOrEqual(2);
        expect(indent).toBeLessThanOrEqual(1);
        expect(gap).toBeGreaterThan(0);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}

for (const [locale, width] of [
  ["de", 1440],
  ["fr", 390],
] as const) {
  test(`legal texts have their own page ${locale} ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const messages = locale === "fr" ? fr : de;
    const t = messages.BetaAdministration;
    const data = snapshot();
    data.legalPages.imprint = "Rin Beispiel";
    const writes: BetaAdminAction[] = [];
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/legal")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname !== "/api/account/beta/admin") return route.abort();
      if (req.method() === "GET") return route.fulfill({ json: data });
      const write = req.postDataJSON() as BetaAdminAction;
      writes.push(write);
      expect(req.headers()["x-netgrid-csrf"]).toBe("fixture-maintenance");
      if (write.action !== "setLegalPages") return route.abort();
      const { action: _, ...texts } = write;
      data.legalPages = texts;
      return route.fulfill({ json: { ok: true } });
    });
    await page.goto("https://netgrid.test/maintenance/legal");
    await page.addStyleTag({ content: controlsCss });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ messages, area: "legal", internet: true, locale }) +
        ";" +
        (await bundle).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.legalPages.title, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("form", { name: t.controlView.draftTitle }),
    ).toHaveCount(0);
    const imprint = page.getByLabel(t.legalPages.imprint, { exact: true });
    const publish = page.getByRole("button", { name: t.legalPages.save });
    await expect(imprint).toHaveValue("Rin Beispiel");
    await expect(publish).toBeDisabled();
    const guarded = () =>
      page.evaluate(
        () =>
          !window.dispatchEvent(
            new Event("beforeunload", { cancelable: true }),
          ),
      );
    expect(await guarded()).toBe(false);
    await imprint.fill("Rin Beispiel\nMusterweg 1");
    await page
      .getByLabel(t.legalPages.privacyFr, { exact: true })
      .fill("Texte français");
    await page
      .getByLabel(t.legalPages.termsDe, { exact: true })
      .fill("Fair spielen");
    await expect(page.getByText(t.legalPages.draft)).toBeVisible();
    expect(await guarded()).toBe(true);
    await publish.click();
    await expect(page.getByText(t.messages.saved)).toBeVisible();
    await expect(publish).toBeDisabled();
    expect(await guarded()).toBe(false);
    await expect(imprint).toHaveValue("Rin Beispiel\nMusterweg 1");
    expect(writes).toEqual([
      {
        action: "setLegalPages",
        imprint: "Rin Beispiel\nMusterweg 1",
        privacyDe: "",
        privacyEn: "",
        privacyFr: "Texte français",
        termsDe: "Fair spielen",
        termsEn: "",
        termsFr: "",
      },
    ]);
    for (const w of [390, 768, 1280, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}
