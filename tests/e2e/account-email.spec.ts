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

const assets = new URL("../../scripts/linux/private-access/", import.meta.url);
const site = "https://netgrid.test";
const inviteToken = "T".repeat(43);
const verificationToken = "V".repeat(43);
const email = "player@example.org";
const password = "A synthetic long passphrase";
type EmailMode = "optional" | "required" | "off";
type AccountPost = { path: string; body: unknown };
type PrivateAccess = {
  posts: AccountPost[];
  open(
    mode: EmailMode,
    link: "invite" | "verify" | "recover",
    token: string,
  ): Promise<void>;
};

const accessTest = test.extend<{ access: PrivateAccess }>({
  access: async ({ page }, use) => {
    let emailMode: EmailMode = "optional";
    let activationAttempts = 0;
    const posts: AccountPost[] = [];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.route(site + "/**", (route) => {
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
          json: { mode: "invite_only", accountEmailMode: emailMode },
        });
      if (request.method() === "POST") {
        posts.push({ path, body: request.postDataJSON() });
        if (
          path === "/api/account/email/activate" &&
          activationAttempts++ === 0
        )
          return route.fulfill({
            status: 400,
            json: { error: { code: "login_name_unavailable" } },
          });
        return route.fulfill({ json: { accepted: true } });
      }
      return route.abort();
    });
    await use({
      posts,
      async open(mode, link, token) {
        emailMode = mode;
        await page.goto(site + "/account-access#" + link + "=" + token);
        await expect(page.locator("#submit")).toBeEnabled();
        // Mail-link tokens must be removed from the address before further actions.
        await expect(page).toHaveURL(site + "/account-access");
      },
    });
    expect(errors).toEqual([]);
  },
});

accessTest.describe("Private account access", () => {
  // Exercise the functional checks with English browser labels as well.
  accessTest.use({ locale: "en-US" });

  for (const mode of ["off", "optional"] as const) {
    accessTest(
      "accepts an invitation without email when email is " + mode,
      async ({ page, access }) => {
        await access.open(mode, "invite", inviteToken);
        const submit = page.locator("#submit");
        if (mode === "optional") {
          await expect(page.locator("#email")).toBeVisible();
          await expect(page.locator("#email")).toHaveJSProperty(
            "required",
            false,
          );
          await submit.click();
          expect(access.posts).toEqual([]);
        } else {
          await expect(page.locator('[data-mode="forgot"]')).toBeHidden();
        }
        await expect(page.locator("#email")).toBeHidden();
        await expect(page.locator("#login")).toBeVisible();
        await page.locator("#login").fill("Robin");
        await expect(page.locator("#displayName")).toHaveValue("Robin");
        await page.locator("#password").fill(password);
        await page.locator("#repeat").fill(password);
        await submit.click();
        await expect
          .poll(() => access.posts)
          .toEqual([
            {
              path: "/api/account/invites/" + inviteToken + "/accept",
              body: { loginName: "Robin", displayName: "Robin", password },
            },
          ]);
        // Successful activation returns to the sign-in form.
        await expect(page).toHaveURL(site + "/");
        await expect(page.locator("#password")).toHaveAttribute(
          "autocomplete",
          "current-password",
        );
        await expect(page.locator("#repeat")).toBeHidden();
      },
    );
  }

  for (const mode of ["optional", "required"] as const) {
    accessTest(
      "requests email verification when email is " + mode,
      async ({ page, access }) => {
        await access.open(mode, "invite", inviteToken);
        const submit = page.locator("#submit");
        const address = page.locator("#email");
        await expect(page.locator("#login")).toBeHidden();
        await expect(page.locator("#password")).toBeHidden();
        await expect(address).toBeVisible();
        await expect(address).toHaveJSProperty("required", mode === "required");
        if (mode === "optional") {
          await submit.click();
          await expect(page.locator("#login")).toBeVisible();
          await page.locator('[data-mode="verify"]').click();
          await expect(address).toBeVisible();
          await expect(page.locator("#login")).toBeHidden();
        } else {
          await submit.click();
          await expect(address).toBeFocused();
          await expect(address).not.toHaveJSProperty("validationMessage", "");
        }
        expect(access.posts).toEqual([]);
        await address.fill(email);
        await submit.click();
        const verification = {
          path: "/api/account/email/verify",
          body: { email, token: inviteToken },
        };
        await expect.poll(() => access.posts).toEqual([verification]);
        await expect(page.getByRole("status")).toHaveText(/\S/);
        await expect(submit).toBeEnabled();
        await expect(page.locator("#password")).toBeHidden();
        if (mode === "optional") {
          // Resending is a shared behavior and needs one complete check.
          await submit.click();
          await expect
            .poll(() => access.posts)
            .toEqual([verification, verification]);
        }
      },
    );
  }

  accessTest(
    "activates a verified address and preserves input after a rejected name",
    async ({ page, access }) => {
      await access.open("required", "verify", verificationToken);
      expect(access.posts).toEqual([]);
      await expect(page.locator("#email")).toBeHidden();
      await expect(page.locator("#login")).toBeVisible();
      await page.locator("#login").fill("Testname");
      await expect(page.locator("#displayName")).toHaveValue("Testname");
      await page.locator("#displayName").fill("Freier Name");
      await page.locator("#login").fill("Testname2");
      await expect(page.locator("#displayName")).toHaveValue("Freier Name");
      await page.locator("#password").fill(password);
      await page.locator("#repeat").fill(password);
      await page.locator("#submit").click();
      const activation = {
        path: "/api/account/email/activate",
        body: {
          token: verificationToken,
          loginName: "Testname2",
          displayName: "Freier Name",
          password,
        },
      };
      await expect.poll(() => access.posts).toEqual([activation]);
      await expect(page.getByRole("status")).toHaveText(/\S/);
      await expect(page.locator("#login")).toHaveValue("Testname2");
      await expect(page.locator("#displayName")).toHaveValue("Freier Name");
      await expect(page.locator("#password")).toHaveValue(password);
      await expect(page.locator("#submit")).toBeEnabled();
      await page.locator("#login").fill("Testname3");
      await page.locator("#submit").click();
      await expect
        .poll(() => access.posts)
        .toEqual([
          activation,
          {
            ...activation,
            body: { ...activation.body, loginName: "Testname3" },
          },
        ]);
      await expect(page).toHaveURL(site + "/");
      await expect(page.locator("#repeat")).toBeHidden();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    },
  );

  accessTest(
    "recovers a password and blocks mismatched confirmation without a request",
    async ({ page, access }) => {
      await access.open("optional", "invite", inviteToken);
      await page.locator('[data-mode="forgot"]').click();
      await expect(page.locator("#email")).toBeVisible();
      await expect(page.locator("#password")).toBeHidden();
      await page.locator("#email").fill(email);
      await page.locator("#submit").click();
      const recovery = {
        path: "/api/account/email/forgot",
        body: { email },
      };
      await expect.poll(() => access.posts).toEqual([recovery]);
      await expect(page.getByRole("status")).toHaveText(/\S/);
      await expect(page.locator("#submit")).toBeEnabled();
      await access.open("optional", "recover", inviteToken);
      await expect(page.locator("#email")).toBeHidden();
      await expect(page.locator("#login")).toBeHidden();
      await expect(page.locator("#password")).toBeVisible();
      await page.locator("#password").fill(password);
      await page.locator("#repeat").fill("something else");
      await page.locator("#submit").click();
      await expect(page.getByRole("status")).toHaveText(/\S/);
      expect(access.posts).toEqual([recovery]);
      await expect(page.locator("#repeat")).toBeVisible();
      await page.locator("#repeat").fill(password);
      await page.locator("#submit").click();
      await expect
        .poll(() => access.posts)
        .toEqual([
          recovery,
          {
            path: "/api/account/resets/accept",
            body: { token: inviteToken, newPassword: password },
          },
        ]);
      await expect(page.locator("#login")).toBeVisible();
      await expect(page.locator("#password")).toHaveAttribute(
        "autocomplete",
        "current-password",
      );
      await expect(page.locator("#repeat")).toBeHidden();
      await expect(page.getByRole("status")).toHaveText(/\S/);
    },
  );
});
