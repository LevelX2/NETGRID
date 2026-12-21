import { readFileSync } from "node:fs";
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
 import {ActiveMatchTopbar} from "./features/app-shell/ActiveMatchTopbar";
 const {locale,messages,enabled,area}=window.fixture;
 const csrf=enabled?"test":undefined;
 const status={connection:"online",statusText:"Online",privateInternetBeta:enabled};
 const lobbyProps={
   lobby:{matchId:"example",matchStatus:"waiting_for_runner",matchVersion:1,
     isPublic:false,side:"corp",eventTail:[],opponentStatus:{side:"runner",connected:false}},
   joinVolume:0, send:()=>true
 };
 const root=createRoot(document.querySelector("main"));
 window.renderReport=(v)=>root.render(<IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
 {area==="game" ?
   <ActiveMatchTopbar {...status} workspace={v===6?"game":"catalog"} activeMatchIsGame={v===6}
     canForfeit canOpenDeckGuide railMenu={<button data-testid="rail-menu">Panels</button>}
     chronicleWidth="wide" appName="NETGRID" appStatusLabel="1234"
     reportOptions={{csrf,match:{matchVersion:v,stateVersion:4,sessionToken:"private"}}}/>
   : <StartScreen {...status} accountActive={enabled} entryTab={v===6?(area==="lobby"?"play":area):"catalog"}
     lobbyProps={area==="lobby" || area==="decks" ? lobbyProps : null}
     reportCsrf={csrf} brand={{appName:"NETGRID"}} statusLabel="1234" panels={{}}
     topbarStickyEnabled topbarHeightPx={63} colorScheme="dark" />}

 <span data-testid="report-ready"/>
 </IntlProvider>);
 window.renderReport(6);
 `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: {
    "process.env": JSON.stringify({
      NODE_ENV: "production",
      NEXT_PUBLIC_NETGRID_BUILD_NUMBER: "1234",
    }),
  },
});
for (const [locale, messages, width, answer, area] of [
  ["de", de, 980, "published", "game"],
  ["de", de, 1024, "published", "lobby"],
  ["en", en, 1200, "published", "options"],
  ["fr", fr, 375, "duplicate", "decks"],
  ["en", en, 320, "guest", "play"],
  ["de", de, 350, "unknown", "play"],
] as const) {
  test(
    "issue report " + locale + " " + answer + " " + area,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 800 });
      const t = messages.IssueReport;
      const enabled = answer !== "guest";
      const events: string[] = [];
      const submissions: unknown[] = [];
      await page.route("**/*", (route) => {
        const req = route.request();
        if (req.url() === "https://netgrid.test/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app" data-theme="black"></main></body></html>',
          });
        if (
          req.url() === "https://netgrid.test/api/account/issues" &&
          req.method() === "POST" &&
          req.headers()["x-netgrid-csrf"] === "test"
        ) {
          submissions.push(req.postDataJSON());
          return route.fulfill(
            answer === "unknown"
              ? { status: 502, json: { error: { code: "issue_unconfirmed" } } }
              : { json: { number: 23, status: answer } },
          );
        }
        if (new URL(req.url()).pathname === "/health")
          return route.fulfill({ status: 403, body: "admin only" });
        if (req.url().includes("github")) events.push(req.url());
        return route.abort();
      });
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages, enabled, area }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      await expect(page.getByTestId("report-ready")).toBeAttached();
      const betaBuild = messages.AppShell.runtimeStatus.betaBuild.replace(
        "{number}",
        "1234",
      );
      if (enabled)
        await expect(page.getByText(betaBuild, { exact: true })).toBeVisible();
      else
        await expect(page.getByText(betaBuild, { exact: true })).toHaveCount(0);
      const trigger = page.getByRole("button", { name: t.title });
      if (!enabled) {
        await expect(trigger).toHaveCount(0);
        await expect(page.locator("dialog, a")).toHaveCount(0);
        expect(submissions).toEqual([]);
        expect(events).toEqual([]);
        return;
      }
      await expect(
        page.locator("header.topbar .connection + button"),
      ).toHaveAccessibleName(t.title);
      const statusBox = await page.locator(".connection").boundingBox();
      const buttonBox = await trigger.boundingBox();
      expect(buttonBox!.x).toBeGreaterThan(statusBox!.x + statusBox!.width);
      expect(buttonBox!.x + buttonBox!.width).toBeLessThanOrEqual(width);
      if (area === "game") {
        await page.setViewportSize({ width: 2000, height: 800 });
        const header = page.locator("#match-topbar");
        const nav = (await header.locator(".activeWorkspaceNav").boundingBox())!;
        const report = (await trigger.boundingBox())!;
        const menu = (await page.getByTestId("rail-menu").boundingBox())!;
        const toggle = (await header.locator(".rightRailHeaderToggle").boundingBox())!;
        const right = await header.evaluate((el) =>
          el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight),
        );
        expect(nav.x).toBeGreaterThan(right / 2);
        expect(report.x + report.width).toBeLessThan(menu.x);
        expect(menu.x + menu.width).toBeLessThan(toggle.x);
        expect(toggle.x + toggle.width).toBeCloseTo(right, 0);
        expect(report.y + report.height / 2).toBeCloseTo(toggle.y + toggle.height / 2, 0);
        await expect(header.getByRole("button", { name: "KI für mein Deck fragen" })).toHaveCount(0);
        await page.setViewportSize({ width, height: 800 });
      }
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const text = "Beim Ziehen einer Karte bleibt der Zähler unverändert.";
      await dialog.getByRole("textbox").fill(text);
      expect(submissions).toEqual([]);
      expect(events).toEqual([]);
      const link = dialog.getByRole("link");
      await expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
      await page.evaluate("window.renderReport(12)");
      await expect(dialog).toContainText(t.areas[area]);
      await expect(dialog).not.toContainText(t.areas.catalog);
      if (area !== "game") await expect(dialog).not.toContainText(t.clock);
      const submit = dialog.getByRole("button", { name: t.publish });
      await expect(submit).toBeDisabled();
      const category = dialog.getByRole("combobox", { name: t.kind });
      const consent = dialog.getByRole("checkbox");
      await expect(category).toHaveValue("bug");
      await consent.check();
      await category.selectOption("feedback");
      await expect(consent).not.toBeChecked();
      await expect(submit).toBeDisabled();
      await expect(dialog.getByRole("textbox")).toHaveAccessibleName(
        t.feedbackDescription,
      );
      await consent.check();
      await dialog.getByRole("textbox").fill(text + " ");
      await expect(consent).not.toBeChecked();
      await expect(submit).toBeDisabled();
      expect(submissions).toEqual([]);
      expect(events).toEqual([]);
      await consent.check();
      await dialog.screenshot({ path: info.outputPath("dialog.png") });
      await submit.click();
      await expect(dialog.getByRole("status")).toHaveText(t[answer]);
      expect(submissions).toEqual([
        {
          kind: "feedback",
          text,
          webBuild: "1234",
          confirmed: true,
          area,
          ...(area === "game" ? { matchVersion: 6, stateVersion: 4 } : {}),
        },
      ]);
      await expect(submit).toHaveCount(0);
      await expect(link).toHaveAttribute(
        "href",
        "https://github.com/LevelX2/NETGRID/issues" +
          (answer === "unknown" ? "" : "/23"),
      );

      expect(
        await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      expect(events).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(dialog).not.toBeVisible();
    },
  );
}
