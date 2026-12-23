import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

const web = new URL("../../apps/web/", import.meta.url);
const cssUrl = new URL("app/globals.css", web);
const css = readFileSync(cssUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, p: string) => readFileSync(new URL(p, cssUrl), "utf8"),
);
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
import {createRoot} from "react-dom/client";
import {IntlProvider} from "use-intl/react";
import {StartScreen} from "./features/app-shell/StartScreen";
import {useState,useEffect} from "react";
import {useObservedElementHeight} from "./features/app-shell/useObservedElementHeight";
import {UpdateNotice,UpdateDeadline} from "./features/account/ServerUpdate";
import {ActiveMatchTopbar} from "./features/app-shell/ActiveMatchTopbar";
const {locale,messages}=window.fixture;
const root=createRoot(document.querySelector("#root"));
const status={connection:"online",statusText:"Online"};
function Shell({active,hidden,updates}) {
const [deadline,setDeadline]=useState(null);
const [ready,setReady]=useState(false);
const {elementRef,heightPx}=useObservedElementHeight("fixture");
useEffect(()=>setReady(true),[]);
if (!ready) return null;
return <IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
{updates && <UpdateNotice onDeadline={setDeadline}/>}
<UpdateDeadline.Provider value={updates ? deadline : null}>
{active
  ? <ActiveMatchTopbar topbarRef={elementRef} hidden={hidden} {...status} workspace="game" activeMatchIsGame={false} chronicleWidth="wide" appName="NETGRID" appStatusLabel="1234" reportOptions={{csrf:"test"}}/>
  : <StartScreen {...status} accountActive onTab={()=>{}} entryTab="games" reportCsrf="test" lobbyProps={null} brand={{appName:"NETGRID",iconSrc:"/brand/netgrid-icon-cyber-v1.png",wordmarkSrc:"/brand/netgrid-wordmark-cyber-v1.749dbd0d16d6.webp"}} statusLabel="1234" panels={{}} topbarStickyEnabled topbarRef={elementRef} topbarHeightPx={heightPx} colorScheme="dark"/>}
</UpdateDeadline.Provider></IntlProvider>;
}
window.renderMatch=(active,hidden=false,updates=false)=>root.render(<Shell active={active} hidden={hidden} updates={updates}/>);
window.renderMatch(false);
`,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: {
    "process.env": JSON.stringify({ NODE_ENV: "production" }),
  },
});

test("players see the update countdown, both warnings and reconnect after the switch", async ({
  page,
}) => {
  const origin = "https://netgrid.test";
  const at = Date.UTC(2026, 11, 21, 20, 15);
  let seconds = 900;
  let generation = 1;
  await page.clock.install();
  await page.route(origin + "/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><div id="root"></div></body></html>',
      });
    if (path === "/api/account/web-update")
      return route.fulfill({
        json: {
          now: at - seconds * 1000,
          at,
          affected: false,
          commit: "test",
          generation,
        },
      });
    if (path === "/api/server/overview")
      return route.fulfill({
        json: { serverTime: at - seconds * 1000, players: [], events: [] },
      });
    return route.abort();
  });
  await page.goto(origin);
  await page.addScriptTag({
    content:
      "window.fixture=" +
      JSON.stringify({ locale: "de", messages: de }) +
      ";" +
      (await client).outputFiles[0]!.text,
  });
  await page.addStyleTag({ content: css });
  await page.evaluate("window.renderMatch(false,false,true)");
  const banner = page.locator(".serverUpdateNotice");
  const reminder = banner.getByRole("alert");
  const t = de.Account.panel.update;
  await expect(reminder).toContainText(t.planned.split("{time}")[0]!);
  await expect(banner).toContainText(t.resume);
  const handle = banner.getByRole("button", { name: t.moveNotice });
  const start = (await handle.boundingBox())!;
  expect(start.y).toBeLessThan(150);
  await page.mouse.move(start.x + 10, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(60, 210, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await banner.boundingBox())!.x))
    .toBeLessThan(70);
  await handle.press("ArrowRight");
  const moved = (await banner.boundingBox())!;
  expect(moved.x).toBeGreaterThan(52);
  await banner.getByRole("button", { name: t.collapseNotice }).click();
  await expect(banner.getByRole("timer")).toBeVisible();
  await expect(banner.getByText(t.resume)).toHaveCount(0);
  expect((await banner.boundingBox())!.width).toBeLessThan(moved.width);
  for (const [remaining, message] of [
    [300, t.five],
    [60, t.one],
    [0, t.waiting],
  ] as const) {
    seconds = remaining;
    // The idle announcement check is intentionally throttled to 30 seconds.
    await page.clock.fastForward(30_100);
    await expect(reminder).toContainText(message.split("{time}")[0]!);
    if (remaining === 300) {
      expect((await banner.boundingBox())!.x).toBeCloseTo(moved.x, 0);
      await page.setViewportSize({ width: 320, height: 480 });
      await banner.getByRole("button", { name: t.expandNotice }).click();
      await expect(banner.getByText(t.resume)).toBeVisible();
      await expect
        .poll(async () => {
          const rect = (await banner.boundingBox())!;
          return rect.x + rect.width <= 320 && rect.y + rect.height <= 480;
        })
        .toBe(true);
      await handle.press("Home");
      expect((await banner.boundingBox())!.y).toBeLessThan(100);
    }
  }
  generation++;
  const reload = page.waitForEvent(
    "framenavigated",
    (frame) => frame === page.mainFrame(),
  );
  await page.clock.fastForward(5100);
  await reload;
  await expect(banner).toHaveCount(0);
});

for (const [locale, messages, width] of [
  ["de", de, 980],
  ["en", en, 1200],
  ["fr", fr, 380],
] as const) {
  test(
    "opens shared overview without duplicating a connection in " + locale,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const connectionIds: string[] = [];
      let offline = false;
      let permitted = true;
      let announcementOnly = false;
      let announcement = "QA only";
      await page.route("https://netgrid.test/**", (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === "/") {
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><div id="root"></div></body></html>',
          });
        }
        if (url.pathname.startsWith("/brand/")) return route.fulfill({
          path: fileURLToPath(new URL("public" + url.pathname, web)),
        });
        if (url.pathname === "/health") return route.fulfill({ json: {} });
        if (url.pathname === "/api/account/web-update")
          return route.fulfill({
            json: {
              now: 123000,
              at: 243001,
              affected: false,
              commit: "test",
              generation: 1,
            },
          });
        if (url.pathname !== "/api/server/overview") return route.abort();
        const detail = url.searchParams.get("view") === "detail";
        expect(route.request().method()).toBe(detail ? "GET" : "POST");
        if (!detail) {
          expect(route.request().headers()["x-netgrid-csrf"]).toBe("test");
          const payload = route.request().postDataJSON();
          expect(payload).toEqual({
            connectionId: expect.stringMatching(/^[a-f0-9]{32}$/),
          });
          connectionIds.push(payload.connectionId);
        }
        if (!permitted)
          return route.fulfill({ status: 403, body: "test access closed" });
        if (offline)
          return route.fulfill({
            status: 503,
            body: "test connection interrupted",
          });
        return route.fulfill({
          json: {
            serverTime: 123000,
            announcementOnly,
            playerCount: 1,
            versions: { epoch: "fixture", players: 1, history: 1, announcement: 1 },
            selfIndex: 0,
            ...(detail && { players: [{ displayName: "Rin", guest: true, status: "waiting" }],
            history: { mode: "replace", hasOlder: false, events: [
              {
                id: 1,
                kind: "matchEnded",
                at: 123000,
                displayNames: ["No"],
                aiSides: ["runner"],
                winnerAi: "runner",
              },
            ],
            } }),
            announcement: {
              text: announcement,
              deadlineAt: 243000,
              important: true,
            },
          },
        });
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      const trigger = page.getByRole("button", {
        name:
          locale === "de"
            ? "1 Spieler online"
            : locale === "en"
              ? "1 player online"
              : "1 joueur en ligne",
      });
      let panel = page.locator(".serverOverviewGamesLayout");
      await expect(trigger).not.toHaveAttribute("aria-expanded");
      await expect(panel).toBeVisible();
      await expect(panel.locator("ol")).toContainText(
        messages.Board.page.runnerAi,
      );
      await expect(panel).toContainText(messages.ServerOverview.status.waiting);
      await expect(panel).toContainText(
        messages.ServerOverview.guest.replace("{name}", "Rin"),
      );
      await expect(panel.locator(".serverOverviewSelf")).toHaveText(
        messages.ServerOverview.self,
      );
      const headings = panel.locator("strong");
      const a = await headings.nth(0).boundingBox();
      const b = await headings.nth(1).boundingBox();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const tabs = document.querySelector<HTMLElement>(".entryTabs")!;
            const height = document
              .querySelector(".topbar")!
              .getBoundingClientRect().height;
            return (
              tabs.style.getPropertyValue("--entry-tabs-sticky-top") ===
              Math.ceil(height) + "px"
            );
          }),
        )
        .toBe(true);
      const bounds = await panel.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      if (width > 650) expect(b!.x).toBeGreaterThan(a!.x);
      else expect(b!.y).toBeGreaterThan(a!.y);
      await expect(page.getByRole("alert")).toContainText("QA only");
      if (process.env.NETGRID_CAPTURE_DIR) {
        await mkdir(process.env.NETGRID_CAPTURE_DIR, { recursive: true });
        await page.screenshot({ path: process.env.NETGRID_CAPTURE_DIR + `/Seitenrahmen-${locale}.png`, fullPage: true });
      }
      await expect(page.getByRole("alert")).toBeVisible();
      await page.evaluate("window.renderMatch(true)");
      panel = page.getByRole("dialog", { name: messages.ServerOverview.title });
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect(panel).toBeVisible();
      await expect(trigger).toHaveAttribute("aria-expanded", "true");
      const triggerBox = (await trigger.boundingBox())!;
      const panelBox = (await panel.boundingBox())!;
      expect(panelBox.y).toBeGreaterThanOrEqual(
        triggerBox.y + triggerBox.height,
      );
      expect(panelBox.x).toBeGreaterThanOrEqual(0);
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(width);
      expect(new Set(connectionIds).size).toBe(1);
      await trigger.click();
      await expect(panel).not.toBeVisible();
      await expect(trigger).toHaveAttribute("aria-expanded", "false");
      await trigger.click();
      await expect(panel).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel).not.toBeVisible();

      await page.evaluate("window.renderMatch(true,true,true)");
      await expect(page.locator(".serverUpdateNotice")).toHaveCount(1);
      await expect(
        page.locator(".matchServerNotice [role=alert]"),
      ).toBeVisible();
      await expect(page.locator(".serverOverviewNotice small")).toHaveCount(0);
      await page.evaluate("window.renderMatch(true,false,false)");
      await expect(page.locator(".serverOverviewNotice small")).toBeVisible();
      await page
        .getByRole("button", { name: messages.ServerOverview.collapseNotice })
        .click();
      await expect(
        page.getByRole("button", {
          name: messages.ServerOverview.expandNotice,
        }),
      ).toBeVisible();
      await expect(page.getByRole("alert")).toHaveCount(0);
      offline = true;
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(page.getByRole("status")).toContainText(
        messages.ServerOverview.interrupted,
      );
      offline = false;
      announcement = "Revised QA notice";
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(page.getByRole("alert")).toContainText("Revised QA notice");
      await expect(page.getByRole("status")).toHaveCount(0);
      announcementOnly = true;
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(trigger).toHaveCount(0);
      await expect(page.getByText("Rin", { exact: false })).toHaveCount(0);
      await expect(page.getByRole("alert")).toContainText("Revised QA notice");
      permitted = false;
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await expect(trigger).toHaveCount(0);
      await expect(page.getByText("Rin", { exact: false })).toHaveCount(0);
      await expect(
        page.getByText("Revised QA notice", { exact: false }),
      ).toHaveCount(0);
    },
  );
}
