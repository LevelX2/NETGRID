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
  nameFrom,
  originFrom,
  passwordFrom,
  portFrom,
  publishOnce,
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
  assert.equal(nameFrom("Jörg · Admin", false), "Jörg · Admin");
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
    /location = \/health \{\s+auth_request \/_netgrid_admin;/,
  );
  assert.match(config, /proxy_set_header Upgrade \$netgrid_pkg_ws_upgrade/);
  assert.match(config, /location \/ \{\s+auth_request \/_netgrid_session;/);
  assert.match(config, /proxy_set_header X-Forwarded-For \$remote_addr/);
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
