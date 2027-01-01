import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";

test("Meine Spiele uses one filter, replaces pages and remembers the statistics disclosure", async ({
  page,
}) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  const web = new URL("../../apps/web/", import.meta.url);
  const css = new URL("app/globals.css", web);
  const stylesheet = readFileSync(css, "utf8").replace(
    /@import "([^"]+)";/g,
    (_, path: string) => readFileSync(new URL(path, css), "utf8"),
  );
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import messages from "./messages/de.json";
      import {PersonalGamesPanel} from "./features/recent/PersonalGamesPanel";
      createRoot(document.getElementById("root")).render(
        <IntlProvider locale="de" messages={messages} timeZone="UTC">
          <PersonalGamesPanel accountId="fixture" activeGames={null} onRefresh={()=>{}}/>
        </IntlProvider>
      );
    `,
    },
    bundle: true,
    outfile: "history.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env": JSON.stringify({ NODE_ENV: "production" }) },
  });
  const date = "2026-07-18T10:00:00Z";
  const queries: URLSearchParams[] = [];
  await page.route("https://netgrid.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html data-theme="black" data-netgrid-server-origin="https://netgrid.test"><body><div class="workspaceSurface" id="root"></div></body></html>',
    }),
  );
  await page.route("**/api/account/recent-results?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    queries.push(params);
    const second = params.get("cursor") === "page-two";
    const filtered = params.get("outcome") === "loss";
    const total = filtered ? 1 : 21;
    const bucket = {
      gamesPlayed: total,
      wins: total - 1,
      losses: 1,
      draws: 0,
      abandoned: 0,
      agendaPointsFor: 7,
      agendaPointsAgainst: 2,
    };
    const entries = Array.from(
      { length: second || filtered ? 1 : 20 },
      (_, i) => ({
        matchId: "match-" + (second || filtered ? 21 : i + 1),
        resultId: String(i),
        side: "runner",
        opponentKind: "account",
        outcome: filtered || second ? "loss" : "win",
        matchMode: "human_vs_human",
        completedAt: date,
      }),
    );
    return route.fulfill({
      json: {
        generatedAt: date,
        history: {
          entries,
          nextCursor: second || filtered ? undefined : "page-two",
        },
        statistics:
          params.get("pageOnly") === "1"
            ? null
            : {
                statisticsSince: date,
                filters: Object.fromEntries(params),
                totals: bucket,
                bySide: { runner: bucket, corp: bucket },
                byOpponentKind: { account: bucket, guest: bucket, ai: bucket },
                series: {
                  seriesPlayed: 0,
                  seriesWon: 0,
                  seriesLost: 0,
                  seriesDrawn: 0,
                },
              },
        results: entries.map((entry) => ({
          ...entry,
          entryType: "single_game",
          finishedAt: date,
          matchFormat: "single_game",
          deckMode: "constructed",
          winner: entry.outcome === "win" ? "runner" : "corp",
          reason: "agenda_points",
          runner: {
            displayName: "Ada",
            agendaPoints: 7,
            deckName: "F&E-Express",
          },
          corp: {
            displayName: "Grace",
            agendaPoints: 2,
            deckName: "Amt für verschärfte Fahndung",
          },
          actionCount: 341,
          runCount: 13,
          finalStateHash: "synthetic-hash",
          replayAccess: "download",
        })),
      },
    });
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("https://netgrid.test/");
  await page.addStyleTag({ content: stylesheet });
  await page.addScriptTag({
    content: bundle.outputFiles.find((f) => f.path.endsWith(".js"))!.text,
  });
  const rows = page.locator(".recentGamesList > li");
  const stats = page.locator(".accountStatisticsPanel");
  await expect(rows).toHaveCount(20);
  expect(queries[0]?.get("limit")).toBe("20");
  expect(
    await rows.first().evaluate((el) => el.getBoundingClientRect().height),
  ).toBeLessThan(160);
  await expect(stats).toBeHidden();
  await page.locator(".personalStatistics summary").click();
  await expect(stats).toBeVisible();
  await expect(
    stats.locator(".accountStatisticsKpi strong").first(),
  ).toHaveText("21");
  await expect(rows.first().locator(".recentMatchId")).toBeHidden();
  await expect(
    rows.first().getByRole("link", { name: "Replay ansehen" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(rows).toHaveCount(1);
  expect(queries.at(-1)?.get("cursor")).toBe("page-two");
  expect(queries.at(-1)?.get("pageOnly")).toBe("1");
  await expect(stats).toBeVisible();
  await expect(
    stats.locator(".accountStatisticsKpi strong").first(),
  ).toHaveText("21");
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(rows).toHaveCount(20);
  await page.getByRole("button", { name: "Weiter", exact: true }).click();
  await expect(rows).toHaveCount(1);
  const before = queries.length;
  await page
    .locator(".accountStatisticsFilters select")
    .last()
    .evaluate((select) => {
      for (const value of ["win", "draw", "loss"]) {
        (select as HTMLSelectElement).value = value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  await expect(
    stats.locator(".accountStatisticsKpi strong").first(),
  ).toHaveText("1");
  expect(queries.at(-1)?.has("cursor")).toBe(false);
  expect(queries.at(-1)?.has("pageOnly")).toBe(false);
  expect(queries.length).toBe(before + 1);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Niederlage");
  await page.setViewportSize({ width: 375, height: 812 });
  await rows.first().locator("summary").click();
  await expect(rows.first().locator(".recentMatchId")).toBeVisible();
  await expect(
    rows.first().getByRole("link", { name: "Spielprotokoll herunterladen" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
