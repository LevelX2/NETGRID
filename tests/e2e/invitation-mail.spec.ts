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
 import {RegistrationManager} from "./features/account/RegistrationManager";
 const {locale,messages,enabled}=window.fixture;
 createRoot(document.querySelector("main")).render(
 <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
 <div className="workspaceSurface"><section className="accountPanel">
 <RegistrationManager visible csrfToken="test" mailEnabled={enabled}/>
 </section></div></IntlProvider>);
 `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});
for (const [locale, messages, width, enabled] of [
  ["de", de, 980, true],
  ["fr", fr, 375, true],
  ["en", en, 320, false],
] as const) {
  test("invite by mail or link " + locale, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 930 });
    const t = messages.Account.panel;
    const token = "A".repeat(43);
    const endpoint = "/api/account/admin/invites";
    const mails: unknown[] = [];
    const invites: unknown[] = [];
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
      if (path === endpoint && req.method() === "GET")
        return route.fulfill({ json: { invitations: invites } });
      if (req.headers()["x-netgrid-csrf"] !== "test" || req.method() !== "POST")
        return route.abort();
      if (path === endpoint) {
        const inviteId = "invite" + invites.length;
        invites.push({
          inviteId,
          note: req.postDataJSON().note,
          status: "open",
          createdAt: "2026-01-02T00:00:00.000Z",
        });
        return route.fulfill({
          status: 201,
          json: { inviteId, inviteToken: token, invite: { expiresAt: null } },
        });
      }
      if (path === endpoint + "/email") {
        mails.push(req.postDataJSON());
        if (mails.length === 1)
          return route.fulfill({
            status: 502,
            json: { error: { code: "invitation_mail_failed" } },
          });
        return route.fulfill({ json: { accepted: true } });
      }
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
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const note = page.getByLabel(t.inviteNote);
    await note.fill("Private Notiz");
    await expect(page.getByText(t.inviteEmpty)).toBeVisible();
    const address = page.getByLabel(t.inviteEmail);
    if (enabled) {
      await address.fill("invalid");
      await button(t.inviteEmailSend).click();
      await expect(page.getByText(t.inviteEmailInvalid)).toBeVisible();
      expect(invites).toHaveLength(0);
      await address.fill("sample@example.org");
      const form = page.locator(".invitationComposer");
      await form.screenshot({ path: info.outputPath("invite.png") });
      await button(t.inviteEmailSend).click();
      await expect(page.getByText(t.inviteEmailFailed)).toBeVisible();
      await expect(page.locator(".accountIssuedLink input")).toHaveValue(
        "https://netgrid.test/#invite=" + token,
      );
      await expect(note).toBeDisabled();
      await page.locator(".invitationManager").screenshot({
        path: info.outputPath("retry.png"),
      });
      expect(
        await form.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      await button(t.inviteEmailRetry).click();
      await expect(page.getByText(t.inviteEmailAccepted)).toBeVisible();
      await expect(address).toHaveValue("");
      const sent = { inviteToken: token, email: "sample@example.org", locale };
      expect(mails).toEqual([sent, sent]);
      expect(invites).toHaveLength(1);
    } else await expect(address).toHaveCount(0);
    await button(t.createInviteLink).click();
    await expect(page.locator(".accountIssuedLink")).toHaveCount(
      enabled ? 2 : 1,
    );
    expect(mails).toHaveLength(enabled ? 2 : 0);
    expect(errors).toEqual([]);
  });
}
