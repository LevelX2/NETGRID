import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { test } from "node:test";
import { chromium } from "@playwright/test";

const directory = new URL("./", import.meta.url);
const html = await readFile(new URL("_netgrid_login.html", directory), "utf8");
const js = await readFile(new URL("access.js", directory), "utf8");
const css = await readFile(new URL("access.css", directory), "utf8");

test("all login-page text keys exist and all messages have three translations", () => {
  const block = /^const messages = (\{[\s\S]*?^\});/m.exec(js)?.[1];
  assert.ok(block);
  const keys = new Map(
    [...block.matchAll(/^  (\w+):\s*(\[[\s\S]*?\]),/gm)].map(
      ([, key, array]) => [
        key,
        [...array.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(([, value]) => value),
      ],
    ),
  );
  for (const [key, entries] of keys) {
    assert.equal(entries.length, 3, key);
    assert.ok(
      entries.every((entry) => entry.trim()),
      key,
    );
  }
  for (const [, key] of html.matchAll(/data-text="(\w+)"/g))
    assert.ok(keys.has(key), key);
  for (const [, key] of js
    .slice(block.length)
    .matchAll(/(?:\bt|\bsetStatus)\("(\w+)"/g))
    assert.ok(keys.has(key), key);
});

test("muted Chromium: locale, persistence, real form and synthetic account responses", async (t) => {
  let policy = "optional";
  let selfRegistrationOpen = false;
  let status = 200;
  let errorCode;
  const calls = [];
  const csp =
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'";
  const server = createServer(async (req, res) => {
    const target = new URL(req.url, "http://127.0.0.1").pathname;
    if (target === "/play") {
      const language =
        req.headers.cookie?.match(
          /(?:^|; )netgrid\.locale=(de|en|fr)(?:;|$)/,
        )?.[1] ?? "de";
      res
        .writeHead(200, { "content-type": "text/html; charset=utf-8" })
        .end(
          `<!doctype html><html lang="${language}"><title>Synthetic destination</title><p>Game fixture</p></html>`,
        );
    } else if (target === "/" || target === "/account-access") {
      res
        .writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-security-policy": csp,
        })
        .end(html);
    } else if (target === "/access.js" || target === "/access.css") {
      res
        .writeHead(200, {
          "content-type": target.endsWith(".js")
            ? "application/javascript"
            : "text/css",
        })
        .end(target.endsWith(".js") ? js : css);
    } else if (
      req.method === "GET" &&
      target === "/api/account/access-policy"
    ) {
      res
        .writeHead(policy === "broken" ? 503 : 200, {
          "content-type": "application/json",
        })
        .end(
          JSON.stringify({ accountEmailMode: policy, selfRegistrationOpen }),
        );
    } else if (req.method === "POST" && target.startsWith("/api/account/")) {
      let body = "";
      for await (const chunk of req) body += chunk;
      calls.push({
        target,
        data: JSON.parse(body),
        cookie: req.headers.cookie,
      });
      res
        .writeHead(status, { "content-type": "application/json" })
        .end(JSON.stringify(errorCode ? { error: { code: errorCode } } : {}));
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const browser = await chromium.launch({
    ...(process.env.NETGRID_ACCESS_CHROMIUM
      ? { executablePath: process.env.NETGRID_ACCESS_CHROMIUM }
      : {}),
    args: ["--mute-audio"],
  });
  t.after(() => browser.close());
  const pin = "A".repeat(43);
  const fill = (page, id, value) => page.locator("#" + id).fill(value);
  const heading = (page) => page.locator("h1").textContent();
  const localeMatrix = [
    ["de-AT", "de", "Anmelden"],
    ["en-CA", "en", "Sign in"],
    ["fr-CA", "fr", "Se connecter"],
    ["es-MX", "de", "Anmelden"],
  ];
  for (const [regional, locale, title] of localeMatrix) {
    const ctx = await browser.newContext({ locale: regional });
    const page = await ctx.newPage();
    await page.goto(origin);
    await page.locator("#submit:enabled").waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
    assert.equal(await heading(page), title);
    assert.equal(
      (await ctx.cookies()).find((c) => c.name === "netgrid.locale")?.value,
      locale,
    );
    await ctx.close();
  }
  const ctx = await browser.newContext({ locale: "fr-FR" });
  const page = await ctx.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error));
  await page.goto(origin + "/account-access");
  await page.locator("#submit:enabled").waitFor();
  await fill(page, "login", "local-test");
  await fill(page, "password", "synthetic browser passphrase");
  await page
    .getByRole("combobox", { name: "Langue de l’interface" })
    .selectOption("en");
  assert.equal(await page.locator("#login").inputValue(), "local-test");
  assert.equal(
    await page.locator("#password").inputValue(),
    "synthetic browser passphrase",
  );
  status = 401;
  await page.locator("#submit").click();
  await page
    .getByText("Incorrect username or password.", { exact: true })
    .waitFor();
  await page.locator("#language").selectOption("de");
  await page
    .getByText("Anmeldename oder Passwort stimmt nicht.", { exact: true })
    .waitFor();
  await page.reload();
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await heading(page), "Anmelden");
  assert.match(calls.at(-1).cookie, /netgrid\.locale=en/);
  assert.equal(await page.locator("#password").inputValue(), "");
  await page.goto(origin + "/play");
  assert.equal(await page.locator("html").getAttribute("lang"), "de");
  status = 200;
  await page.goto(origin + "/account-access#invite=" + pin);
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await page.locator("#code").inputValue(), pin);
  assert.equal(new URL(page.url()).hash, "");
  await page.locator("#language").selectOption("fr");
  assert.equal(await heading(page), "Accepter l’invitation");
  await fill(page, "email", "not-an-email");
  await page.locator("#submit").click();
  assert.equal(
    await page.locator("#email").evaluate((el) => el.validationMessage),
    "Saisissez une adresse e-mail valide.",
  );
  await page.locator("#language").selectOption("en");
  assert.equal(await page.locator("#email").inputValue(), "not-an-email");
  assert.equal(
    await page.locator("#email").evaluate((el) => el.validationMessage),
    "Enter a valid email address.",
  );
  await fill(page, "email", "");
  await page.getByRole("button", { name: "Continue without email" }).click();
  await fill(page, "login", "new-local-user");
  await fill(page, "password", "synthetic browser passphrase");
  await fill(page, "repeat", "another synthetic phrase");
  await page.locator("#submit").click();
  await page
    .getByText("The passwords do not match.", { exact: true })
    .waitFor();
  await fill(page, "repeat", "synthetic browser passphrase");
  status = 400;
  errorCode = "login_name_unavailable";
  await page.locator("#submit").click();
  await page
    .getByText(
      "That username is taken. Choose another one. Your code remains valid.",
      { exact: true },
    )
    .waitFor();
  await page.locator("#language").selectOption("fr");
  assert.equal(await page.locator("#code").inputValue(), pin);
  assert.equal(await page.locator("#login").inputValue(), "new-local-user");
  assert.equal(
    await page.locator("#repeat").inputValue(),
    "synthetic browser passphrase",
  );
  assert.match(await page.locator("#status").textContent(), /déjà pris/);
  errorCode = undefined;
  status = 200;
  await page.goto(origin + "/account-access#invite=" + pin);
  await page.locator("#submit:enabled").waitFor();
  await fill(page, "email", "synthetic@example.test");
  await page.locator("#submit").click();
  await page.getByRole("button", { name: "Renvoyer le lien" }).waitFor();
  await page.locator("#language").selectOption("de");
  assert.equal(
    await page.locator("#submit").textContent(),
    "Link erneut senden",
  );
  assert.equal(
    await page.locator("#email").inputValue(),
    "synthetic@example.test",
  );
  assert.equal(calls.at(-1).target, "/api/account/email/verify");
  await page.goto(origin + "/account-access#recover=" + pin);
  await page.locator("#submit:enabled").waitFor();
  await fill(page, "password", "synthetic new passphrase");
  await fill(page, "repeat", "synthetic new passphrase");
  await page.locator("#submit").click();
  await page
    .getByText("Passwort geändert. Du kannst dich jetzt anmelden.", {
      exact: true,
    })
    .waitFor();
  assert.equal(calls.at(-1).target, "/api/account/resets/accept");
  await page.locator("#language").selectOption("en");
  assert.equal(
    await page.locator("#status").textContent(),
    "Password changed. You can now sign in.",
  );
  const register = page.locator('[data-mode="register"]');
  assert.equal(await register.isVisible(), false);
  selfRegistrationOpen = true;
  await page.goto(origin + "/account-access");
  await register.click();
  assert.equal(await heading(page), "Register");
  assert.equal(await page.locator("#code").isVisible(), false);
  assert.equal(await page.locator("#email").isVisible(), false);
  assert.match(await page.locator("#recoveryHint").innerText(), /Security/);
  await fill(page, "login", "Nova");
  assert.equal(await page.locator("#displayName").inputValue(), "Nova");
  await fill(page, "password", "synthetic player passphrase");
  await fill(page, "repeat", "synthetic player passphrase");
  status = 400;
  errorCode = "login_name_unavailable";
  await page.locator("#submit").click();
  await page.getByText("That username is taken.", { exact: true }).waitFor();
  assert.equal(calls.at(-1).target, "/api/account/register");
  assert.deepEqual(calls.at(-1).data, {
    loginName: "Nova",
    displayName: "Nova",
    password: "synthetic player passphrase",
  });
  await page.locator("#language").selectOption("fr");
  assert.equal(await heading(page), "S’inscrire");
  status = 409;
  errorCode = "beta_registration_closed";
  await page.locator("#submit").click();
  await page.getByText("Les inscriptions sont actuellement fermées.").waitFor();
  await page.locator("#language").selectOption("de");
  assert.equal(await heading(page), "Registrieren");
  status = 201;
  errorCode = undefined;
  await page.locator("#submit").click();
  await page.waitForURL(origin + "/");
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await heading(page), "Anmelden");
  policy = "required";
  await page.reload();
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await register.isVisible(), false);
  await page.locator("#language").selectOption("en");
  policy = "broken";
  await page.reload();
  await page
    .getByText(
      "Account access could not load. Reopen the link or reload the page.",
      { exact: true },
    )
    .waitFor();
  await page.locator("#language").selectOption("fr");
  assert.match(
    await page.locator("#status").textContent(),
    /Impossible de charger/,
  );
  assert.deepEqual(runtimeErrors, []);
  await ctx.close();
});
