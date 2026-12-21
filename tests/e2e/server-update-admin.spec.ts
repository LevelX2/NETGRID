import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

test.use({ timezoneId: "Europe/Berlin" });
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl/react";
import {ServerUpdate} from "./features/account/ServerUpdate";
const {locale,messages}=window.fixture;
createRoot(document.querySelector("#root")).render(
  <IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
    <ServerUpdate visible csrfToken="synthetic-csrf" />
  </IntlProvider>
);
`,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env": JSON.stringify({ NODE_ENV: "production" }) },
});

const admin = "/api/account/admin/web-update";
const publishedAt = Date.parse("2026-12-19T13:00:00Z");
const base = {
  phase: "idle",
  revision: 1,
  current: "12505",
  minutes: 15,
  matches: [],
  history: [],
  confirmable: false,
};
function release(id: string, build: number, compatible = true) {
  return {
    id,
    build,
    compatible,
    version: "2.0.0",
    commit: "a".repeat(40),
    publishedAt,
    notes: "Synthetic release note <b>safe text</b>",
    ...(compatible ? {} : { reason: "incompatible" }),
  };
}

for (const [locale, messages] of [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const) {
  const ui = messages.Account.panel.update;
  const t = ui.github;
  test(
    "selects and binds an exact update build in " + locale,
    async ({ page }) => {
      let plan: Record<string, unknown> = base;
      let stableStatus = "ready";
      let signedIn = true;
      const updates: Record<string, unknown>[] = [];
      const releaseGets: string[] = [];
      await page.route("https://netgrid.test/**", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.pathname === "/") {
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><div id="root"></div></body></html>',
          });
        }
        if (url.pathname === admin + "/catalog") {
          const channel =
            request.method() === "GET"
              ? url.searchParams.get("channel")
              : request.postDataJSON().channel;
          if (request.method() === "POST") {
            expect(request.headers()["x-netgrid-csrf"]).toBe("synthetic-csrf");
            expect(request.postDataJSON()).toEqual({ channel: "stable" });
            stableStatus = "failed";
          } else releaseGets.push(channel);
          return route.fulfill({
            json: {
              channel,
              status: channel === "stable" ? stableStatus : "ready",
              checkedAt: publishedAt,
              releases:
                channel === "stable"
                  ? [
                      release("pkg-new", 12508),
                      release("pkg-old", 12506),
                      release("windows", 12509, false),
                    ]
                  : [release("pre-release", 12510)],
            },
          });
        }
        if (url.pathname === admin && request.method() === "GET")
          return signedIn
            ? route.fulfill({ json: plan })
            : route.fulfill({
                status: 403,
                json: { error: { code: "forbidden" } },
              });
        if (url.pathname === admin && request.method() === "POST") {
          expect(request.headers()["x-netgrid-csrf"]).toBe("synthetic-csrf");
          const action = request.postDataJSON();
          updates.push(action);
          plan = {
            ...base,
            revision: Number(plan.revision) + 1,
            download:
              action.action === "prepare"
                ? {
                    phase: "downloading",
                    packageId: action.packageId,
                    receivedBytes: 40,
                    totalBytes: 100,
                  }
                : { phase: "ready", packageId: action.packageId },
          };
          return route.fulfill({ json: plan });
        }
        return route.abort();
      });
      await page.goto("https://netgrid.test/");
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      await page.getByText(ui.title, { exact: true }).click();
      await expect(page.getByLabel(t.channel)).toHaveValue("stable");
      const picker = page.getByRole("combobox", {
        name: t.release,
        exact: true,
      });
      await expect(picker.locator("option")).toHaveCount(4);
      expect(releaseGets[0]).toBe("stable");
      const prepare = page.getByRole("button", {
        name: t.prepare,
        exact: true,
      });
      const schedule = page.getByRole("button", {
        name: t.prepareAndSchedule,
        exact: true,
      });

      await picker.selectOption("windows");
      await expect(prepare).toBeDisabled();
      await expect(schedule).toBeDisabled();
      await expect(
        page.getByText(t.incompatible, { exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: /12508/ }).click();
      await expect(picker).toHaveValue("pkg-new");

      await picker.selectOption("pkg-old");
      await expect(
        page.getByText("Synthetic release note <b>safe text</b>", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.locator("b").filter({ hasText: "safe text" }),
      ).toHaveCount(0);
      await prepare.click();
      await expect(
        page.getByRole("progressbar", { name: t.downloadProgress }),
      ).toHaveAttribute("value", "40");
      expect(updates).toEqual([
        {
          action: "prepare",
          revision: 1,
          packageId: "pkg-old",
          channel: "stable",
        },
      ]);

      await expect(prepare).toBeDisabled();
      // The next polling response confirms preparation, not installation.
      plan = {
        ...base,
        phase: "prepared",
        target: "12506",
        commit: "aaaaaaaaa",
        history: [
          {
            phase: "failed",
            build: "12507",
            at: publishedAt,
            count: 0,
            failure: "update_archive_insufficient_space",
          },
        ],
        revision: 3,
        download: { phase: "ready", packageId: "pkg-old" },
      };
      await expect(page.getByText(t.ready, { exact: true })).toBeVisible();
      await expect(page.getByText(ui.prepared, { exact: true })).toBeVisible();
      await page.getByText(ui.history, { exact: true }).click();
      await expect(page.getByText(t.space, { exact: false })).toBeVisible();
      await page
        .getByRole("button", { name: ui.schedule, exact: true })
        .click();
      await expect.poll(() => updates.length).toBe(2);
      expect(updates[1]).toEqual({
        action: "schedule",
        revision: 3,
        commit: "aaaaaaaaa",
        cancelConflicts: false,
      });

      await page.getByLabel(t.channel).selectOption("beta");
      await expect(picker.locator("option")).toHaveCount(2);
      await expect(picker).toHaveValue("");
      await page.getByLabel(t.channel).selectOption("stable");
      await expect(picker.locator("option")).toHaveCount(4);
      await picker.selectOption("pkg-old");
      await page
        .getByRole("combobox", { name: t.when, exact: true })
        .selectOption("date");
      await page.locator("input[type=datetime-local]").fill("2035-07-14T22:00");
      await expect(
        page.getByText("Europe/Berlin", { exact: false }),
      ).toBeVisible();

      page.once("dialog", async (dialog) => {
        expect(dialog.message()).toContain("12506");
        expect(dialog.message()).toContain("+02:00");
        await dialog.dismiss();
      });
      await schedule.click();
      expect(updates).toHaveLength(2);
      page.once("dialog", (dialog) => dialog.accept());
      await schedule.click();
      await expect.poll(() => updates.length).toBe(3);
      expect(updates[2]).toEqual({
        action: "prepareAndSchedule",
        revision: 4,
        packageId: "pkg-old",
        channel: "stable",
        at: "2035-07-14T22:00:00+02:00",
      });

      await page.getByRole("button", { name: t.refresh }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: t.checkFailed }),
      ).toBeVisible();
      await expect(prepare).toBeDisabled();
      await expect(schedule).toBeDisabled();

      // A revoked admin session must not retain the last successful plan/catalog.
      signedIn = false;
      await expect(
        page.getByRole("alert").filter({ hasText: t.forbidden }),
      ).toBeVisible();
      await expect(picker).toHaveCount(0);
      await expect(prepare).toHaveCount(0);
    },
  );
}
