/** Unprivileged package probe: extract into a private worktree, use only
 * synthetic data and high loopback ports. Never calls systemctl or modifies
 * host configuration. Optional nginx is an extracted local test binary. */
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { request } from "node:https";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import {
  isAccountAccessPage,
  originFrom,
  passwordFrom,
  templateFor,
} from "./setup.mjs";

const [packageFile, nginxFile] = process.argv.slice(2);
if (!packageFile || process.getuid() === 0)
  throw Error(
    "unprivilegiert: node scripts/linux/deb/smoke.mjs <Paket.deb> [Pfad-zu-nginx]",
  );
const pkg = resolve(packageFile);
const temp = await mkdtemp(join(tmpdir(), "netgrid-deb-smoke-"));
const children = new Set();
const host = "127.0.0.1";
const www = "netgrid-package-smoke.example";
const origin = originFrom(www);
const password = randomBytes(28).toString("base64url");
const playerPassword = randomBytes(28).toString("base64url");
const salt = randomBytes(32).toString("hex");

async function freePort() {
  const listener = createServer();
  listener.listen(0, host);
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((ok) => listener.close(ok));
  return port;
}

async function stop(child) {
  if (child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill("SIGTERM");
    await Promise.race([exit, delay(2500, "kill")]).then(async (result) => {
      if (result === "kill") {
        child.kill("SIGKILL");
        await exit;
      }
    });
  }
  children.delete(child);
}

function start(bin, args, settings) {
  const child = spawn(bin, args, { stdio: "ignore", ...settings });
  child.on("error", () => {});
  children.add(child);
  return child;
}

async function ready(fn, message) {
  for (let count = 0; count < 60; count++) {
    try {
      if (await fn()) return;
    } catch {
      /* isolated child may still start */
    }
    await delay(250);
  }
  throw Error(message);
}

try {
  assert.equal(
    execFileSync("dpkg-deb", ["-f", pkg, "Architecture"], {
      encoding: "utf8",
    }).trim(),
    "amd64",
  );
  const filesystem = join(temp, "extracted");
  execFileSync("dpkg-deb", ["-x", pkg, filesystem]);
  const base = join(filesystem, "usr/lib/netgrid-server");
  const node = join(base, "node");
  const locales = await import(pathToFileURL(join(base, "setup-locale.mjs")));
  for (const [region, locale] of [
    ["de_AT", "de"],
    ["en_GB", "en"],
    ["fr_CA", "fr"],
  ])
    assert.equal(locales.terminalLocale({ LANG: region }), locale);
  const runtime = join(base, "release/runtime.mjs");
  const settings = {
    origin,
    web: await freePort(),
    server: await freePort(),
    salt,
  };
  assert.notEqual(settings.web, settings.server);
  const state = join(temp, "state");
  await mkdir(state, { mode: 0o700 });
  const env = {
    PATH: "/usr/bin:/bin",
    HOME: state,
    NETGRID_WEB_BASE_URL: origin,
    NETGRID_DATA_ROOT: state,
    NETGRID_TOKEN_SALT: salt,
    PORT: String(settings.web),
    NETGRID_SERVER_PORT: String(settings.server),
  };
  execFileSync(node, [runtime, "check"], { env });
  // An extracted DEB has no running setup wizard. Prepare the real indexed
  // selection as this unprivileged user before creating accounts or services.
  execFileSync(node, [runtime, "prepare-images", join(temp, "asset-cache")], {
    env,
    stdio: "inherit",
  });
  for (const role of ["server", "web"]) {
    const unit = await readFile(
      join(
        filesystem,
        "usr/lib/systemd/system",
        `netgrid-package-${role}.service`,
      ),
      "utf8",
    );
    assert.match(unit, /User=netgrid-deb/);
    assert.match(unit, /ConditionPathExists=\/etc\/netgrid-server\/ready/);
    assert.match(
      unit,
      /ConditionPathExists=!\/etc\/netgrid-server\/package-transition/,
    );
    assert.equal(
      unit.includes("/etc/netgrid-server/server.env"),
      role === "server",
    );
  }
  const account = (mode, input, ...args) =>
    spawnSync(node, [join(base, "setup.mjs"), "--private", mode, ...args], {
      env,
      input,
      encoding: "utf8",
      timeout: 20_000,
    });
  assert.equal(account("status").stdout, "empty");
  assert.throws(() => passwordFrom(password, "different", "probe-admin"));
  assert.equal(
    account("bootstrap", "", "probe-admin", "Probe Admin").status,
    1,
  );
  assert.equal(account("status").stdout, "empty");
  assert.equal(
    account("bootstrap", "zu kurz", "probe-admin", "Probe Admin").status,
    1,
  );
  assert.equal(account("status").stdout, "empty");
  assert.equal(
    account("bootstrap", password, "probe-admin", "Probe Admin").status,
    0,
  );
  assert.equal(account("status").stdout, "has_admin");
  assert.equal(
    account("bootstrap", playerPassword, "second-admin", "Other Admin").status,
    1,
  );
  console.log(
    "ACCOUNT_OK Abbruch, falsche Eingabe und Wiederholung ohne Überschreiben",
  );

  let server = start(node, [runtime, "server"], { env });
  const web = start(node, [runtime, "web"], { env });
  const health = () =>
    fetch(`http://${host}:${settings.server}/health`, {
      signal: AbortSignal.timeout(1000),
    });
  await ready(async () => (await health()).ok, "server did not start");
  await ready(
    async () =>
      (
        await fetch(`http://${host}:${settings.web}/`, {
          signal: AbortSignal.timeout(1000),
        })
      ).ok,
    "web did not start",
  );

  const { readLinuxGameBinding } = await import(
    pathToFileURL(join(base, "release/update-game-assets.mjs"))
  );
  const { bindings } = readLinuxGameBinding(join(base, "release"));
  const sample = bindings.find((row) =>
    row.logicalPath.startsWith("de/rendered/full/"),
  );
  assert.ok(sample);
  const image = await fetch(
    `http://${host}:${settings.web}/api/card-images/${sample.catalogCardId}?source=netgrid&skin=de`,
    { signal: AbortSignal.timeout(10000) },
  );
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/webp");
  const content = Buffer.from(await image.arrayBuffer());
  assert.equal(content.length, sample.byteSize);
  assert.equal(
    createHash("sha256").update(content).digest("hex"),
    sample.sha256,
  );
  console.log("DEB_IMAGE_OK", sample.catalogCardId, sample.sha256);

  let transport;
  if (nginxFile) {
    const port = await freePort();
    const plain = await freePort();
    const cert = join(temp, "test.crt");
    const key = join(temp, "test.key");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-nodes",
        "-newkey",
        "rsa:2048",
        "-keyout",
        key,
        "-out",
        cert,
        "-subj",
        `/CN=${www}`,
        "-addext",
        `subjectAltName=DNS:${www}`,
        "-days",
        "1",
      ],
      { stdio: "ignore" },
    );
    const ca = await readFile(cert);
    const template = await readFile(join(base, "proxy-template.conf"), "utf8");
    const body = templateFor(template, settings, cert, key)
      .replaceAll("listen 443 ssl;", `listen 127.0.0.1:${port} ssl;`)
      .replaceAll("listen 80;", `listen 127.0.0.1:${plain};`)
      .replace(/^\s*listen \[::\]:(443 ssl|80);\r?\n/gm, "")
      .replaceAll("/usr/lib/netgrid-server/", base + "/");
    assert.deepEqual(
      [...body.matchAll(/^\s*listen\s+([^;]+);/gm)].map((m) => m[1]),
      [`127.0.0.1:${plain}`, `127.0.0.1:${port} ssl`],
      "Test-nginx darf nur die beiden reservierten Loopback-Ports verwenden",
    );
    await writeFile(
      join(temp, "nginx.conf"),
      `
error_log stderr crit;
pid ${temp}/nginx.pid;
events {}
http {
  access_log off;
  client_body_temp_path ${temp}/client_temp;
  proxy_temp_path ${temp}/proxy_temp;
  fastcgi_temp_path ${temp}/fastcgi_temp;
  uwsgi_temp_path ${temp}/uwsgi_temp;
  scgi_temp_path ${temp}/scgi_temp;
  ${body}
}
`,
    );
    const args = ["-p", temp, "-c", join(temp, "nginx.conf")];
    execFileSync(resolve(nginxFile), [...args, "-t"], { stdio: "inherit" });
    start(resolve(nginxFile), [...args, "-g", "daemon off;"], {});
    transport = (path, method, headers, body) =>
      new Promise((ok, no) => {
        const q = request(
          {
            host,
            port,
            servername: www,
            ca,
            path,
            method,
            headers: { Host: www, ...headers },
            timeout: 3000,
          },
          (r) => {
            let response = "";
            r.setEncoding("utf8");
            r.on("data", (chunk) => {
              response += chunk;
            });
            r.on("end", () =>
              ok({
                status: r.statusCode,
                cookie: r.headers["set-cookie"]?.[0],
                body: response,
              }),
            );
            r.on("error", no);
          },
        );
        q.on("upgrade", (r, socket) => {
          socket.destroy();
          ok({ status: r.statusCode });
        });
        q.on("timeout", () => q.destroy(Error("proxy timeout")));
        q.on("error", no);
        q.end(body);
      });
    await ready(
      async () => (await transport("/", "GET", {})).status === 200,
      "TLS proxy did not start",
    );
    for (const [path, file] of [
      ["/", "_netgrid_login.html"],
      ["/account-access", "_netgrid_login.html"],
      ["/access.js", "access.js"],
      ["/access.css", "access.css"],
    ]) {
      const response = await transport(path, "GET", {});
      assert.equal(response.status, 200);
      const expected = await readFile(
        join(base, "release/private-access", file),
        "utf8",
      );
      assert.equal(response.body === expected, true, path);
      if (file.endsWith(".html"))
        assert.equal(isAccountAccessPage(response.body), true);
      if (file === "access.js") assert.match(response.body, /netgrid\.locale/);
    }
    assert.equal((await transport("/health", "GET", {})).status, 401);
  } else {
    console.log(
      "UNGEPRÜFT nginx/HTTPS/Proxy-WebSocket (kein isoliertes Test-nginx angegeben)",
    );
    transport = async (path, method, headers, body) => {
      const r = await fetch(`http://${host}:${settings.server}${path}`, {
        method,
        headers,
        body,
      });
      return {
        status: r.status,
        cookie: r.headers.get("set-cookie"),
        body: await r.text(),
      };
    };
  }
  const post = (path, body, session) =>
    transport(
      path,
      "POST",
      {
        origin,
        "content-type": "application/json",
        "x-forwarded-proto": "https",
        ...(session
          ? { cookie: session.cookie, "x-netgrid-csrf": session.csrf }
          : {}),
      },
      JSON.stringify(body),
    );
  const login = async (loginName, input, role) => {
    const r = await post("/api/account/login", { loginName, password: input });
    assert.equal(r.status, 200);
    const { account, csrfToken } = JSON.parse(r.body);
    assert.equal(account.role, role);
    assert.ok(r.cookie && csrfToken);
    return { cookie: r.cookie.split(";")[0], csrf: csrfToken };
  };
  const admin = await login("probe-admin", password, "admin");
  const invite = await post("/api/account/admin/invites", {}, admin);
  assert.equal(invite.status, 201);
  const { inviteToken } = JSON.parse(invite.body);
  const accept = () =>
    post(`/api/account/invites/${inviteToken}/accept`, {
      loginName: "probe-player",
      displayName: "Probe Spieler",
      password: playerPassword,
    });
  assert.equal((await accept()).status, 200);
  assert.notEqual((await accept()).status, 200);
  const player = await login("probe-player", playerPassword, "user");
  const authRoute = (who) =>
    transport("/api/account/admin/maintenance", "GET", {
      cookie: who.cookie,
      origin,
      "x-forwarded-proto": "https",
    });
  assert.equal((await authRoute(admin)).status, 200);
  assert.equal((await authRoute(player)).status, 403);
  if (nginxFile) {
    assert.equal(
      (await transport("/maintenance", "GET", { cookie: player.cookie }))
        .status,
      403,
    );
    assert.equal(
      (await transport("/health", "GET", { cookie: admin.cookie })).status,
      200,
    );
    for (const locale of ["de", "en", "fr"]) {
      const game = await transport("/", "GET", {
        cookie: `${player.cookie}; netgrid.locale=${locale}`,
      });
      assert.equal(game.status, 200);
      assert.match(game.body, new RegExp(`<html[^>]+lang="${locale}"`));
    }
    const ws = (cookie) =>
      transport("/ws", "GET", {
        origin,
        Connection: "Upgrade",
        Upgrade: "websocket",
        "Sec-WebSocket-Version": "13",
        "Sec-WebSocket-Key": randomBytes(16).toString("base64"),
        ...(cookie ? { cookie } : {}),
      });
    assert.equal((await ws()).status, 401);
    assert.equal((await ws(player.cookie)).status, 101);
    console.log(
      "HTTPS_PROXY_OK Anmeldung, Einladung, Admin-Schutz und WebSocket-Upgrade",
    );
  }

  await stop(server);
  await stop(web);
  assert.equal(account("status").stdout, "has_admin");
  assert.equal(
    account("bootstrap", playerPassword, "second-admin", "Other Admin").status,
    1,
  );
  server = start(node, [runtime, "server"], { env });
  await ready(async () => (await health()).ok, "server did not restart");
  await login("probe-admin", password, "admin");
  await login("probe-player", playerPassword, "user");
  assert.notEqual((await accept()).status, 200);
  console.log(
    "DEB_SMOKE_OK Paket extrahiert, Anmeldung, Einmalcode, verweigerte Wartung, Neustart und Datenerhalt",
  );
} finally {
  for (const child of [...children].reverse()) await stop(child);
  await rm(temp, { recursive: true, force: true });
}
