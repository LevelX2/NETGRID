import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { test } from "node:test";
import { chromium, firefox } from "@playwright/test";

const directory = new URL("./", import.meta.url);
const updatesUrl = "https://github.com/LevelX2/NETGRID/wiki/Update-History";
const guideUrl =
  "https://boardgamegeek.com/thread/736406/guide-how-to-play-netrunner";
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
  for (const [, key] of html
    .replace(/<!--[\s\S]*?-->/g, "")
    .matchAll(/data-text="(\w+)"/g))
    assert.ok(keys.has(key), key);
  for (const [, key] of js
    .slice(block.length)
    .matchAll(/(?:\bt|\bsetStatus)\("(\w+)"/g))
    assert.ok(keys.has(key), key);
});

test("the login page describes the project like the web client", async () => {
  const block = /^const messages = (\{[\s\S]*?^\});/m.exec(js)[1];
  for (const [index, locale] of ["de", "en", "fr"].entries()) {
    const file = new URL(
      `../../../apps/web/messages/${locale}.json`,
      import.meta.url,
    );
    const { About } = JSON.parse(await readFile(file, "utf8"));
    for (const [key, text] of Object.entries(About)) {
      const name = "about" + key[0].toUpperCase() + key.slice(1);
      const entry = new RegExp(`^  ${name}: (\\[[\\s\\S]*?\\]),$`, "m").exec(
        block,
      );
      assert.ok(entry, name);
      const texts = [...entry[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)];
      assert.equal(texts[index][1], text, `${locale}.${key}`);
    }
  }
});

async function chooseLanguage(page, locale) {
  await page.locator("#language").click();
  await page.locator(`#languages [lang="${locale}"]`).click();
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  assert.equal(await page.locator("#languages").isVisible(), false);
}

for (const browserType of [firefox, chromium]) {
  test(`muted ${browserType.name()}: locale, persistence, real form and synthetic account responses`, (t) =>
    exerciseAccess(t, browserType));
}

async function exerciseAccess(t, browserType) {
  let policy = "optional";
  let releaseChannel = "beta";
  const artwork = [...html.matchAll(/content="(\/backgrounds\/[^"]+)"/g)].map(
    (match) => match[1],
  );
  const wordmark = /src="(\/brand\/[^"]+)"/.exec(html)[1];
  let selfRegistrationOpen = false;
  let legalPages;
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
    } else if (artwork.includes(target) || target === wordmark) {
      res
        .writeHead(200, {
          "content-type": "image/webp",
          "cache-control": "max-age=3600",
        })
        .end(
          await readFile(
            new URL("../../../apps/web/public" + target, directory),
          ),
        );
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
          JSON.stringify({
            accountEmailMode: policy,
            serverVersion: { productVersion: "1.0", buildNumber: "12345" },
            releaseChannel,
            selfRegistrationOpen,
            legalPages,
          }),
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
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const browser = await browserType.launch(
    browserType === firefox
      ? { firefoxUserPrefs: { "media.volume_scale": "0.0" } }
      : {
          ...(process.env.NETGRID_ACCESS_CHROMIUM
            ? { executablePath: process.env.NETGRID_ACCESS_CHROMIUM }
            : {}),
          args: ["--mute-audio"],
        },
  );
  t.after(() => browser.close());
  const pin = "A".repeat(43);
  const fill = (page, id, value) => page.locator("#" + id).fill(value);
  const heading = (page) => page.locator("h1").textContent();
  const cases = [
    ["de-AT", "de", "Anmelden", /NETGRID-Projekt auf GitHub/, [0], 0],
    ["en-CA", "en", "Sign in", /NETGRID project on GitHub/, [0x55555555], 1],
    [
      "fr-CA",
      "fr",
      "Se connecter",
      /Projet NETGRID sur GitHub/,
      [0xfffffffe],
      2,
    ],
    // The last 32-bit value falls outside the three equal ranges.
    [
      "es-MX",
      "de",
      "Anmelden",
      /NETGRID-Projekt auf GitHub/,
      [0xffffffff, 0x55555555],
      1,
    ],
  ];
  assert.equal(artwork.length, 3);
  for (const [
    regional,
    locale,
    title,
    projectLabel,
    draws,
    expectedImage,
  ] of cases) {
    const ctx = await browser.newContext({ locale: regional });
    const page = await ctx.newPage();
    const loads = [];
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.pathname.startsWith("/backgrounds/")) loads.push(url.pathname);
    });
    await page.addInitScript((values) => {
      const draw = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (a) => {
        if (!(a instanceof Uint32Array) || a.length !== 1) return draw(a);
        if (!values.length) throw Error("unexpected login image draw");
        return a.fill(values.shift());
      };
    }, draws);
    await page.goto(origin);
    await page.locator("#submit:enabled").waitFor();
    await page.waitForFunction(
      () =>
        getComputedStyle(document.body, "::before").backgroundImage !== "none",
    );
    assert.deepEqual(loads, [artwork[expectedImage]]);
    assert.equal(
      await page.locator("#version").innerText(),
      "V1.0 · Build 12345",
    );
    for (const [width, height] of [
      [390, 844],
      [568, 320],
    ]) {
      await page.setViewportSize({ width, height });
      const box = await page.locator("#submit").boundingBox();
      assert.ok(
        box && box.y >= 0 && box.y + box.height <= height,
        locale + " " + width,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
    }
    assert.equal(
      await page.locator("#channel").innerText(),
      locale === "fr" ? "Bêta" : "Beta",
    );
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
    assert.equal(await heading(page), title);
    const { BetaPlayerAccess, Settings } = JSON.parse(
      await readFile(
        new URL(`../../../apps/web/messages/${locale}.json`, directory),
        "utf8",
      ),
    );
    const guide = page.getByRole("link", {
      name: BetaPlayerAccess.playGuide,
      exact: true,
    });
    assert.ok(await guide.isVisible());
    assert.equal(await guide.getAttribute("href"), guideUrl);
    assert.equal(await guide.getAttribute("hreflang"), "en");
    assert.equal(await guide.getAttribute("target"), "_blank");
    assert.equal(await guide.getAttribute("rel"), "noopener noreferrer");
    const updates = page.locator(`footer a[href="${updatesUrl}"]`);
    assert.equal(await updates.count(), 1);
    assert.ok(await updates.isVisible());
    assert.equal(
      await updates.locator("[data-text]").textContent(),
      Settings.whatsNew,
    );
    assert.equal(await updates.getAttribute("hreflang"), "en");
    assert.equal(await updates.getAttribute("target"), "_blank");
    assert.equal(await updates.getAttribute("rel"), "noopener noreferrer");
    const project = page.getByRole("link", { name: projectLabel });
    assert.ok(await project.isVisible());
    assert.match(await project.textContent(), projectLabel);
    assert.equal(
      await project.getAttribute("href"),
      "https://github.com/LevelX2/NETGRID",
    );
    assert.equal(await project.getAttribute("rel"), "noopener noreferrer");
    await page.locator("#language svg").waitFor();
    assert.equal(
      await page.locator("#language").innerText(),
      { de: "Deutsch", en: "English", fr: "Français" }[locale],
    );
    await page.locator("#language").press("Enter");
    assert.equal(await page.locator("#languages svg:visible").count(), 3);
    await page
      .locator(`#languages [lang="${locale}"][aria-checked="true"]`)
      .waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#languages").isVisible(), false);
    assert.equal(
      (await ctx.cookies()).find((c) => c.name === "netgrid.locale")?.value,
      locale,
    );
    await ctx.close();
  }
  releaseChannel = "development";
  const ctx = await browser.newContext({ locale: "fr-FR" });
  const page = await ctx.newPage();
  const runtimeErrors = [];
  page.on("pageerror", (error) => runtimeErrors.push(error));
  await page.goto(origin + "/account-access");
  await page.locator("#submit:enabled").waitFor();
  assert.equal(
    await page.locator("#channel").innerText(),
    "Version de développement",
  );
  await fill(page, "login", "local-test");
  await ctx.route(guideUrl, (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Guide</p>" }),
  );
  const [guideTab] = await Promise.all([
    ctx.waitForEvent("page"),
    page.getByRole("link", { name: /Netrunner.*anglais/ }).click(),
  ]);
  await guideTab.waitForURL(guideUrl);
  assert.equal(await guideTab.evaluate(() => window.opener === null), true);
  assert.equal(await guideTab.evaluate(() => document.referrer), "");
  await guideTab.close();
  assert.equal(await page.locator("#login").inputValue(), "local-test");
  await fill(page, "password", "synthetic browser passphrase");
  await page
    .getByRole("button", { name: "Langue de l’interface – Français" })
    .press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator("#channel").innerText(), "Development build");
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
  await chooseLanguage(page, "de");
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
  await chooseLanguage(page, "fr");
  assert.equal(await heading(page), "Accepter l’invitation");
  await fill(page, "email", "not-an-email");
  await page.locator("#submit").click();
  assert.equal(
    await page.locator("#email").evaluate((el) => el.validationMessage),
    "Saisissez une adresse e-mail valide.",
  );
  await chooseLanguage(page, "en");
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
  await chooseLanguage(page, "fr");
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
  await chooseLanguage(page, "de");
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
  await chooseLanguage(page, "en");
  assert.equal(
    await page.locator("#status").textContent(),
    "Password changed. You can now sign in.",
  );
  const register = page.locator('[data-mode="register"]');
  assert.equal(await register.isVisible(), false);
  releaseChannel = null;
  selfRegistrationOpen = true;
  for (const [path, width] of [
    ["/", 390],
    ["/account-access", 1280],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + path);
    await page.locator("#submit:enabled").waitFor();
    assert.equal(await register.isVisible(), true);
    assert.equal(await register.innerText(), "Register");
    assert.equal(await page.locator("#channel").isVisible(), false);
    assert.equal(
      await page.locator("#version").innerText(),
      "V1.0 · Build 12345",
    );
    assert.equal(await page.locator('[data-mode="invite"]').isVisible(), true);
    assert.equal(await page.locator('[data-mode="forgot"]').isVisible(), true);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
  }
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
  await chooseLanguage(page, "fr");
  assert.equal(await heading(page), "S’inscrire");
  status = 409;
  errorCode = "beta_registration_closed";
  await page.locator("#submit").click();
  await page.getByText("Les inscriptions sont actuellement fermées.").waitFor();
  await chooseLanguage(page, "de");
  assert.equal(await heading(page), "Registrieren");
  status = 201;
  errorCode = undefined;
  await page.locator("#submit").click();
  await page.waitForURL(origin + "/");
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await heading(page), "Anmelden");
  policy = "required";
  legalPages = {
    imprint: "## Betreiber\nRin Beispiel\nMusterweg 1\n\n<b>Kontakt</b>",
    privacyDe: "",
    privacyEn: "",
    privacyFr: "",
    termsDe: "",
    termsEn: "",
    termsFr: "",
  };
  const infoButton = (name) => page.locator(`footer [data-info="${name}"]`);
  assert.equal(await infoButton("imprint").isVisible(), false);
  await page.reload();
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await infoButton("privacy").isVisible(), false);
  await infoButton("imprint").click();
  assert.equal(await page.locator("#infoTitle").textContent(), "Impressum");
  assert.equal(await page.locator("#infoBody h3").textContent(), "Betreiber");
  assert.deepEqual(await page.locator("#infoBody p").allTextContents(), [
    "Rin Beispiel\nMusterweg 1",
    "<b>Kontakt</b>",
  ]);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#info").isVisible(), false);
  // A missing language falls back to an existing one.
  legalPages = { ...legalPages, privacyDe: "Deutsch", privacyFr: "Français" };
  await page.reload();
  await page.locator("#submit:enabled").waitFor();
  for (const [language, text, lang] of [
    ["en", "Deutsch", "de"],
    ["fr", "Français", "fr"],
    ["de", "Deutsch", "de"],
  ]) {
    await chooseLanguage(page, language);
    await infoButton("privacy").click();
    assert.equal(await page.locator("#infoBody").textContent(), text);
    assert.equal(await page.locator("#infoBody").getAttribute("lang"), lang);
    await page.locator("#infoClose").click();
  }
  // Terms are linked in the footer and named wherever an account is created.
  assert.equal(await infoButton("terms").isVisible(), false);
  const acceptTerms = page.locator("#acceptTerms");
  legalPages = { ...legalPages, termsDe: "## Haftung\nBeispieltext" };
  for (const [language, text] of [
    ["en", "By creating your account, you accept the Terms of use."],
    [
      "fr",
      "En créant votre compte, vous acceptez les Conditions d’utilisation.",
    ],
    [
      "de",
      "Mit dem Anlegen des Kontos akzeptierst du die Nutzungsbedingungen.",
    ],
  ]) {
    await page.goto(origin + "/account-access");
    await page.locator("#submit:enabled").waitFor();
    assert.equal(await acceptTerms.isVisible(), false);
    assert.equal(await infoButton("terms").isVisible(), true);
    await page.goto(origin + "/#verify=" + "v".repeat(43));
    await page.locator("#submit:enabled").waitFor();
    await chooseLanguage(page, language);
    assert.equal(await acceptTerms.innerText(), text);
    await acceptTerms.locator("button").click();
    assert.equal(await page.locator("#infoBody h3").textContent(), "Haftung");
    assert.equal(await page.locator("#infoBody").getAttribute("lang"), "de");
    await page.locator("#infoClose").click();
  }
  await page.goto(origin + "/account-access");
  await page.locator("#submit:enabled").waitFor();
  await infoButton("about").click();
  assert.match(
    await page.locator("#aboutText").innerText(),
    /Richard Garfield/,
  );
  assert.equal(await page.locator("#infoBody").isVisible(), false);
  await page.locator("#infoClose").click();
  assert.equal(await page.locator("#info").isVisible(), false);
  await register.click();
  assert.equal(await heading(page), "Registrieren");
  assert.equal(await page.locator("#login").isVisible(), false);
  assert.equal(await page.locator("#password").isVisible(), false);
  assert.equal(await page.locator("#code").isVisible(), false);
  assert.match(
    await page.locator("#emailHint").innerText(),
    /Passwort zurücksetzen/,
  );
  const before = calls.length;
  await page.locator("#submit").click();
  assert.equal(calls.length, before, "an address is mandatory");
  await fill(page, "email", "nova@example.test");
  status = 409;
  errorCode = "beta_registration_closed";
  await page.locator("#submit").click();
  await page.getByText("Die Registrierung ist derzeit geschlossen.").waitFor();
  status = 202;
  errorCode = undefined;
  await page.locator("#submit").click();
  await page.getByRole("button", { name: "Link erneut senden" }).waitFor();
  assert.equal(calls.at(-1).target, "/api/account/email/verify");
  assert.deepEqual(calls.at(-1).data, { email: "nova@example.test" });
  selfRegistrationOpen = false;
  await page.reload();
  await page.locator("#submit:enabled").waitFor();
  assert.equal(await register.isVisible(), false);
  await chooseLanguage(page, "en");
  policy = "broken";
  await page.reload();
  await page
    .getByText(
      "Account access could not load. Reopen the link or reload the page.",
      { exact: true },
    )
    .waitFor();
  await chooseLanguage(page, "fr");
  assert.match(
    await page.locator("#status").textContent(),
    /Impossible de charger/,
  );
  assert.equal(await register.isVisible(), false);
  assert.deepEqual(runtimeErrors, []);
  await ctx.close();
}
