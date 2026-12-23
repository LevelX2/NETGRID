import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import maintenanceFr from "../../apps/web/messages/maintenance/fr.json" with { type: "json" };
import maintenance from "../../apps/web/messages/maintenance/en.json" with { type: "json" };

const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
      import Status from "./app/maintenance/status/page";
      const {messages, locale} = window.fixture;
      const request = (path, init = {}) => {
        const headers = new Headers(init.headers);
        if (init.method === "POST") headers.set("x-netgrid-csrf","synthetic-csrf");
        return fetch(path,{...init,headers,credentials:"include"});
      };
      createRoot(document.querySelector("#root")).render(
        <IntlProvider locale={locale || "en"} messages={messages} timeZone="Europe/Berlin">
          <MaintenanceSessionContext.Provider value={{
            internet: false, accountAdmin: true, status:"authenticated", csrfToken:"synthetic-csrf",
            request,
            reauthenticate: (password) => request("/api/storage/maintenance/auth/reauthenticate", {
              method:"POST", body:JSON.stringify({password}),
            }),
          }}>
            <Status/>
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
        // LocaleSelect is present in imported auth UI, but is not mounted here.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "status-fixture",
        }));
        builder.onLoad({ filter: /.*/, namespace: "status-fixture" }, () => ({
          contents: "export const useRouter = () => ({refresh() {}});",
        }));
      },
    },
  ],
});

const prefix = "/api/storage/maintenance";
const css = [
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

const summary = {
  backendOpsVersion: "Synthetic Backend 0.5",
  generatedAt: "2026-12-21T19:50:00Z",
  database: {
    fileName: "synthetic.sqlite",
    fileSizeBytes: 532480,
    pageSize: 4096,
    pageCount: 130,
    freelistCount: 0,
  },
  schemaVersion: 3,
  storageFormat: "netgrid_multiplayer_sqlite",
  matchCount: 40,
  terminalCount: 20,
  nonTerminalCount: 20,
  matchCountsByStatus: { active: 20, finished: 20 },
  matchCountsByMode: { human_vs_human: 40 },
  tableSizes: [],
  largestMatches: [],
};

const matches = Array.from({ length: 40 }, (_, i) => ({
  matchId:
    "synthetic-partie-" + i + "-" + "0123456789abcdef".repeat(i === 0 ? 5 : 1),
  status: i % 2 ? "active" : "finished",
  terminal: i % 2 === 0,
  mode: "human_vs_human",
  retentionProtected: i % 8 === 0,
  matchVersion: 110 + i,
  stateVersion: 20 + i,
  createdAt: "2026-12-21T17:15:00Z",
  updatedAt: "2026-12-21T19:48:00Z",
  ageSeconds: 120 + i * 20,
  participants: [],
  eventCount: 22 + i,
  snapshotCount: 3,
  sizes: {
    matchRecordBytes: 2000,
    gameStateBytes: 1000,
    eventPayloadBytes: 500,
    engineEventBytes: 500,
    stateSnapshotBytes: 2000,
    deckSnapshotBytes: 100,
    aiDecisionTraceBytes: 0,
    pendingUndoBytes: 0,
    startLobbyBytes: 500,
    approximateTotalBytes: 6600,
  },
}));

for (const [locale, width] of [
  ["en", 1440],
  ["fr", 390],
] as const) {
  test(`BE-02 status layout ${locale} ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const maintenanceMessages = locale === "fr" ? maintenanceFr : maintenance;
    const messages = locale === "fr" ? fr : en;
    const t = maintenanceMessages.storage;
    const posts: Array<{
      path: string;
      csrf: string | undefined;
      body: Record<string, unknown>;
    }> = [];
    const phase = process.env.NETGRID_BE_STAGE ?? "after";
    let summaryUnavailable = phase !== "before" && locale === "fr";
    await page.route("**/*", async (route) => {
      const http = route.request();
      const url = new URL(http.url());
      if (url.origin !== "https://netgrid.test") return route.abort();
      if (url.pathname === "/") {
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="black"><meta name="viewport" content="width=device-width, initial-scale=1"><body><div class="maintenanceShell"><div id="root" class="maintenanceContent"></div></div></body></html>',
        });
      }
      if (http.method() === "POST") {
        posts.push({
          path: url.pathname,
          csrf: http.headers()["x-netgrid-csrf"],
          body: http.postDataJSON(),
        });
      }
      switch (url.pathname) {
        case prefix + "/summary":
          return route.fulfill(
            summaryUnavailable
              ? {
                  status: 503,
                  json: { error: { message: "Synthetic summary unavailable" } },
                }
              : { json: summary },
          );
        case prefix + "/matches": {
          return route.fulfill({
            json: {
              matches: matches.filter(
                (m) =>
                  !url.searchParams.get("status") ||
                  m.status === url.searchParams.get("status"),
              ),
            },
          });
        }
        case prefix + "/cleanup/policy":
          return route.fulfill({
            json: {
              enabled: false,
              intervalMinutes: 60,
              statuses: ["finished"],
              olderThanDays: 3,
              limit: 500,
            },
          });
        case prefix + "/ai-decision-traces/matches":
          return route.fulfill({ json: { matches: [] } });
        case prefix + "/matches/" + matches[0]!.matchId:
          return route.fulfill({
            json: {
              ...matches[0],
              cleanupAssessment: {
                eligible: false,
                reason: "Synthetic retained entry",
              },
            },
          });
        case prefix + "/cleanup/preview":
          return route.fulfill({
            json: {
              previewId: "synthetic-preview",
              matchCount: 1,
              statusCounts: { finished: 1 },
              approximateBytes: 6600,
              matches: [matches[2]],
              warnings: [],
            },
          });
        case prefix + "/auth/reauthenticate":
          return route.fulfill({ json: { csrfToken: "synthetic-csrf" } });
        case prefix + "/cleanup/apply":
          return route.fulfill({
            json: {
              deletedCount: 1,
              integrityCheck: "ok",
              database: { beforeBytes: 9900, afterDeleteBytes: 3300 },
              vacuum: { requested: false, performed: false },
            },
          });
        default:
          return route.fulfill({ status: 404, json: {} });
      }
    });
    await page.goto("https://netgrid.test/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({
          locale,
          messages: {
            ...messages,
            Maintenance: { ...messages.Maintenance, ...maintenanceMessages },
          },
        }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    await expect(
      page.getByRole("heading", { name: t.statusTab, exact: true }),
    ).toBeVisible();
    if (summaryUnavailable) {
      await expect(
        page.getByText(t.summaryUnavailable, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("table").first().getByRole("row"),
      ).toHaveCount(41);
      await expect(page.getByText(t.m038, { exact: true })).toHaveCount(0);
      summaryUnavailable = false;
      await page.getByRole("button", { name: t.m036, exact: true }).click();
    }
    await expect(page.getByText(t.m038, { exact: true })).toBeVisible();
    const dir = process.env.NETGRID_BE_CAPTURE;
    if (phase === "before") {
      await page.getByText(t.m049, { exact: true }).click();
      await expect(
        page.getByText(matches[39]!.matchId, { exact: true }),
      ).toBeVisible();
    }
    if (dir) {
      await mkdir(dir, { recursive: true });
      await page.screenshot({
        path: `${dir}/${phase}-${width}.png`,
        animations: "disabled",
      });
    }
    if (phase === "before") return;
    const table = page.getByRole("table").first();
    await expect(table.getByRole("row")).toHaveCount(41);
    await expect(
      table.getByRole("columnheader", { name: t.m047, exact: true }),
    ).toHaveCount(1);
    await expect(table.getByRole("row").nth(1)).toContainText("6.4 KiB");
    for (const w of [390, 768, 1280, 1440, 1920, 720]) {
      await page.setViewportSize({ width: w, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    const search = page.getByRole("searchbox", { name: t.matchSearch });
    const listTitle = page.getByRole("heading", { name: t.m049, exact: true });
    await listTitle.click();
    await expect(table).not.toBeVisible();
    await expect(search).not.toBeVisible();
    // Reloading keeps the list closed and still updates it.
    await page.getByRole("button", { name: t.m036, exact: true }).click();
    await expect(page.getByText(t.m038, { exact: true })).toBeVisible();
    await expect(search).not.toBeVisible();
    if (dir) await page.screenshot({ path: `${dir}/closed-${locale}.png` });
    await listTitle.click();
    await expect(table.getByRole("row")).toHaveCount(41);
    await search.fill("not-a-match");
    await expect(page.getByText(t.noMatchSearchResults)).toBeVisible();
    await search.fill(matches[0]!.matchId);
    await expect(table.getByRole("row")).toHaveCount(2);
    const open = table.getByRole("button", {
      name: t.openNamedMatch.replace("{id}", matches[0]!.matchId),
    });
    await search.focus();
    for (
      let i = 0;
      i < 12 && !(await open.evaluate((el) => el === document.activeElement));
      i += 1
    ) {
      await page.keyboard.press("Tab");
    }
    await expect(open).toBeFocused();
    expect(
      await open.evaluate((el) => getComputedStyle(el).outlineStyle),
    ).not.toBe("none");
    await page.keyboard.press("Enter");
    const detail = page.getByRole("region", { name: t.m071 });
    await expect(
      detail.getByText(matches[0]!.matchId, { exact: true }),
    ).toBeVisible();
    await expect(
      detail.getByRole("button", { name: t.m077, exact: true }),
    ).toBeVisible();
    await search.clear();
    await page
      .getByRole("combobox", { name: t.m054, exact: true })
      .selectOption("active");
    await page.getByRole("button", { name: t.m053, exact: true }).click();
    await expect(table.getByRole("row")).toHaveCount(21);
    await expect(detail).not.toBeVisible();
    summaryUnavailable = true;
    await page.getByRole("button", { name: t.m036, exact: true }).click();
    await expect(page.getByText(t.summaryStale)).toBeVisible();
    if (locale === "en") {
      await page.getByText(t.m090, { exact: true }).click();
      const cleanup = page.getByRole("button", { name: t.m133, exact: true });
      await expect(cleanup).toBeDisabled();
      await page.getByRole("button", { name: t.m130, exact: true }).click();
      await expect(
        page.getByText("synthetic-preview", { exact: true }),
      ).toBeVisible();
      await expect(cleanup).toBeDisabled();
      expect(posts.some((p) => p.path.endsWith("/cleanup/apply"))).toBe(false);
      await page.getByRole("checkbox", { name: t.m145, exact: true }).check();
      await cleanup.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      expect(posts.some((p) => p.path.endsWith("/cleanup/apply"))).toBe(false);
      await dialog
        .getByLabel(messages.Maintenance.auth.confirmAccountPassword, {
          exact: true,
        })
        .fill("synthetic password only");
      await dialog
        .getByRole("button", {
          name: messages.Maintenance.auth.confirm,
          exact: true,
        })
        .click();
      await expect
        .poll(
          () => posts.filter((p) => p.path.endsWith("/cleanup/apply")).length,
        )
        .toBe(1);
      expect(
        posts.find((p) => p.path.endsWith("/cleanup/apply")),
      ).toMatchObject({
        csrf: "synthetic-csrf",
        body: { previewId: "synthetic-preview" },
      });
    }
  });
}
