import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };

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
      import {AccountPanel} from "./features/account/AccountPanel";
      import {MatchStartAccountIdentity} from "./features/match-start/MatchStartAccountIdentity";
      import {ProfilePreferences} from "./features/settings/ProfilePreferences";
      const {locale, messages} = window.fixture;
      const name = "Midnight Spectre";
      const session = {status:"authenticated", session:{sessionId:"alpha-session"}, account:{accountId:"alpha",displayName:name,role:"user",loginName:"alpha"}, csrfToken:"test", accessPolicy:{mode:"simple"}};
      createRoot(document.querySelector("main")).render(
        <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
          <ProfilePreferences session={session}>
            <section className="workspaceSurface">
              <MatchStartAccountIdentity displayName={name} profileLabel="Profile" accountLabel="Alpha"/>
              <AccountPanel accountSession={session}/>
            </section>
          </ProfilePreferences>
        </IntlProvider>
      );
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});

for (const [locale, messages, width] of [
  ["de", de, 1280],
  ["en", en, 375],
  ["fr", fr, 320],
] as const) {
  test(`one portrait per account, ${locale}, ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    let saved = "netgrid";
    let fail = false;
    const t = messages.Account.portrait;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("https://netgrid.test/**", async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app" data-theme="black" style="overflow:auto;height:100dvh;display:block"></main></body></html>',
        });
      if (path === "/api/account/ui-preferences") {
        if (req.method() === "PUT") {
          if (fail) return route.fulfill({ status: 503, json: {} });
          saved = req.postDataJSON().options.portrait;
        }
        return route.fulfill({
          json: { chronicleWidth: "wide", options: { portrait: saved } },
        });
      }
      if (path.startsWith("/api/account/"))
        return route.fulfill({
          json: { entries: [], statisticsSince: "2026-01-02T00:00:00.000Z" },
        });
      if (/^\/portraits\/(runner|corp|neutral)\.webp$/.test(path))
        return route.fulfill({
          path: fileURLToPath(new URL("public" + path, web)),
        });
      return route.abort();
    });
    const show = async () => {
      await page.goto("https://netgrid.test/");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
    };
    await show();
    const identity = page.getByTestId("match-start-account-name");
    await expect(identity.locator("[data-portrait=netgrid]")).toBeVisible();
    await page
      .locator(".accountPanelHeader")
      .screenshot({ path: info.outputPath("default.png") });
    await page.getByText(t.change, { exact: true }).click();
    const first = page.locator(".portraitGrid button").first();
    await first.click();
    await page.getByRole("button", { name: t.save, exact: true }).click();
    await expect(page.getByText(t.change, { exact: true })).toBeVisible();
    fail = true;
    await expect(identity.locator("bdi")).toBeVisible();
    expect(
      await identity.locator("bdi").evaluate((el) => el.clientWidth),
    ).toBeGreaterThan(50);
    await expect(page.locator(".accountPanelHeader h2")).toHaveText(
      "Midnight Spectre",
    );
    const grid = page.locator(".portraitGrid");
    const groups = page.locator(".portraitGroups");
    for (const category of ["runner", "corp", "neutral"] as const) {
      await groups.getByRole("button", { name: t[category] }).click();
      await expect(grid.locator("[data-portrait]")).toHaveCount(24);
      const ids = await grid
        .locator("[data-portrait]")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-portrait")),
        );
      expect(ids).toEqual(
        Array.from({ length: 24 }, (_, i) => category + "-" + (i + 1)),
      );
      expect(
        await page.evaluate(async (group) => {
          const image = new Image();
          image.src = "/portraits/" + group + ".webp";
          await image.decode();
          return [image.naturalWidth, image.naturalHeight];
        }, category),
      ).toEqual([1536, 1024]);
    }
    await grid.getByRole("button").last().click();
    await expect(
      page.locator(".portraitPreview [data-portrait=neutral-24]"),
    ).toBeVisible();
    await expect(identity.locator("[data-portrait=runner-1]")).toBeVisible();
    await expect(page.locator(".portraitPreview strong")).toHaveText(
      "Midnight Spectre",
    );
    expect(
      await page
        .locator(".portraitPicker")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await page
      .locator(".portraitPicker")
      .screenshot({ path: info.outputPath("gallery.png") });
    await page
      .locator(".accountPanelHeader")
      .screenshot({ path: info.outputPath("header.png") });
    await page.getByRole("button", { name: t.cancel }).click();
    await expect(
      grid.locator("[aria-pressed=true] [data-portrait=runner-1]"),
    ).toBeVisible();
    await groups.getByRole("button", { name: t.corp }).click();
    await grid.getByRole("button").nth(4).press("Enter");
    const save = page.getByRole("button", { name: t.save, exact: true });
    await save.click();
    await expect(page.locator(".portraitPicker").getByRole("alert")).toHaveText(
      t.failed,
    );
    await expect(identity.locator("[data-portrait=runner-1]")).toBeVisible();
    fail = false;
    await save.click();
    await expect(identity.locator("[data-portrait=corp-5]")).toBeVisible();
    await show();
    await expect(page.locator(".portraitPicker")).toHaveAttribute("open", "");
    await expect(
      grid.locator("[aria-pressed=true] [data-portrait=corp-5]"),
    ).toBeVisible();
    await page.getByRole("button", { name: t.useDefault }).click();
    await expect(identity.locator("[data-portrait=corp-5]")).toBeVisible();
    await save.click();
    await expect(identity.locator("[data-portrait=netgrid]")).toBeVisible();
    expect(saved).toBe("netgrid");
    expect(errors).toEqual([]);
  });
}
