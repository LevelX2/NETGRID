import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { EventEmitter } from "node:events";
import { configuration, superviseChild } from "./runtime.mjs";

function simulateExit(role, request, code, signal = null, delivered = true) {
  const parent = new EventEmitter();
  const child = new EventEmitter();
  const forwarded = [];
  child.kill = (value) => {
    forwarded.push(value);
    return delivered;
  };
  superviseChild(role, child, parent);
  if (request) parent.emit(request);
  assert.deepEqual(forwarded, request ? [request] : []);
  assert.equal(parent.exitCode, undefined);
  child.emit("exit", code, signal);
  return parent.exitCode;
}

test("wertet den angeforderten Webstopp per SIGTERM als Erfolg", () => {
  assert.equal(simulateExit("web", "SIGTERM", 143), 0);
  assert.equal(simulateExit("web", "SIGTERM", null, "SIGTERM"), 0);
  assert.equal(simulateExit("web", "SIGTERM", 0), 0);
});

test("meldet 143 ohne zugestelltes SIGTERM an den Webclient als Fehler", () => {
  assert.equal(simulateExit("web", null, 143), 143);
  assert.equal(simulateExit("web", null, null, "SIGTERM"), 143);
  assert.equal(simulateExit("web", "SIGINT", 143), 143);
  assert.equal(simulateExit("web", "SIGTERM", 143, null, false), 143);
});

test("erhält andere Fehler beim Webstopp und den Status des Spielservers", () => {
  assert.equal(simulateExit("web", "SIGTERM", 2), 2);
  assert.equal(simulateExit("web", "SIGTERM", null, "SIGKILL"), 1);
  assert.equal(simulateExit("server", "SIGTERM", 143), 143);
  assert.equal(simulateExit("server", "SIGTERM", null, "SIGTERM"), 0);
});

const env = {
  NETGRID_WEB_BASE_URL: "https://netgrid.example",
  NETGRID_DATA_ROOT: path.resolve("isolated-data"),
  NETGRID_TOKEN_SALT: "a".repeat(32),
  NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD: "test-only",
  NETGRID_SERVER_PORT: "19125",
  PORT: "19124",
  NETGRID_ALLOWED_ORIGINS: "*",
  NETGRID_SERVER_HOST: "0.0.0.0",
  NETGRID_DEPLOYMENT_PROFILE: "local",
  NETGRID_MAINTENANCE_ENABLED: "true",
  NETGRID_SQLITE_STORAGE_PATH: "other.sqlite",
  NODE_OPTIONS: "--inspect",
};
test("isoliert Programm, Datenbank und private Origin vom Entwicklungsprofil", () => {
  const server = configuration("server", env);
  assert.equal(server.NETGRID_VPS_DECK_PERFORMANCE, "enabled");
  assert.equal(
    configuration("storage-admin", env).NETGRID_VPS_DECK_PERFORMANCE,
    "enabled",
  );
  assert.equal(
    configuration("web", env).NETGRID_VPS_DECK_PERFORMANCE,
    undefined,
  );
  assert.equal(server.NETGRID_DEPLOYMENT_PROFILE, "private_internet");
  assert.equal(server.NETGRID_RUNTIME_PROFILE, "release");
  assert.equal(server.NETGRID_ALLOWED_ORIGINS, env.NETGRID_WEB_BASE_URL);
  assert.equal(server.NETGRID_SERVER_BASE_URL, env.NETGRID_WEB_BASE_URL);
  assert.equal(server.NETGRID_SERVER_HOST, "127.0.0.1");
  assert.equal(server.NETGRID_MAINTENANCE_ENABLED, "true");
  assert.equal(
    server.NETGRID_MAINTENANCE_ALLOWED_ORIGINS,
    env.NETGRID_WEB_BASE_URL,
  );
  assert.equal(server.NETGRID_MAINTENANCE_TRUSTED_PROXY_ADDRESSES, "127.0.0.1");
  assert.equal(server.NETGRID_INITIAL_CLEANUP_RETENTION_DAYS, undefined);
  assert.equal(
    server.NETGRID_SQLITE_STORAGE_PATH,
    path.join(
      env.NETGRID_DATA_ROOT,
      "runtime",
      "multiplayer",
      "netgrid.sqlite",
    ),
  );
  assert.equal(server.NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD, undefined);
  assert.equal(server.NODE_OPTIONS, undefined);
});
test("reicht die KI-Workerzahl nur an den Spielserver weiter", () => {
  const options = { ...env, NETGRID_AI_WORKERS: "3" };
  assert.equal(configuration("server", env).NETGRID_AI_WORKERS, undefined);
  assert.equal(configuration("server", options).NETGRID_AI_WORKERS, "3");
  for (const role of ["web", "storage-admin", "account-auth"]) {
    assert.equal(configuration(role, options).NETGRID_AI_WORKERS, undefined);
  }
});
test("aktiviert die Terminplanung nur für die vorgesehene Linux-Datenbank", () => {
  const config = { ...env, NETGRID_WEB_UPDATES: "enabled" };
  assert.throws(
    () => configuration("server", config),
    /linux_update_data_root_invalid/,
  );
  assert.equal(configuration("web", config).NETGRID_WEB_UPDATES, undefined);
  assert.equal(configuration("server", env).NETGRID_WEB_UPDATES, undefined);
  if (process.platform === "linux")
    assert.equal(
      configuration("server", {
        ...config,
        NETGRID_DATA_ROOT: "/var/lib/netgrid",
      }).NETGRID_WEB_UPDATES,
      "enabled",
    );
});
test("reicht die Update-Konfiguration ausschließlich an den aktivierten Spielserver weiter", () => {
  const options = {
    ...env,
    NETGRID_DATA_ROOT: "/var/lib/netgrid",
    NETGRID_WEB_UPDATES: "enabled",
    NETGRID_UPDATE_GITHUB_TOKEN: "synthetic",
    NETGRID_UPDATE_PUBLIC_KEY_FILE: "/etc/netgrid/example.pem",
  };
  for (const key of [
    "NETGRID_UPDATE_GITHUB_TOKEN",
    "NETGRID_UPDATE_PUBLIC_KEY_FILE",
  ]) {
    assert.equal(configuration("server", options)[key], options[key]);
    assert.equal(
      configuration("server", { ...options, NETGRID_WEB_UPDATES: "disabled" })[
        key
      ],
      undefined,
    );
    for (const role of ["web", "account-auth", "storage-admin"])
      assert.equal(configuration(role, options)[key], undefined);
  }
});
test("beschränkt die feste CDN-Weiterleitung auf den aktivierten Spielserver", () => {
  const options = {
    ...env,
    NETGRID_DATA_ROOT: "/var/lib/netgrid",
    NETGRID_WEB_UPDATES: "enabled",
    NETGRID_UPDATE_CDN_PROXY: "enabled",
    HTTPS_PROXY: "http://untrusted.invalid",
    NO_PROXY: "*",
  };
  const server = configuration("server", options);
  assert.equal(server.NODE_USE_ENV_PROXY, "1");
  assert.equal(server.HTTPS_PROXY, "http://127.0.0.1:19289");
  assert.equal(server.NO_PROXY, "api.github.com,localhost,127.0.0.1,::1");
  for (const other of [
    configuration("server", { ...options, NETGRID_WEB_UPDATES: "disabled" }),
    configuration("server", { ...options, NETGRID_UPDATE_CDN_PROXY: "off" }),
    configuration("web", options),
    configuration("storage-admin", options),
    configuration("account-auth", options),
  ]) {
    for (const key of ["HTTPS_PROXY", "NO_PROXY", "NODE_USE_ENV_PROXY"])
      assert.equal(other[key], undefined);
  }
});
test("übergibt Mailkonfiguration nur dem Spielserver", () => {
  const mail = {
    NETGRID_ACCOUNT_EMAIL: "required",
    NETGRID_SMTP_HOST: "127.0.0.1",
    NETGRID_SMTP_PORT: "25",
    NETGRID_SMTP_FROM: "einladung@example.org",
    NETGRID_SMTP_BOUNCE: "bounces@example.org",
    NETGRID_SMTP_USER: "test",
    NETGRID_SMTP_PASSWORD: "test-only",
  };
  for (const role of ["web", "server", "account-auth", "storage-admin"]) {
    const config = configuration(role, {
      ...env,
      ...mail,
      NETGRID_SMTP_EXTRA: "extra",
    });
    for (const [key, value] of Object.entries(mail))
      assert.equal(config[key], role === "server" ? value : undefined);
    assert.equal(config.NETGRID_SMTP_EXTRA, undefined);
  }
});
test("übergibt nur dem Kontowerkzeug das Bootstrap-Passwort", () => {
  const web = configuration("web", env);
  assert.equal(web.HOSTNAME, "127.0.0.1");
  assert.equal(web.NETGRID_TOKEN_SALT, undefined);
  assert.equal(web.NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD, undefined);
  assert.equal(
    configuration("account-auth", env).NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD,
    env.NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD,
  );
});
test("reicht die GitHub-App-Konfiguration nur an den Spielserver weiter", () => {
  const vars = {
    NETGRID_GITHUB_APP_ID: "23",
    NETGRID_GITHUB_INSTALLATION_ID: "412",
    NETGRID_GITHUB_KEY_FILE: "/run/credentials/test",
  };
  for (const role of ["web", "server", "account-auth", "storage-admin"]) {
    const config = configuration(role, { ...env, ...vars });
    for (const [key, value] of Object.entries(vars))
      assert.equal(config[key], role === "server" ? value : undefined);
  }
});

test("weist ungültige Startparameter vor dem Prozessstart ab", () => {
  for (const value of [
    undefined,
    "http://example.org",
    "https://*.example",
    "https://example.org/web",
    "https://a@b.example",
    "https://example.org?q=1",
  ])
    assert.throws(
      () => configuration("server", { ...env, NETGRID_WEB_BASE_URL: value }),
      /linux_https_origin_required/,
    );
  for (const value of [
    undefined,
    "relative",
    path.parse(env.NETGRID_DATA_ROOT).root,
  ])
    assert.throws(
      () => configuration("server", { ...env, NETGRID_DATA_ROOT: value }),
      /linux_external_data_required/,
    );
  for (const value of [undefined, "0", "99999", "1234x"])
    assert.throws(
      () => configuration("web", { ...env, PORT: value }),
      /linux_port_invalid/,
    );
  assert.throws(
    () => configuration("server", { ...env, NETGRID_TOKEN_SALT: " " }),
    /linux_token_salt_required/,
  );
  assert.throws(() => configuration("../other", env), /linux_role_required/);
});

test("runs the Linux entry point through the current symlink", async (t) => {
  const { spawnSync } = await import("node:child_process");
  const { mkdtemp, rmdir, symlink, unlink } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-entry-"));
  const current = path.join(root, "current");
  await symlink(import.meta.dirname, current, "junction");
  t.after(async () => {
    await unlink(current);
    await rmdir(root);
  });
  // An unknown role must reach validation without starting a service.
  for (const script of ["runtime.mjs", path.join(current, "runtime.mjs")]) {
    const result = spawnSync(process.execPath, [script, "invalid-role"], {
      cwd: current,
      encoding: "utf8",
    });
    assert.equal(result.status, 1, script);
    assert.match(
      result.stderr,
      /Error: linux_(role_required|x64_glibc_node24_required)/,
    );
  }
});

test("requires every updater component and only relocatable package links", async (t) => {
  const { mkdir, mkdtemp, rename, rm, symlink, writeFile } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { checkTree } = await import("./runtime.mjs");
  const workspace = await mkdtemp(path.join(tmpdir(), "netgrid-release-tree-"));
  t.after(() => rm(workspace, { force: true, recursive: true }));
  const root = path.join(workspace, "initial-location");
  const relocated = path.join(workspace, "relocated");
  await mkdir(root);
  for (const rel of [
    "server.mjs",
    "storage-admin.mjs",
    "updater/update-service.mjs",
    "updater/update-plan.mjs",
    "updater/update-stage.mjs",
    "updater/update-game-assets.mjs",
    "update-game-assets.mjs",
    "scripts/linux/update-game-assets.mjs",
    "scripts/linux/prepare-game-assets.mjs",
    "scripts/card-asset-delivery.mjs",
    "scripts/fetch-card-assets.mjs",
    "scripts/package-card-assets.mjs",
    "scripts/sync-card-assets.mjs",
    "scripts/lib/card-asset-delivery-selection.mjs",
    "scripts/lib/card-asset-publication-contract.mjs",
    "scripts/lib/card-asset-zip.mjs",
    "scripts/lib/card-asset-image-validation.mjs",
    "scripts/lib/card-production-bindings.mjs",
    "scripts/lib/card-asset-workspace.mjs",
    "data/card-assets/delivery-selection.json",
    "updater/update-pin.mjs",
    "updater/update-archive.mjs",
    "updater/update-archive.py",
    "updater/netgrid-updater.service",
    "deck-export.mjs",
    "account-auth.mjs",
    "apps/web/server.js",
    "apps/web/.next-linux/BUILD_ID",
    "apps/web/public/brand/netgrid.ico",
    "apps/web/public/brand/netgrid-wordmark-cyber-v1.png",
    "build.json",
  ]) {
    const file = path.join(root, rel);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "");
  }
  const { bindFixture } = await import("./game-assets-test-fixture.mjs");
  bindFixture(root, Buffer.from("synthetic fixture bytes"));
  assert.throws(() => checkTree(root), /release\/update-trust\.mjs/);
  await mkdir(path.join(root, "release"));
  await writeFile(path.join(root, "release", "update-trust.mjs"), "");
  assert.throws(
    () => checkTree(root),
    /linux_missing:updater\/update-access.mjs/,
  );
  await writeFile(path.join(root, "updater", "update-access.mjs"), "");
  const { packageAccess } = await import("./build-access.mjs");
  assert.throws(() => checkTree(root), /linux_missing:release\/contabo.conf/);
  packageAccess(root);
  for (const name of ["_netgrid_login.html", "access.js", "access.css"]) {
    const file = path.join(root, "private-access", name);
    await rename(file, file + ".missing");
    assert.throws(() => checkTree(root), {
      message: "linux_missing:private-access/" + name,
    });
    await rename(file + ".missing", file);
  }
  if (process.platform !== "win32")
    await symlink("server.mjs", path.join(root, "server-alias.mjs"));
  assert.doesNotThrow(() => checkTree(root));
  await rename(root, relocated);
  assert.doesNotThrow(() => checkTree(relocated));
  const buildId = path.join(relocated, "apps/web/.next-linux/BUILD_ID");
  await rm(buildId);
  assert.throws(
    () => checkTree(relocated),
    /linux_missing:apps\/web\/\.next-linux\/BUILD_ID/,
  );
  await writeFile(buildId, "synthetic-build");
  assert.doesNotThrow(() => checkTree(relocated));
  await symlink(
    path.join(
      relocated,
      process.platform === "win32" ? "release" : "server.mjs",
    ),
    path.join(relocated, "host-path.mjs"),
    process.platform === "win32" ? "junction" : "file",
  );
  assert.throws(
    () => checkTree(relocated),
    /linux_external_link:host-path\.mjs/,
  );
});
