import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import de from "../../apps/web/messages/de.json" with { type: "json" };

test("existing players can confirm an address in their own session", async ({
  page,
}) => {
  const bundle = await build({
    stdin: {
      loader: "tsx",
      resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
      contents: `
    import {createRoot} from "react-dom/client";
    import {IntlProvider} from "use-intl/react";
    import {AccountEmailForm} from "./features/account/AccountEmailForm";
    createRoot(document.querySelector("main")).render(<IntlProvider locale="de" messages={window.messages} timeZone="Europe/Berlin">
    <AccountEmailForm csrfToken="synthetic"/></IntlProvider>);`,
    },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const calls: unknown[] = [];
  await page.route("https://netgrid.test/**", (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<html data-netgrid-server-origin="https://netgrid.test"><main></main></html>',
      });
    if (path === "/api/account/email/status")
      return route.fulfill({ json: { verified: false } });
    calls.push([path, req.headers()["x-netgrid-csrf"], req.postDataJSON()]);
    return route.fulfill({
      json: path.endsWith("/confirm") ? { verified: true } : { accepted: true },
    });
  });
  await page.goto("https://netgrid.test/");
  await page.addScriptTag({
    content:
      "window.messages=" +
      JSON.stringify(de) +
      ";" +
      bundle.outputFiles[0]!.text,
  });
  const t = de.Account.panel;
  await page.getByLabel(t.emailAddress).fill("mail@example.org");
  await page.getByLabel(t.currentPassword).fill("synthetic passphrase");
  await page.getByText(t.emailSend).click();
  await page.getByLabel(t.emailCode).fill("00234567");
  await page.getByText(t.emailConfirm).click();
  await expect(page.getByRole("status")).toHaveText(t.emailVerified);
  expect(calls).toEqual([
    [
      "/api/account/email/bind",
      "synthetic",
      { email: "mail@example.org", password: "synthetic passphrase" },
    ],
    ["/api/account/email/confirm", "synthetic", { token: "00234567" }],
  ]);
});

// The standalone login page chooses its language from the browser.
test.use({ locale: "de-DE" });

const assets = new URL("../../scripts/linux/private-access/", import.meta.url);

for (const mode of ["optional", "required", "off"]) {
  test("private login with account mail " + mode, async ({ page }) => {
    const site = "https://netgrid.test";
    const token = "T".repeat(43);
    const proof = "V".repeat(43);
    const email = "player@example.org";
    const password = "A synthetic long passphrase";
    const posts: { path: string; body: unknown }[] = [];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route("**/*", (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === "/" || path === "/account-access")
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: readFileSync(new URL("_netgrid_login.html", assets)),
        });
      if (path === "/access.js" || path === "/access.css")
        return route.fulfill({
          contentType: path.endsWith(".js")
            ? "application/javascript"
            : "text/css",
          body: readFileSync(new URL(path.slice(1), assets)),
        });
      if (path === "/api/account/access-policy")
        return route.fulfill({
          json: { mode: "invite_only", accountEmailMode: mode },
        });
      if (request.method() === "POST") {
        posts.push({ path, body: request.postDataJSON() });
        return route.fulfill(
          path.endsWith("activate")
            ? {
                status: 400,
                json: { error: { code: "login_name_unavailable" } },
              }
            : { json: { accepted: true } },
        );
      }
      return route.abort();
    });
    await page.goto(site + "/#invite=" + token);
    const submit = page.locator("#submit");
    await expect(submit).toBeEnabled();
    expect(page.url()).toBe(site + "/");
    if (mode === "off") {
      await expect(page.getByText("Passwort vergessen?")).toBeHidden();
      await expect(page.locator("#email")).toBeHidden();
      await expect(page.locator("#login")).toBeVisible();
      await expect(submit).toHaveText("Konto aktivieren");
      await page.locator("#login").fill("Webspieler");
      await expect(page.locator("#displayName")).toHaveValue("Webspieler");
      return;
    }
    if (mode === "optional") {
      await expect(submit).toHaveText("Ohne E-Mail weiter");
      await expect(page.getByLabel("E-Mail-Adresse (optional)")).toBeVisible();
      await submit.click();
      await expect(page.locator("#login")).toBeVisible();
      expect(posts).toHaveLength(0);
      await page.getByText("Doch mit E-Mail registrieren").click();
    } else {
      await expect(page.locator("#email")).toHaveJSProperty("required", true);
      await submit.click();
      expect(posts).toHaveLength(0);
    }
    await expect(page.locator("#password")).toBeHidden();
    await page.locator("#email").fill(email);
    await submit.click();
    await expect(submit).toHaveText("Link erneut senden");
    expect(posts.pop()).toEqual({
      path: "/api/account/email/verify",
      body: { email, token },
    });
    await page.goto(site + "/account-access#verify=" + proof);
    await expect(page.locator("#title")).toHaveText("Spielerkonto anlegen");
    expect(page.url()).toBe(site + "/account-access");
    expect(posts).toHaveLength(0);
    await page.locator("#login").fill("Testname");
    await expect(page.locator("#displayName")).toHaveValue("Testname");
    await page.locator("#displayName").fill("Freier Name");
    await page.locator("#login").fill("Testname2");
    await expect(page.locator("#displayName")).toHaveValue("Freier Name");
    await page.locator("#password").fill(password);
    await page.locator("#repeat").fill(password);
    await submit.click();
    await expect(page.getByRole("status")).toContainText("vergeben");
    expect(posts.pop()).toEqual({
      path: "/api/account/email/activate",
      body: {
        token: proof,
        loginName: "Testname2",
        displayName: "Freier Name",
        password,
      },
    });
    await page.getByRole("button", { name: "Passwort vergessen?" }).click();
    await page.locator("#email").fill(email);
    await submit.click();
    await expect(page.getByRole("status")).toContainText("Wenn die Adresse");
    expect(posts.pop()).toEqual({
      path: "/api/account/email/forgot",
      body: { email },
    });
    await page.goto(site + "/account-access#recover=" + token);
    await expect(page.locator("#title")).toHaveText("Neues Passwort festlegen");
    expect(page.url()).toBe(site + "/account-access");
    await page.locator("#password").fill(password);
    await page.locator("#repeat").fill("something else");
    await submit.click();
    await expect(page.getByRole("status")).toContainText("stimmen nicht");
    expect(posts).toHaveLength(0);
    await page.locator("#repeat").fill(password);
    await submit.click();
    await expect(page.getByRole("status")).toContainText("Passwort geändert");
    expect(posts.pop()).toEqual({
      path: "/api/account/resets/accept",
      body: { token, newPassword: password },
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    if (mode === "optional") {
      await page.goto(site + "/#invite=" + token);
      await expect(submit).toHaveText("Ohne E-Mail weiter");
      await submit.click();
      await page.locator("#login").fill("Robin");
      await page.locator("#password").fill(password);
      await page.locator("#repeat").fill(password);
      await submit.click();
      await expect.poll(() => posts.length).toBe(1);
      expect(posts.pop()).toEqual({
        path: "/api/account/invites/" + token + "/accept",
        body: { loginName: "Robin", displayName: "Robin", password },
      });
    }
    expect(errors).toEqual([]);
  });
}
