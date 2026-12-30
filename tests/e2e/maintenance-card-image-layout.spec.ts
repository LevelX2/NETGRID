import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import maintenanceDe from "../../apps/web/messages/maintenance/de.json" with { type: "json" };
import maintenanceFr from "../../apps/web/messages/maintenance/fr.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

test.use({ timezoneId: "Europe/Berlin" });
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl/react";
import CardImages from "./app/maintenance/card-images/page";
import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
const {locale,messages}=window.fixture;
const auth = {
  status:"authenticated", accountAdmin:false, internet:false, csrfToken:"synthetic-csrf",
  request(path, init) {
    return fetch(path, { ...init, credentials:"include" });
  },
};
createRoot(document.querySelector("#root")).render(
  <IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
    <MaintenanceSessionContext.Provider value={auth}>
      <CardImages />
    </MaintenanceSessionContext.Provider>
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
  plugins: [
    {
      name: "unmounted-language-navigation",
      setup(builder) {
        // The unmounted locale control imports Next routing. The fixture
        // itself uses actual document navigation between fixed test routes.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "maintenance-images-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "maintenance-images-fixture" },
          () => ({
            contents: "export const useRouter = () => ({refresh() {}});",
          }),
        );
      },
    },
  ],
});

const styles = [
  "styles/tokens.css",
  "styles/base.css",
  "styles/shell.css",
  "styles/theme.css",
  "maintenance/maintenance.css",
]
  .map((file) =>
    readFileSync(
      new URL("../../apps/web/app/" + file, import.meta.url),
      "utf8",
    ),
  )
  .join("\n");

const basePath = "/api/storage/maintenance/card-images";
const longMapping =
  "synthetic/" + "mapping-with-a-very-long-identifier-".repeat(4) + "test.csv";
const longPack =
  "synthetic/" + "package-with-a-very-long-identifier-".repeat(4) + "test.zip";
const printId = "synthetic-identifier-" + "xyz87654321".repeat(12);

for (const [locale, width, messages, maintenance] of [
  ["de", 1440, de, maintenanceDe],
  ["fr", 390, fr, maintenanceFr],
] as const) {
  test(`BE-08 image layout ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const t = maintenance.cardImages;
    let empty = false;
    let finish = false;
    let failed = false;
    const actions: string[] = [];
    const job = {
      schemaVersion: "netgrid-card-image-maintenance-job-v1",
      jobId: "synthetic-job-one",
      kind: "mapping_preview",
      status: "running",
      createdAt: "2026-12-21T20:00:00Z",
      progress: {
        phase: "validating",
        completed: 1,
        total: 2,
        printingId: printId,
        relativePath: longMapping,
      },
    };
    const report = {
      schemaVersion: "card-image-import-report-v1",
      createdAt: job.createdAt,
      collectionId: "synthetic",
      dryRun: true,
      onExisting: "fail",
      tableRows: 1,
      selectedRows: 1,
      summary: { bound: 1, replaced: 0, skipped: 0, unchanged: 0 },
      results: [
        {
          printingId: printId,
          sourceFileName: longMapping,
          sourceMediaType: "image/png",
          sourceWidth: 666,
          sourceHeight: 963,
          mediaType: "image/webp",
          width: 666,
          height: 963,
          bytes: 42,
          status: "bound",
        },
      ],
    };
    await page.route("**/*", (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/maintenance/card-images")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      if (url.pathname === basePath + "/inventory")
        return route.fulfill({
          json: {
            sets: empty
              ? []
              : [
                  {
                    profileId: "classic",
                    displayName: "Classic",
                    total: 54,
                    bound: 12,
                    missing: 42,
                  },
                ],
          },
        });
      if (url.pathname === basePath + "/inbox")
        return route.fulfill({
          json: {
            entries: empty
              ? []
              : [
                  {
                    relativePath: longPack,
                    kind: "file",
                    usage: "pack-archive",
                  },
                  { relativePath: longMapping, kind: "file", usage: "mapping" },
                ],
          },
        });
      if (
        url.pathname === basePath + "/imports/preview" &&
        req.method() === "POST"
      ) {
        actions.push(url.pathname);
        return route.fulfill({ json: { job } });
      }
      if (url.pathname === basePath + "/jobs/" + job.jobId) {
        return route.fulfill({
          json: {
            job: failed
              ? {
                  ...job,
                  status: "failed",
                  error: { code: "mock", message: "Synthetic" },
                }
              : finish
                ? { ...job, status: "succeeded", report }
                : job,
          },
        });
      }
      if (req.method() === "POST") actions.push(url.pathname);
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto("https://netgrid.test/maintenance/card-images");
    await page.addStyleTag({ content: styles });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({
          messages: {
            ...messages,
            Maintenance: { ...messages.Maintenance, ...maintenance },
          },
          locale,
        }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.m009, exact: true }),
    ).toBeVisible();
    const packages = page.getByRole("tab", { name: t.tabs.packages });
    const mapping = page.getByRole("tab", { name: t.tabs.mapping });
    const build = page.getByRole("tab", { name: t.tabs.build });
    await expect(
      page.getByRole("tabpanel").getByRole("combobox", { name: t.m039, exact: true }),
    ).toHaveValue(longPack);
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
    await expect(packages).toHaveAttribute("aria-selected", "true");
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByText(t.workflow.previewExplanation)).toBeVisible();
    await expect(panel.getByText(t.workflow.applyExplanation)).toBeVisible();
    await panel.getByText(t.workflow.pathDetails, { exact: true }).click();
    await expect(panel.getByText(longPack, { exact: true })).toBeVisible();
    await packages.focus();
    await page.keyboard.press("ArrowRight");
    await expect(mapping).toBeFocused();
    expect(
      await mapping.evaluate((tab) => getComputedStyle(tab).outlineStyle),
    ).not.toBe("none");
    await panel.getByText(t.workflow.pathDetails, { exact: true }).click();
    await expect(
      panel.getByRole("code").filter({ hasText: longMapping }),
    ).toBeVisible();
    await expect(panel.locator('input[type="file"]')).not.toHaveAttribute(
      "hidden",
      "",
    );
    await mapping.focus();
    await page.keyboard.press("End");
    await expect(build).toBeFocused();
    await expect(panel.getByText(t.workflow.buildOutput)).toBeVisible();
    await expect(panel.getByRole("combobox", { name: t.m051, exact: true })).toHaveValue("classic");
    await panel.getByRole("combobox", { name: t.m056, exact: true }).selectOption("zip");
    await mapping.click();
    await panel.getByRole("button", { name: t.m031, exact: true }).click();
    await expect(
      page
        .locator('section[aria-live="polite"] p')
        .filter({ hasText: t.statusRunning })
        .first(),
    ).toBeVisible();
    await packages.click();
    await expect(
      panel.getByRole("button", { name: t.m048, exact: true }),
    ).toBeDisabled();
    await expect(
      panel.getByRole("button", { name: t.m046, exact: true }),
    ).toBeDisabled();
    finish = true;
    const results = page.getByRole("region", { name: t.workflow.reportRows });
    await expect(results.getByText(printId, { exact: true })).toBeVisible();
    await expect(
      results.getByText(t.workflow.result.bound, { exact: true }),
    ).toBeVisible();
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await build.click();
    await expect(panel.getByRole("combobox", { name: t.m056, exact: true })).toHaveValue("zip");
    await mapping.click();
    finish = false;
    failed = true;
    await panel.getByRole("button", { name: t.m031, exact: true }).click();
    await expect(page.getByRole("alert")).toContainText(t.m003);
    expect(actions).toEqual([
      basePath + "/imports/preview",
      basePath + "/imports/preview",
    ]);
    empty = true;
    await page.getByRole("button", { name: t.m013, exact: true }).click();
    await expect(panel.getByText(t.m025, { exact: true })).toBeVisible();
    await expect(
      panel.getByRole("button", { name: t.m031, exact: true }),
    ).toBeDisabled();
    await build.click();
    await expect(panel.getByText(t.workflow.emptyInventory)).toBeVisible();
    await expect(
      panel.getByRole("button", { name: t.m061, exact: true }),
    ).toBeDisabled();
  });
}
