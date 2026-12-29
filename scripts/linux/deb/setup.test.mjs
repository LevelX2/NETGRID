import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  mailFrom,
  nameFrom,
  originFrom,
  passwordFrom,
  portFrom,
  publishOnce,
  prepareSetupGameAssets,
  settingsFrom,
  templateFor,
} from "./setup.mjs";

test("strict input and Unicode account labels", () => {
  assert.equal(
    originFrom(" HTTPS://Spiel.Example.Org/ "),
    "https://spiel.example.org",
  );
  for (const invalid of [
    "localhost",
    "http://host.example",
    "x.example:8443",
    "x.example/a",
    "p@x.example",
    "x.example?foo",
    "*.example",
    "1.2.3.4",
    "x.example;\nserver{}",
    "x..example",
  ])
    assert.throws(() => originFrom(invalid));
  assert.equal(portFrom("19124"), 19124);
  for (const invalid of [80, 65536, "0xCAFE", "19000.5"])
    assert.throws(() => portFrom(invalid));
  assert.throws(() => settingsFrom("x.example", 19124, 19124));
  assert.equal(nameFrom("  Jörg_2  ", true), "Jörg_2");
  assert.equal(nameFrom("Jo\u0308rg2", false), "Jörg2");
  assert.equal(nameFrom("ProbeSpieler", false), "ProbeSpieler");
  for (const invalid of [
    "Probe Admin",
    "1Test",
    "A",
    "A\u115f",
    "Abcdefghijklm",
    " Hi ",
  ])
    assert.throws(() => nameFrom(invalid, false));
  assert.throws(() => nameFrom("x y", true));
  assert.throws(() => nameFrom("a\x01", false));
  assert.throws(() => passwordFrom("one", "two", "admin"));
  assert.throws(() =>
    passwordFrom("123456789012345", "123456789012346", "admin"),
  );
  assert.equal(
    passwordFrom("synthetic 59b!-A9", "synthetic 59b!-A9", "admin"),
    "synthetic 59b!-A9",
  );
});

test("mail settings match the server's rules and survive systemd quoting", async () => {
  const input = {
    host: " mail.example.org ",
    port: 587,
    from: "spiel@example.org",
    login: "",
    password: "",
  };
  assert.equal(
    mailFrom(input),
    [
      'NETGRID_ACCOUNT_EMAIL="optional"',
      'NETGRID_SMTP_HOST="mail.example.org"',
      'NETGRID_SMTP_PORT="587"',
      'NETGRID_SMTP_FROM="spiel@example.org"',
      "",
    ].join("\n"),
  );
  const secret = mailFrom({
    ...input,
    login: "spiel",
    password: "a\"b\\c$d`e #f'g",
  });
  assert.ok(
    secret.endsWith('NETGRID_SMTP_PASSWORD="a\\"b\\\\c\\$d\\`e #f\'g"\n'),
  );
  for (const change of [
    { host: "mail.example.org/x" },
    { host: "a b" },
    { port: 0 },
    { port: "587x" },
    { from: "spiel" },
    { from: "a@example.org,b@example.org" },
    { from: "Spiel <spiel@example.org>" },
    { login: "spiel" },
    { password: "only" },
    { login: "spiel", password: "zwei\nZeilen" },
  ])
    assert.throws(() => mailFrom({ ...input, ...change }), {
      name: "Error",
    });
  const unit = await readFile(
    new URL("netgrid-package-server.service", import.meta.url),
    "utf8",
  );
  assert.match(unit, /^EnvironmentFile=-\/etc\/netgrid-server\/mail\.env$/m);
});

test("persistent secrets survive retry, abort and competing writes", async () => {
  const temp = await mkdtemp(join(tmpdir(), "netgrid-setup-unit-"));
  try {
    const file = join(temp, "config.json");
    const a = settingsFrom("x.example", 19124, 19125);
    const b = settingsFrom("x.example", 19124, 19125);
    assert.notEqual(a.salt, b.salt);
    assert.match(a.salt, /^[a-f0-9]{64}$/);
    const protectedValue = JSON.stringify(a);
    assert.equal(await publishOnce(file, protectedValue), true);
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    assert.equal(await publishOnce(file, protectedValue), false);
    await assert.rejects(() => publishOnce(file, JSON.stringify(b)));
    assert.equal(await readFile(file, "utf8"), protectedValue);
    const other = join(temp, "other");
    const result = await Promise.allSettled([
      publishOnce(other, "one"),
      publishOnce(other, "two"),
    ]);
    assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
    const foreign = join(temp, "foreign");
    await writeFile(foreign, "preserve");
    await symlink(foreign, join(temp, "linked"));
    await assert.rejects(() => publishOnce(join(temp, "linked"), "new"));
    assert.equal(await readFile(foreign, "utf8"), "preserve");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test("nginx preserves the proxy contract, without fixed domains or unauthenticated maintenance", async () => {
  const template = await readFile(
    new URL("proxy-template.conf", import.meta.url),
    "utf8",
  );
  const config = templateFor(
    template,
    settingsFrom("test.example", 28001, 28002),
    "/tmp/test.crt",
    "/tmp/test.key",
  );
  assert.match(
    config,
    /~\^\/api\/decks\/\(formats\|library\|snapshots\|strategy-profile\|templates\|validate\).*28001/,
  );
  assert.match(
    config,
    /location = \/health \{\s*(?:#[^\r\n]*\r?\n\s*)*auth_request \/_netgrid_admin;/,
  );
  assert.match(config, /proxy_set_header Upgrade \$netgrid_pkg_ws_upgrade/);
  assert.match(
    config,
    /location \/ \{\s*(?:#[^\r\n]*\r?\n\s*)*auth_request \/_netgrid_session;/,
  );
  assert.match(config, /proxy_set_header X-Forwarded-For \$remote_addr/);
  assert.doesNotMatch(config, /gzip_types [^;]*application\/json/);
  // The package shares port 443 with foreign virtual hosts. On older nginx
  // versions an http2 listener would switch the protocol for them as well.
  assert.doesNotMatch(config, /http2/);
  assert.doesNotMatch(
    config,
    /netgrid-game\.de|contaboserver|@[A-Z]+@|_netgrid_update/,
  );
  assert.throws(() =>
    templateFor(
      template,
      settingsFrom("test.example", 28001, 28002),
      "/tmp/a;include",
      "/tmp/test.key",
    ),
  );
});

test("terminal locale precedence, variants and interactive language choice", async () => {
  const { terminalLocale, chooseLocale, askSetupLocale, setupText } =
    await import("./setup-locale.mjs");
  const matrix = [
    [{ LANG: "en_GB.UTF-8" }, "en"],
    [{ LANG: "fr_CA.UTF-8" }, "fr"],
    [{ LANG: "de_AT.UTF-8" }, "de"],
    [{ LANG: "en_GB", LC_MESSAGES: "fr-FR" }, "fr"],
    [{ LANG: "de", LC_MESSAGES: "fr-FR", LC_ALL: "en_US" }, "en"],
    [{ LANG: "fr-CA", LANGUAGE: "es:en_GB:de" }, "en"],
    [{ LANG: "fr-CA", LC_ALL: "C.UTF-8", LANGUAGE: "en" }, "de"],
    [{ LANG: "POSIX", LANGUAGE: "fr" }, "de"],
    [{ LANG: "es_MX.UTF-8" }, "de"],
    [{}, "de"],
  ];
  for (const [env, expected] of matrix)
    assert.equal(terminalLocale(env), expected);
  for (const [choice, locale] of [
    ["1", "de"],
    ["2", "en"],
    ["3", "fr"],
  ])
    assert.equal(chooseLocale(choice, "de"), locale);
  assert.equal(chooseLocale("", "fr"), "fr");
  const answers = ["bad", "3"];
  const notices = [];
  assert.equal(
    await askSetupLocale(
      async (prompt) => {
        assert.match(prompt, /Deutsch .* English .* Français \[en\]/u);
        return answers.shift();
      },
      "en",
      (message) => notices.push(message),
    ),
    "fr",
  );
  assert.deepEqual(notices, [setupText("en", "languageError")]);
});

test("setup messages are complete with identical positional arguments", async () => {
  const { setupMessages, setupText } = await import("./setup-locale.mjs");
  const source = await readFile(new URL("setup.mjs", import.meta.url), "utf8");
  for (const [, key] of source.matchAll(/\bt\("([^"]+)"/g))
    assert.ok(Object.hasOwn(setupMessages, key), key);
  for (const [key, values] of Object.entries(setupMessages)) {
    assert.equal(values.length, 3, key);
    assert.ok(
      values.every((value) => value.trim()),
      key,
    );
    const slots = (value) =>
      [...new Set(value.match(/\{[0-9]+\}/g) ?? [])].sort();
    for (const other of values.slice(1))
      assert.deepEqual(slots(other), slots(values[0]), key);
  }
  assert.match(setupText("fr", "occupiedPort", 19125), /19125/);
});

test("setup points to the localized administration controls in the game", async () => {
  const { setupText } = await import("./setup-locale.mjs");
  for (const locale of ["de", "en", "fr"]) {
    const catalog = new URL(
      `../../../apps/web/messages/${locale}.json`,
      import.meta.url,
    );
    const { AppShell, Account } = JSON.parse(await readFile(catalog, "utf8"));
    const path = [
      AppShell.navigation.profile,
      Account.panel.administration,
      Account.panel.backend,
    ].join(" → ");
    assert.ok(
      setupText(locale, "success", "https://game.example").includes(path),
      path,
    );
  }
});

test("HTTPS verifies a stable account-access page without depending on its title", async () => {
  const { isAccountAccessPage } = await import("./setup.mjs");
  for (const title of ["Anmeldung", "Sign in", "Connexion"])
    assert.equal(
      isAccountAccessPage(
        `<html data-netgrid-page="account-access"><title>${title}</title><script src="/access.js"></script>`,
      ),
      true,
    );
  assert.equal(
    isAccountAccessPage("<title>NETGRID · Anmeldung</title>"),
    false,
  );
  assert.equal(
    isAccountAccessPage('<script src="/access.js"></script>'),
    false,
  );
});

test("Debian setup image preparation uses the service identity and stops on failure", async () => {
  const expected = {
    releaseDir: "/synthetic/release",
    cache: "/synthetic/cache",
    uid: 501,
    gid: 502,
  };
  let calls = 0;
  assert.equal(
    await prepareSetupGameAssets({
      ...expected,
      prepare: async (arg) => {
        calls++;
        assert.deepEqual(arg, expected);
        return "verified";
      },
    }),
    "verified",
  );
  assert.equal(calls, 1);
  await assert.rejects(
    prepareSetupGameAssets({
      ...expected,
      uid: 0,
      prepare: async () => {
        calls++;
      },
    }),
  );
  assert.equal(calls, 1);
  await assert.rejects(
    prepareSetupGameAssets({
      ...expected,
      prepare: async () => {
        throw Error("private path secret");
      },
    }),
    (err) => !err.message.includes("private path secret"),
  );
});
