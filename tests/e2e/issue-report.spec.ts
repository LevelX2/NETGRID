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
 import {ReportIssue} from "./features/app-shell/ReportIssue";
 const {locale,messages,enabled}=window.fixture;
 const root=createRoot(document.querySelector("main"));
 window.renderReport=(v)=>root.render(<IntlProvider timeZone="Europe/Berlin" locale={locale} messages={messages}>
 <ReportIssue compact={enabled} csrf={enabled?"test":undefined} match={enabled?{matchVersion:v,stateVersion:4,sessionToken:"private"}:undefined}/>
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
for (const [locale, messages, width, answer] of [
  ["de", de, 980, "published"],
  ["fr", fr, 375, "duplicate"],
  ["en", en, 320, "guest"],
  ["de", de, 350, "unknown"],
] as const) {
  test("issue report " + locale + " " + answer, async ({ page }, info) => {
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
      if (req.url().includes("github")) events.push(req.url());
      return route.abort();
    });
    await page.goto("https://netgrid.test/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ locale, messages, enabled }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    await page.getByRole("button", { name: t.title }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const text = "Beim Ziehen einer Karte bleibt der Zähler unverändert.";
    await dialog.getByRole("textbox").fill(text);
    expect(submissions).toEqual([]);
    expect(events).toEqual([]);
    const link = dialog.getByRole("link");
    await expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
    if (enabled) {
      await page.evaluate("window.renderReport(12)");
      const submit = dialog.getByRole("button", { name: t.publish });
      await expect(submit).toBeDisabled();
      await dialog.getByRole("checkbox").check();
      await dialog.screenshot({ path: info.outputPath("dialog.png") });
      await submit.click();
      await expect(dialog.getByRole("status")).toHaveText(t[answer]);
      expect(submissions).toEqual([
        {
          text,
          webBuild: "1234",
          confirmed: true,
          matchVersion: 6,
          stateVersion: 4,
        },
      ]);
      await expect(submit).toHaveCount(0);
      await expect(link).toHaveAttribute(
        "href",
        "https://github.com/LevelX2/NETGRID/issues" +
          (answer === "unknown" ? "" : "/23"),
      );
    } else {
      await expect(dialog.getByRole("checkbox")).toHaveCount(0);
      await expect(link).toHaveAttribute(
        "href",
        "https://github.com/LevelX2/NETGRID/issues/new",
      );
      await expect(dialog.getByRole("button", { name: t.copy })).toBeEnabled();
    }
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    expect(events).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });
}
