import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { test, expect } from "@playwright/test";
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
    import {ConnectionStatus} from "./features/app-shell/AppShell";
    import {AppRuntimeStatus} from "./features/app-shell/AppRuntimeStatus";
    import {sessionStatus} from "./features/app-shell/session-presentation";
    const root=createRoot(document.querySelector("main"));
    const {locale,messages}=window.fixture;
    window.showConnection=(active,connection,unavailable=false)=>{
      const badge=sessionStatus(true,active,connection,unavailable);
      root.render(<IntlProvider timeZone="UTC" locale={locale} messages={messages}>
        <AppRuntimeStatus statusLabel="V1.0 · Build 12614" privateInternetBeta releaseChannel="development"/>
        <ConnectionStatus text={messages.Board.page[badge.label]} state={badge.state} reportOptions={{}}/>
      </IntlProvider>);
    };
    window.showConnection(false,"offline");
  `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env": JSON.stringify({ NODE_ENV: "production" }) },
});

for (const [locale, messages] of [
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const) {
  test(
    "separates account status from match connectivity and shows the build once in " +
      locale,
    async ({ page }) => {
      await page.route("https://netgrid.test/**", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main></main></body></html>',
        }),
      );
      await page.goto("https://netgrid.test/");
      await page.evaluate(
        (data) => {
          (window as any).fixture = data;
        },
        { locale, messages },
      );
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: (await client).outputFiles[0]!.text });
      const badge = page.locator(".connection");
      await expect(badge).toHaveText(messages.Board.page.signedIn);
      await expect(badge).toHaveClass(/online/);
      await expect(page.locator(".topbarVersion")).toHaveText(
        "V1.0 · Build 12614",
      );
      await expect(page.locator(".topbarModeBadge")).toHaveText(
        messages.AppShell.runtimeStatus.releaseChannel.development,
      );
      await page.evaluate(() =>
        (window as any).showConnection(true, "offline"),
      );
      await expect(badge).toHaveText(messages.Board.page.interrupted);
      await expect(badge).toHaveClass(/interrupted/);
      await page.evaluate(() => (window as any).showConnection(true, "online"));
      await expect(badge).toHaveText(messages.Board.page.connected);
      await page.evaluate(() =>
        (window as any).showConnection(false, "offline", true),
      );
      await expect(badge).toHaveText(messages.Board.page.serverUnavailable);
      await expect(badge).toHaveClass(/offline/);
    },
  );
}
