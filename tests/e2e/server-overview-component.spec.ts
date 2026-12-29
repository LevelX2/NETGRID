import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

const locales = { de, en, fr } as const;
const web = new URL("../../apps/web/", import.meta.url);
const fixture = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
    import {createRoot} from "react-dom/client";
    import {useState} from "react";
    import {IntlProvider} from "use-intl/react";
    import {ServerOverview} from "./features/app-shell/ServerOverview";
    function List(){
      const [games,setGames]=useState(true);
      const [a,A]=useState(null), [b,B]=useState(null);
      return <><header className="topbar"><h1>NETGRID</h1>
        <ServerOverview matchId={window.fixture.matchId} playersTarget={games?a:null} historyTarget={games?b:null}/>
      </header><nav className="entryTabs">
        <button id="games" onClick={()=>setGames(true)}>Spiele</button>
        <button id="catalog" onClick={()=>setGames(false)}>Katalog</button>
      </nav>{games?<div className="serverOverviewGamesLayout">
        <div ref={A} className="serverOverviewPlayersSlot"></div>
        <div ref={B} className="serverOverviewHistorySlot"></div>
        <div className="serverOverviewOpenGames"><strong>Offene Spiele</strong></div>
      </div>:<section>Katalog</section>}</>;
    }
    const {locale,messages}=window.fixture;
    createRoot(document.querySelector("main")).render(<IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}><List /></IntlProvider>);
  `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const css = readFileSync(
  new URL("app/styles/server-overview.css", web),
  "utf8",
);

for (const [locale, width, count] of [
  ["de", 1250, 20],
  ["en", 400, 11],
  ["fr", 460, 0],
] as const) {
  test(`overview in ${locale} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const origin = "https://netgrid-overview.test";
    const calls: string[] = [];
    const versions = {
      epoch: "fixture",
      players: 1,
      history: 1,
      announcement: 1,
    };
    const ts = Date.UTC(2026, 11, 21, 12, 12, 24);
    const summary = {
      serverTime: ts,
      playerCount: count,
      versions,
      announcement: null,
    };
    await page.route(origin + "/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html data-netgrid-server-origin="${origin}"><meta name="viewport" content="width=device-width, initial-scale=1"><body><main></main></body></html>`,
        });
      if (url.pathname.startsWith("/portraits/")) {
        const name = url.pathname.split("/").at(-1)!;
        expect(name).toMatch(/^(runner|corp|neutral)\.webp$/);
        return route.fulfill({
          path: fileURLToPath(new URL("public/portraits/" + name, web)),
          contentType: "image/webp",
        });
      }
      if (url.pathname !== "/api/server/overview") return route.abort();
      const view = url.searchParams.get("view") ?? "";
      calls.push(view);
      if (view === "summary") return route.fulfill({ json: summary });
      const old = url.searchParams.has("older");
      return route.fulfill({
        json: {
          ...summary,
          selfIndex: count > 0 ? 0 : null,
          ...(!old && {
            players: Array.from({ length: count }, (_, i) => ({
              displayName:
                i === 1
                  ? "Sehr langer Bestandsname für den historischen Datensatz"
                  : `Demo${i + 1}`,
              guest: i === 3,
              status: i === count - 1 ? "waiting" : "online",
              ...(i === 0
                ? { portraitId: "runner-1" }
                : i === 1
                  ? { portraitId: "corp-2" }
                  : {}),
            })),
          }),
          history: {
            mode: old ? "older" : "replace",
            hasOlder: !old,
            events: Array.from({ length: old ? 3 : 10 }, (_, i) => ({
              id: (old ? 10 : 20) - i,
              at: ts - 1000 * (i + (old ? 10 : 0)),
              kind: i % 2 ? "leave" : "join",
              displayNames: [i === 0 ? (old ? "OlderDemo" : "RecentDemo") : `Demo${i + 1}`],
            })),
          },
        },
      });
    });
    await page.goto(origin);
    await page.addStyleTag({
      content:
        css +
        `
      body{margin:18px;background:#111922;color:#ebf4ff;font:15px system-ui}
      .topbar{display:flex;justify-content:space-between;align-items:center}
      .entryTabs{margin-bottom:20px}.button,button{padding:7px;color:inherit;background:#253644;border:1px solid #536c82;border-radius:6px;cursor:pointer}
      section,.serverOverviewOpenGames{border:1px solid #536c82;padding:10px;border-radius:8px}
      .playerIdentity{display:inline-flex;align-items:center;gap:4px;vertical-align:middle}
      .playerPortrait{display:inline-block;background-size:600% 400%;border-radius:50%}
    `,
    });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({
          locale,
          messages: {
            ServerOverview: locales[locale].ServerOverview,
            Board: locales[locale].Board,
          },
        }) +
        ";" +
        (await fixture).outputFiles[0]!.text,
    });
    const row = page.locator(".serverOverviewPlayersSlot");
    const history = page.locator(".serverOverviewHistorySlot");
    const nav = page.locator("nav");
    await expect(history.locator("ol > li")).toHaveCount(10);
    const recentEvent = history.getByRole("listitem").filter({ hasText: "RecentDemo" });
    const earlierEvent = history.getByRole("listitem").filter({ hasText: "OlderDemo" });
    await expect(recentEvent).toBeVisible();
    await expect(earlierEvent).toHaveCount(0);
    await expect(row.locator("ul > li")).toHaveCount(Math.min(count, 10));
    const a = (await row.boundingBox())!,
      b = (await history.boundingBox())!;
    if (width > 760) expect(b.x).toBeGreaterThan(a.x);
    else expect(b.y).toBeGreaterThan(a.y);
    const initialNav = (await nav.boundingBox())!;
    if (count > 10) {
      await expect(row.locator("ul > li").first()).toContainText(
        `Demo${count}`,
      );
      await expect(row.locator("[data-portrait]")).toHaveCount(2);
      await row.getByRole("button").click();
      await expect(row.locator("ul > li")).toHaveCount(count);
      await row.getByRole("button").click();
    }
    await history.getByRole("button").click();
    await expect(history.locator("ol > li")).toHaveCount(13);
    await expect(earlierEvent).toBeVisible();
    await expect(recentEvent).toBeVisible();
    expect(await nav.boundingBox()).toEqual(initialNav);
    if (process.env.NETGRID_CAPTURE_DIR && locale !== "fr") {
      await mkdir(process.env.NETGRID_CAPTURE_DIR, { recursive: true });
      await page.screenshot({
        path:
          process.env.NETGRID_CAPTURE_DIR + `/Spieleruebersicht-${locale}.png`,
        fullPage: true,
      });
    }
    await page.locator("#catalog").click();
    const before = await nav.boundingBox();
    const toggle = page.locator(".serverOverviewToggle");
    const panel = page.getByRole("dialog");
    await toggle.click();
    await expect(panel).toBeVisible();
    // Unlike the row under "Spiele", the panel lists everyone at once.
    await expect(panel.locator("ul > li")).toHaveCount(count);
    if (count > 0) {
      await expect(panel.locator("ul > li").first()).toContainText(
        `Demo${count}`,
      );
      await expect(panel.locator(".serverOverviewSelf")).toHaveCount(1);
    }
    expect(await nav.boundingBox()).toEqual(before);
    await toggle.click();
    await expect(panel).not.toBeVisible();
    await toggle.click();
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).not.toBeVisible();
    expect(calls.filter((x) => x === "detail")).toHaveLength(2);
  });
}


test("recovers a failed detail request without requiring a changed version", async ({ page }) => {
  const origin = "https://netgrid-overview.test";
  const now = Date.UTC(2026, 11, 21, 12);
  await page.clock.install({ time: now });
  let details = 0;
  const summary = {
    serverTime: now, playerCount: 1, announcement: null,
    versions: { epoch: "recovery", players: 1, history: 1, announcement: 0 },
  };
  await page.route(origin + "/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html",
      body: `<!doctype html><html data-netgrid-server-origin="${origin}"><body><main></main></body></html>` });
    if (url.pathname !== "/api/server/overview") return route.abort();
    if (url.searchParams.get("view") === "summary") return route.fulfill({ json: summary });
    details++;
    if (details === 1) return route.fulfill({ status: 503, body: "synthetic interruption" });
    return route.fulfill({ json: { ...summary, selfIndex: 0,
      players: [{ displayName: "Recovered", guest: false, status: "online" }],
      history: { mode: "replace", events: [], hasOlder: false },
    } });
  });
  await page.goto(origin);
  await page.addScriptTag({ content: "window.fixture=" + JSON.stringify({
    locale: "de", messages: { ServerOverview: de.ServerOverview, Board: de.Board },
  }) + ";" + (await fixture).outputFiles[0]!.text });
  await expect(page.getByRole("status")).toContainText(de.ServerOverview.interrupted);
  await page.clock.fastForward(14_000);
  expect(details).toBe(1);
  await page.clock.fastForward(1_000);
  await expect(page.getByText("Recovered", { exact: true })).toBeVisible();
  expect(details).toBe(2);
  await expect(page.getByRole("status")).toHaveCount(0);
});

for (const locale of ["de", "en", "fr"] as const) {
  test(`marks the spectators of the match on screen in ${locale}`, async ({
    page,
  }) => {
    const origin = "https://netgrid-overview.test";
    const t = locales[locale].ServerOverview;
    let watched = true;
    let version = 1;
    await page.clock.install();
    await page.setViewportSize({ width: 900, height: 700 });
    await page.route(origin + "/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html data-netgrid-server-origin="${origin}"><body><main></main></body></html>`,
        });
      if (url.pathname !== "/api/server/overview") return route.abort();
      const summary = {
        serverTime: Date.now(),
        playerCount: 4,
        announcement: null,
        versions: {
          epoch: "spectators",
          players: version,
          history: 1,
          announcement: 0,
        },
        // The second match of the reader is not on screen.
        ...(watched ? { spectatorCounts: { shown: 1, other: 1 } } : {}),
      };
      return route.fulfill({
        json:
          url.searchParams.get("view") === "summary"
            ? summary
            : {
                ...summary,
                selfIndex: 0,
                spectators: watched ? { shown: [2], other: [3] } : {},
                players: [
                  { displayName: "Ada", guest: false, status: "playing" },
                  { displayName: "Bo", guest: false, status: "online" },
                  ...["Axel", "Mia"].map((displayName) => ({
                    displayName,
                    guest: false,
                    status: watched ? "watching" : "online",
                  })),
                ],
                history: { mode: "replace", events: [], hasOlder: false },
              },
      });
    });
    await page.goto(origin);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({
          locale,
          matchId: "shown",
          messages: {
            ServerOverview: t,
            Board: locales[locale].Board,
          },
        }) +
        ";" +
        (await fixture).outputFiles[0]!.text,
    });
    await page.locator("#catalog").click();
    const toggle = page.locator(".serverOverviewToggle");
    const eye = toggle.locator(".serverOverviewSpectators");
    await expect(eye).toHaveAttribute("title", /1/);
    await toggle.click();
    const group = (status: string) =>
      page.locator(`.serverOverviewGroup[data-status="${status}"]`);
    await expect(group("watchingYou")).toContainText(t.watchingYou);
    await expect(group("watchingYou").getByRole("listitem")).toHaveText([
      "Axel",
    ]);
    await expect(group("watchingYou").locator(".serverOverviewEye")).toHaveCount(
      1,
    );
    await expect(group("watching")).toContainText(t.status.watching);
    await expect(group("watching").getByRole("listitem")).toHaveText(["Mia"]);
    await expect(group("watching").locator(".serverOverviewEye")).toHaveCount(0);
    watched = false;
    version++;
    await page.clock.fastForward(8_100);
    await expect(eye).toHaveCount(0);
    await expect(group("watchingYou")).toHaveCount(0);
    await expect(group("online").getByRole("listitem")).toHaveCount(3);
  });
}
