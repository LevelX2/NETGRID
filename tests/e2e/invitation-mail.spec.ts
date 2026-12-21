import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

import deMaintenance from "../../apps/web/messages/maintenance/de.json" with { type: "json" };
import enMaintenance from "../../apps/web/messages/maintenance/en.json" with { type: "json" };
import frMaintenance from "../../apps/web/messages/maintenance/fr.json" with { type: "json" };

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
 import Invitations from "./app/maintenance/invitations/page";
 import {MaintenanceSessionContext} from "./app/maintenance-auth-ui";
 import {AccountPanel} from "./features/account/AccountPanel";
 import {useAccountSession} from "./features/account/useAccountSession";
 function LocalPanel(){return <AccountPanel accountSession={useAccountSession()}/>;}
 const {locale,messages,enabled,lan}=window.fixture;
 const request = (path, init = {}) => {
   const headers = new Headers(init.headers);
   if (init.method === "POST") headers.set("x-netgrid-csrf", "test");
   return fetch(path, {...init, headers});
 };
 createRoot(document.querySelector("main")).render(
 <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
 <div className="workspaceSurface"><section className="accountPanel">
 {lan ? <LocalPanel/> : <MaintenanceSessionContext.Provider value={{
   status: "authenticated", csrfToken: "test", accountAdmin: true, request,
   internet: enabled, capabilities: { mode: "invite_only", invitationMailEnabled: enabled }
 }}><Invitations/></MaintenanceSessionContext.Provider>}
 </section></div></IntlProvider>);
 `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "unmounted-language-navigation",
      setup(builder) {
        // The isolated invite fixture does not mount the Next locale picker.
        builder.onResolve({ filter: /^next\/navigation$/ }, () => ({
          path: "navigation",
          namespace: "invite-mail-fixture",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "invite-mail-fixture" },
          () => ({
            contents: "export const useRouter = () => ({refresh() {}});",
          }),
        );
      },
    },
  ],
});
for (const [locale, messages, width, enabled] of [
  [
    "de",
    { ...de, Maintenance: { ...de.Maintenance, ...deMaintenance } },
    980,
    true,
  ],
  [
    "de",
    { ...de, Maintenance: { ...de.Maintenance, ...deMaintenance } },
    880,
    false,
  ],
  [
    "fr",
    { ...fr, Maintenance: { ...fr.Maintenance, ...frMaintenance } },
    375,
    true,
  ],
  [
    "en",
    { ...en, Maintenance: { ...en.Maintenance, ...enMaintenance } },
    320,
    false,
  ],
] as const) {
  test(
    "invite by mail or link " + locale + " " + width,
    async ({ page }, info) => {
      await page.setViewportSize({ width, height: 930 });
      const t = messages.Account.panel;
      const token = "A".repeat(43);
      const endpoint = "/api/account/admin/invites";
      const mails: unknown[] = [];
      const invites: unknown[] = [];
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const site = enabled ? "https://netgrid.test" : "http://netgrid.test";
      await page.route(site + "/**", async (route) => {
        const req = route.request();
        const path = new URL(req.url()).pathname;
        if (path === "/maintenance/invitations")
          return route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><html data-netgrid-server-origin="${site}"><body><main class="app" data-theme="black" style="overflow:auto;height:100dvh;display:block"></main></body></html>`,
          });
        if (!enabled && path === "/api/account/access-policy")
          return route.fulfill({
            json: { mode: "invite_only", selfServiceEnabled: false },
          });
        if (!enabled && path === "/api/account/session")
          return route.fulfill({
            json: {
              account: {
                role: "admin",
                loginName: "kontrolle",
                displayName: "Kontrolle",
                accountId: "admin",
              },
              session: { sessionId: "test-session", authStrength: "password" },
              csrfToken: "test",
            },
          });
        if (path === endpoint && req.method() === "GET")
          return route.fulfill({ json: { invitations: invites } });
        if (
          req.headers()["x-netgrid-csrf"] !== "test" ||
          req.method() !== "POST"
        )
          return route.abort();
        if (path === endpoint) {
          expect(Object.keys(req.postDataJSON())).toEqual(["note"]);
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
      await page.goto(site + "/maintenance/invitations");
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale, messages, enabled, lan: false }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      await page.evaluate(() => {
        if (!window.isSecureContext) {
          document.execCommand = (command: string) => {
            const field = document.activeElement;
            if (command !== "copy" || !(field instanceof HTMLInputElement))
              return false;
            document.body.dataset.copied = field.value.slice(
              field.selectionStart!,
              field.selectionEnd!,
            );
            return true;
          };
          return;
        }
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (value: string) => {
              document.body.dataset.copied = value;
            },
          },
        });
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
        await expect(
          page.getByLabel(t.oneTimeLink, { exact: true }),
        ).toHaveValue(site + "/#invite=" + token);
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
        const sent = {
          inviteToken: token,
          email: "sample@example.org",
          locale,
        };
        expect(mails).toEqual([sent, sent]);
        expect(invites).toHaveLength(1);
      } else await expect(address).toHaveCount(0);
      await button(t.createInviteLink).click();
      await expect(page.locator(".accountIssuedLink")).toHaveCount(
        enabled ? 2 : 1,
      );
      const issued = page.locator(".accountIssuedLink").last();
      await expect(issued.getByLabel(t.inviteCode)).toHaveValue(token);
      await expect(issued.getByLabel(t.oneTimeLink)).toHaveValue(
        site + "/#invite=" + token,
      );
      await expect(
        issued.getByRole("button", { name: t.copyInviteCode }),
      ).toBeVisible();
      await expect(
        issued.getByRole("button", { name: t.copyInvitation }),
      ).toBeVisible();
      expect(
        await issued.evaluate((el) => el.scrollWidth - el.clientWidth),
      ).toBeLessThanOrEqual(1);
      if (!enabled)
        await page
          .locator(".invitationManager")
          .screenshot({ path: info.outputPath("lan-admin.png") });
      await issued.getByRole("button", { name: t.copyInviteCode }).click();
      await expect(page.locator("body")).toHaveAttribute("data-copied", token);
      await issued.getByRole("button", { name: t.copyInvitation }).click();
      await expect(page.locator("body")).toHaveAttribute(
        "data-copied",
        site + "/#invite=" + token,
      );
      expect(mails).toHaveLength(enabled ? 2 : 0);
      expect(errors).toEqual([]);
    },
  );
}

for (const viaLink of [true, false])
  test(
    "LAN registration after name collision via " + (viaLink ? "link" : "code"),
    async ({ page }, info) => {
      const token = "B".repeat(43);
      const t = de.Account.panel;
      const attempts: unknown[] = [];
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const site = "https://netgrid.test";
      const player = {
        account: {
          accountId: "player",
          loginName: "Robin2",
          displayName: "Roter Fuchs",
          role: "user",
        },
        session: { sessionId: "test-session", authStrength: "password" },
        csrfToken: "test",
      };
      let registered = false;
      await page.route(site + "/**", async (route) => {
        const req = route.request();
        const path = new URL(req.url()).pathname;
        if (path === "/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><body><main class="app" data-theme="black" style="overflow:auto;height:100dvh;display:block"></main></body></html>',
          });
        if (path === "/api/account/access-policy")
          return route.fulfill({
            json: { mode: "invite_only", selfServiceEnabled: false },
          });
        if (path === "/api/account/session")
          return registered
            ? route.fulfill({ json: player })
            : route.fulfill({ status: 401, json: {} });
        if (path === "/api/account/invites/" + token + "/accept") {
          attempts.push(req.postDataJSON());
          if (attempts.length === 1)
            return route.fulfill({
              status: 400,
              json: { error: { code: "login_name_unavailable" } },
            });
          registered = true;
          return route.fulfill({ json: player });
        }
        return route.fulfill({ status: 404, json: {} });
      });
      await page.goto(site + (viaLink ? "/#invite=" + token : "/"));
      await page.addStyleTag({ content: css });
      await page.addScriptTag({
        content:
          "window.fixture=" +
          JSON.stringify({ locale: "de", messages: de, lan: true }) +
          ";" +
          (await client).outputFiles[0]!.text,
      });
      const form = page
        .locator("form")
        .filter({ has: page.getByLabel(t.inviteCode) });
      if (!viaLink) {
        await page
          .locator("summary")
          .filter({ hasText: t.activateAccount })
          .click();
        await form.getByLabel(t.inviteCode).fill(token);
      }
      await expect(form.getByLabel(t.inviteCode)).toHaveValue(token);
      await expect(form.locator('input[type="email"]')).toHaveCount(0);
      const login = form.getByLabel(t.loginName, { exact: true });
      const display = form.getByLabel(t.displayName, { exact: true });
      const password = "Lokale Testpassphrase 2026";
      await login.fill("Robin");
      await expect(display).toHaveValue("Robin");
      await display.fill("Roter Fuchs");
      await form.getByLabel(t.newPassword, { exact: true }).fill(password);
      const again = form.getByLabel(t.repeatPassword);
      await again.fill("Abweichende Passphrase");
      const submit = form.getByRole("button", { name: t.activateAccount });
      await expect(submit).toBeDisabled();
      await again.fill(password);
      await submit.click();
      await expect(page.getByText(de.Account.session.loginTaken)).toBeVisible();
      await login.fill("Robin2");
      await expect(display).toHaveValue("Roter Fuchs");
      await form.screenshot({ path: info.outputPath("lan-registration.png") });
      await submit.click();
      await expect(
        page.getByRole("heading", { name: "Roter Fuchs", exact: true }),
      ).toBeVisible();
      expect(attempts).toMatchObject([
        { loginName: "Robin", displayName: "Roter Fuchs" },
        { loginName: "Robin2", displayName: "Roter Fuchs" },
      ]);
      expect(page.url()).toBe(site + "/");
      expect(errors).toEqual([]);
    },
  );

test("the normal game admin menu only links to the backend and issues reset codes", async ({
  page,
}) => {
  const t = de.Account.panel;
  const fetched: string[] = [];
  const token = "B".repeat(43);
  await page.route("https://netgrid.test/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    fetched.push(path);
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html data-netgrid-server-origin="https://netgrid.test"><main></main></html>',
      });
    if (path === "/api/account/access-policy")
      return route.fulfill({
        json: {
          mode: "invite_only",
          webUpdatesEnabled: true,
          betaAdmissionEnabled: true,
          invitationMailEnabled: true,
        },
      });
    if (path === "/api/account/session")
      return route.fulfill({
        json: {
          account: {
            role: "admin",
            loginName: "test-admin",
            displayName: "Administration Test",
            accountId: "admin",
          },
          session: { sessionId: "test-session", authStrength: "password" },
          csrfToken: "test",
        },
      });
    if (path === "/api/account/admin/resets") {
      expect(route.request().headers()["x-netgrid-csrf"]).toBe("test");
      expect(route.request().postDataJSON()).toEqual({
        loginName: "test-player",
      });
      return route.fulfill({ json: { resetToken: token } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("https://netgrid.test/");
  await page.addStyleTag({ content: css });
  await page.addScriptTag({
    content:
      "window.fixture=" +
      JSON.stringify({
        locale: "de",
        messages: de,
        enabled: true,
        lan: true,
      }) +
      ";" +
      (await client).outputFiles[0]!.text,
  });
  await page.getByText(t.administration, { exact: true }).click();
  await expect(page.getByRole("link", { name: t.backend })).toHaveAttribute(
    "href",
    "/maintenance/status",
  );
  await expect(page.getByLabel(t.inviteNote)).toHaveCount(0);
  await page.getByText(t.passwordReset, { exact: true }).click();
  await page.getByLabel(t.loginName, { exact: true }).fill("test-player");
  await page
    .getByRole("button", { name: t.createResetLink, exact: true })
    .click();
  await expect(page.getByLabel(t.oneTimeLink)).toHaveValue(
    "https://netgrid.test/#reset=" + token,
  );
  expect(
    fetched.filter((path) =>
      /admin\/(invites|web-update)|beta\/admin/.test(path),
    ),
  ).toEqual([]);
});
