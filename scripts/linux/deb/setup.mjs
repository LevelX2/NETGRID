import { spawn, spawnSync } from "node:child_process";
import { randomBytes, X509Certificate } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  open,
  readFile,
  mkdir,
  link,
  unlink,
  mkdtemp,
  rm,
} from "node:fs/promises";
import { request } from "node:https";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const base = fileURLToPath(new URL(".", import.meta.url));
const conf = "/etc/netgrid-server";
const data = "/var/lib/netgrid-server";
const proxy = "/etc/nginx/conf.d/netgrid-package.conf";
const database = "runtime/multiplayer/netgrid.sqlite";
const user = "netgrid-deb";
const units = ["netgrid-package-server.service", "netgrid-package-web.service"];
const safePath = "/usr/sbin:/usr/bin:/sbin:/bin";

class SetupError extends Error {}

export function originFrom(value) {
  const given = value.trim().toLowerCase();
  const host = given.replace(/^https:\/\//, "").replace(/\/$/, "");
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const labels = host.split(".");
  if (
    host.length > 253 ||
    labels.length < 2 ||
    !labels.every((part) => label.test(part)) ||
    !/[a-z]/.test(labels.at(-1))
  )
    throw new SetupError(
      "Bitte einen DNS-Namen wie spiel.example.org oder seine HTTPS-Adresse ohne Port und Pfad angeben.",
    );
  return "https://" + host;
}

export function portFrom(value) {
  const text = String(value).trim();
  if (!/^[1-9][0-9]{3,4}$/.test(text) || +text < 1024 || +text > 65535)
    throw new SetupError("Bitte einen Port von 1024 bis 65535 angeben.");
  return +text;
}

export function settingsFrom(
  origin,
  web,
  server,
  salt = randomBytes(32).toString("hex"),
) {
  const result = {
    origin: originFrom(origin),
    web: portFrom(web),
    server: portFrom(server),
    salt,
  };
  if (result.web === result.server)
    throw new SetupError("Web und Spielserver brauchen verschiedene Ports.");
  if (!/^[a-f0-9]{64}$/.test(salt))
    throw new SetupError(
      "Der gespeicherte Token-Salt ist ungültig. Er wird nicht automatisch ersetzt.",
    );
  return result;
}

export function nameFrom(raw, login) {
  const value = raw.trim().normalize("NFKC");
  const count = Array.from(value).length;
  if (login && (count < 3 || count > 32 || !/^[\p{L}\p{N}._-]+$/u.test(value)))
    throw new SetupError(
      "Anmeldename: 3 bis 32 Buchstaben, Ziffern, Punkte, Unterstriche oder Bindestriche.",
    );
  if (!login && (count < 1 || count > 60 || /\p{C}/u.test(value)))
    throw new SetupError("Anzeigename: 1 bis 60 sichtbare Zeichen.");
  return value;
}

export function passwordFrom(first, second, login) {
  if (
    first !== second ||
    first.includes("\0") ||
    Array.from(first.normalize("NFC")).length < 15 ||
    Array.from(first.normalize("NFC")).length > 256
  )
    throw new SetupError(
      "Beide Eingaben müssen übereinstimmen und das Passwort muss 15 bis 256 Zeichen haben.",
    );
  const lower = first.normalize("NFC").toLocaleLowerCase("en-US");
  if (lower === login.toLocaleLowerCase("en-US") || lower.includes("netgrid"))
    throw new SetupError(
      "Das Passwort darf nicht dem Anmeldenamen entsprechen oder NETGRID enthalten.",
    );
  return first;
}

export function templateFor(template, settings, cert, key) {
  const { origin, web, server } = settingsFrom(
    settings.origin,
    settings.web,
    settings.server,
    settings.salt,
  );
  const domain = new URL(origin).hostname;
  for (const file of [cert, key]) {
    if (!/^\/[A-Za-z0-9/_.-]+$/.test(file) || file.split("/").includes(".."))
      throw new SetupError("Ungültiger lokaler Zertifikatspfad.");
  }
  const names = {
    DOMAIN: domain,
    WEB: web,
    SERVER: server,
    CERT: cert,
    KEY: key,
  };
  return template.replace(/@([A-Z]+)@/g, (value, name) => {
    if (!Object.hasOwn(names, name))
      throw Error(`unbekannte Proxy-Vorlage: ${value}`);
    return String(names[name]);
  });
}

// Read no generated setting through a symlink or an untrusted, mutable file.
async function privateFile(file) {
  let handle;
  try {
    handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077)
      throw new SetupError(
        `Datei ${file} muss eine root-eigene private Datei sein.`,
      );
    return await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
}

async function safeDirectory(path, { uid, mask = 0o022 }) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.uid !== uid || stat.mode & mask)
    throw new SetupError(
      `Verzeichnis ${path} hat unerwarteten Eigentümer oder Schreibrechte.`,
    );
}

export async function publishOnce(file, contents, mode = 0o600) {
  const saved = await privateFile(file);
  if (saved !== undefined) {
    if (saved !== contents)
      throw new SetupError(`Vorhandene Datei ${file} bleibt unverändert.`);
    return false;
  }
  const tmp = await mkdtemp(join(dirname(file), ".netgrid-"));
  try {
    const name = join(tmp, "new");
    const handle = await open(
      name,
      constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY,
      mode,
    );
    try {
      await handle.writeFile(contents);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await link(name, file);
    const dir = await open(
      dirname(file),
      constants.O_RDONLY | constants.O_DIRECTORY,
    );
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
    return true;
  } finally {
    await rm(tmp, { recursive: true });
  }
}

async function occupied(port) {
  const socket = createServer();
  try {
    await new Promise((ok, no) => {
      socket.once("error", no);
      socket.listen({ host: "127.0.0.1", port, exclusive: true }, ok);
    });
    return false;
  } catch (error) {
    if (error.code === "EADDRINUSE" || error.code === "EACCES") return true;
    throw error;
  } finally {
    if (socket.listening) await new Promise((ok) => socket.close(ok));
  }
}

function command(
  bin,
  args,
  explanation,
  { rejectConflict = false, ...options } = {},
) {
  const r = spawnSync(bin, args, {
    encoding: "utf8",
    timeout: 15_000,
    maxBuffer: 8 * 1024 * 1024,
    env: { PATH: safePath, LANG: "C.UTF-8" },
    ...options,
  });
  if (
    r.error ||
    r.status !== 0 ||
    (rejectConflict &&
      /conflicting server name|duplicate listen/i.test(r.stderr ?? ""))
  )
    throw new SetupError(explanation);
  return r.stdout;
}

function unitStates() {
  const out = command(
    "/usr/bin/systemctl",
    ["show", "--property=ActiveState", ...units],
    "systemd ist nicht erreichbar. Es wurden keine Dienste gestartet.",
  );
  const states = out
    .split("\n")
    .filter((line) => line.startsWith("ActiveState="))
    .map((line) => line.slice("ActiveState=".length));
  if (
    states.length !== units.length ||
    states.some((s) => !["active", "inactive", "failed"].includes(s))
  )
    throw new SetupError(
      "Die NETGRID-Dienste wechseln gerade ihren Zustand. Danach erneut starten.",
    );
  return states;
}

async function retryHttp(check, hint, signal, waitMs = 30_000) {
  const deadline = performance.now() + waitMs;
  while (performance.now() < deadline) {
    signal?.throwIfAborted();
    try {
      if (await check()) return;
    } catch {
      /* retry while process starts */
    }
    await delay(750, undefined, { signal });
  }
  throw new SetupError(hint);
}

function localTls(origin) {
  const host = new URL(origin).hostname;
  return new Promise((resolve, reject) => {
    const q = request(
      {
        host: "127.0.0.1",
        port: 443,
        servername: host,
        path: "/",
        headers: { Host: host },
        timeout: 5000,
      },
      (response) => {
        const expected =
          response.statusCode === 200 &&
          /text\/html/.test(response.headers["content-type"] ?? "");
        let prefix = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          if (prefix.length < 64_000) prefix += chunk;
        });
        response.on("end", () =>
          resolve(
            expected && prefix.includes("<title>NETGRID · Anmeldung</title>"),
          ),
        );
        response.on("error", reject);
      },
    );
    q.on("timeout", () => q.destroy(Error("TLS timeout")));
    q.on("error", reject);
    q.end();
  });
}

function credentialsStatus(path) {
  return import("node:sqlite").then(async ({ DatabaseSync }) => {
    let fd;
    try {
      fd = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      if (!(await fd.stat()).isFile())
        throw Error("Kein regulärer Kontenbestand");
    } catch (error) {
      if (error.code === "ENOENT") return "empty";
      throw error;
    } finally {
      await fd?.close();
    }
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const { count } = db
        .prepare("SELECT COUNT(*) AS count FROM accounts")
        .get();
      if (count === 0) return "empty";
      const { count: usable } = db
        .prepare(
          "SELECT COUNT(*) AS count FROM accounts a JOIN account_password_credentials p USING(account_id) WHERE a.role = 'admin' AND a.status = 'active'",
        )
        .get();
      return usable ? "has_admin" : "no_admin";
    } finally {
      db.close();
    }
  });
}

const bootstrapHints = {
  account_password_too_short: "Das Passwort ist zu kurz.",
  account_password_too_long: "Das Passwort ist zu lang.",
  account_password_blocked:
    "Das Passwort steht auf der Sperrliste. Bitte ein anderes wählen.",
  account_bootstrap_closed:
    "Es gibt bereits Konten. Kein Passwort wurde überschrieben.",
};

export async function privateCommand(
  mode,
  args,
  environment,
  input = process.stdin,
) {
  const { configuration } = await import(
    new URL("release/runtime.mjs", import.meta.url)
  );
  const serviceEnv = configuration("account-auth", environment);
  const status = await credentialsStatus(
    serviceEnv.NETGRID_SQLITE_STORAGE_PATH,
  );
  if (mode === "status") {
    process.stdout.write(status);
    return 0;
  }
  if (mode !== "bootstrap" || args.length !== 2 || status !== "empty") {
    process.stderr.write("account_bootstrap_closed");
    return 1;
  }
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of input) {
      size += chunk.length;
      chunks.push(chunk);
      if (size > 2048) return 1;
    }
    const password = Buffer.concat(chunks).toString("utf8");
    // Object passed to the existing CLI, never inherited by a child or stored
    // in the actual process environment, arguments, or files.
    const { runAccountAuthCli } = await import(
      new URL("release/account-auth.mjs", import.meta.url)
    );
    return await runAccountAuthCli(["bootstrap", ...args], {
      ...serviceEnv,
      NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD: password,
    });
  } finally {
    for (const chunk of chunks) chunk.fill(0);
  }
}

function accountCommand(settings, mode, args = [], password = "") {
  return new Promise((resolve, reject) => {
    const processEnv = {
      PATH: safePath,
      HOME: data,
      LANG: "C.UTF-8",
      NETGRID_DATA_ROOT: data,
      NETGRID_WEB_BASE_URL: settings.origin,
      NETGRID_SERVER_PORT: String(settings.server),
      NETGRID_TOKEN_SALT: settings.salt,
    };
    const child = spawn(
      "/usr/sbin/runuser",
      [
        "--user",
        user,
        "--",
        ...(mode === "bootstrap"
          ? ["/usr/bin/flock", "-n", "-E", "75", join(data, ".server.lock")]
          : []),
        join(base, "node"),
        join(base, "setup.mjs"),
        "--private",
        mode,
        ...args,
      ],
      { env: processEnv, stdio: ["pipe", "pipe", "pipe"], detached: true },
    );
    let stdout = "",
      stderr = "";
    child.stdout.on("data", (b) => {
      if (stdout.length < 4096) stdout += b;
    });
    child.stderr.on("data", (b) => {
      if (stderr.length < 4096) stderr += b;
    });
    child.stdin.on("error", () => {});
    child.on("error", () =>
      reject(
        new SetupError("NETGRID-Kontenwerkzeug kann nicht gestartet werden."),
      ),
    );
    child.on("close", (code) => {
      if (code === 0) resolve(mode === "status" ? stdout : undefined);
      else {
        const known = Object.keys(bootstrapHints).find((key) =>
          stderr.split(/\s/).includes(key),
        );
        reject(
          new SetupError(
            known
              ? bootstrapHints[known]
              : "Kontenbestand konnte nicht sicher geprüft oder eingerichtet werden. Daten bleiben erhalten; keine weiteren Konten anlegen.",
          ),
        );
      }
    });
    child.stdin.end(password, "utf8");
  });
}

const nginx = (args, text) =>
  command("/usr/sbin/nginx", args, text, { rejectConflict: true });
const system = (args, text) => command("/usr/bin/systemctl", args, text);

async function preflight(settings, cert, key) {
  if ((await privateFile(join(conf, "package-transition"))) !== undefined)
    throw new SetupError(
      "Ein Paketwechsel ist noch nicht abgeschlossen. Zuerst dpkg --configure -a prüfen.",
    );
  const states = unitStates();
  const daemonReady = (await privateFile(join(conf, "ready"))) !== undefined;
  if (!daemonReady && states.includes("active"))
    throw new SetupError(
      "Ein Dienst läuft ohne gültige Einrichtung. Erst geordnet stoppen.",
    );
  for (let i = 0; i < units.length; i++) {
    const port = i === 0 ? settings.server : settings.web;
    if (states[i] !== "active" && (await occupied(port)))
      throw new SetupError(
        `Loopback-Port ${port} ist belegt. NETGRID wurde nicht gestartet.`,
      );
  }

  const template = await readFile(join(base, "proxy-template.conf"), "utf8");
  const proposal = templateFor(template, settings, cert, key);
  // Never write a generated file into a symlinked or writable nginx directory.
  await safeDirectory(dirname(proxy), { uid: 0 });
  const existing = await privateFile(proxy);
  const originHost = new URL(settings.origin).hostname;
  const nginxConfig = nginx(
    ["-T"],
    "Vorhandene nginx-Konfiguration ist nicht prüfbar. Bitte zuerst sudo nginx -t ausführen.",
  );
  if (existing === undefined) {
    const declarations = [...nginxConfig.matchAll(/\bserver_name\s+([^;]+);/g)];
    const names = declarations.flatMap((entry) =>
      entry[1].trim().toLowerCase().split(/\s+/),
    );
    if (
      names.some(
        (name) =>
          name === originHost ||
          ((name.startsWith("*.") || name.startsWith(".")) &&
            originHost.endsWith(name.replace(/^\*/, ""))) ||
          (name.startsWith(".") && originHost === name.slice(1)) ||
          (name.endsWith(".*") && originHost.startsWith(name.slice(0, -1))),
      )
    )
      throw new SetupError(
        "Die Domain ist bereits in nginx eingerichtet. Die fremde Konfiguration bleibt unverändert.",
      );
  } else if (existing !== proposal) {
    throw new SetupError(
      "Vorhandener NETGRID-Virtualhost weicht ab und bleibt unverändert.",
    );
  }
  return { states, proposal };
}

async function applySetup(settings, account, cert, key, signal) {
  const { states, proposal } = await preflight(settings, cert, key);
  if (states.includes("active") && account)
    throw new SetupError(
      "Zur Ersteinrichtung dürfen keine Dienste auf die Kontendatenbank zugreifen.",
    );

  if (account) {
    signal.throwIfAborted();
    await accountCommand(
      settings,
      "bootstrap",
      [account.login, account.display],
      account.password,
    );
    if ((await accountCommand(settings, "status")) !== "has_admin")
      throw new SetupError(
        "Administrator-Konto hat noch keinen benutzbaren Passwortzugang.",
      );
  }
  signal.throwIfAborted();

  const proxyCreated = await publishOnce(proxy, proposal);
  const activeHere = [];
  let marked = false,
    nginxLoaded = false;
  try {
    const shown = nginx(
      ["-T"],
      "Neue nginx-Datei ist nicht gültig. Bestehende nginx-Konfiguration bleibt aktiv.",
    );
    if (!shown.includes(`# configuration file ${proxy}:`))
      throw new SetupError(
        "nginx bindet /etc/nginx/conf.d/*.conf nicht ein. Bestehende nginx-Konfiguration nicht geändert.",
      );
    marked = await publishOnce(join(conf, "ready"), "netgrid-server-v1\n");
    for (let i = 0; i < units.length; i++) {
      if (states[i] === "active") continue;
      signal.throwIfAborted();
      activeHere.push(units[i]);
      system(
        ["start", units[i]],
        `Dienst ${units[i]} konnte nicht starten. journalctl -u ${units[i]} prüfen.`,
      );
    }
    const build = JSON.parse(
      await readFile(join(base, "release/build.json"), "utf8"),
    );
    await retryHttp(
      async () => {
        const backend = await fetch(
          `http://127.0.0.1:${settings.server}/health`,
          { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) },
        );
        if (!backend.ok) return false;
        const { ok, build: running } = await backend.json();
        return (
          ok &&
          running?.commit === build.commit &&
          running.buildNumber === build.buildNumber
        );
      },
      `Spielserver auf 127.0.0.1:${settings.server} hat den erwarteten Build nicht bestätigt. journalctl -u ${units[0]} prüfen.`,
      signal,
      120_000,
    );
    await retryHttp(
      async () => {
        const web = await fetch(`http://127.0.0.1:${settings.web}/`, {
          redirect: "manual",
          signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
        });
        if (!web.ok) return false;
        const page = await web.text();
        return (
          page.includes(`data-netgrid-server-origin="${settings.origin}"`) &&
          page.includes(`/${build.buildNumber}/${build.commit}"`)
        );
      },
      `Webclient auf 127.0.0.1:${settings.web} hat Adresse und Build nicht bestätigt. journalctl -u ${units[1]} prüfen.`,
      signal,
      120_000,
    );
    const running = system(
      ["is-active", "nginx.service"],
      "nginx muss vor der Einrichtung laufen. sudo systemctl start nginx prüfen.",
    );
    if (running.trim() !== "active") throw new SetupError("nginx läuft nicht.");
    system(
      ["reload", "nginx.service"],
      "nginx konnte die neue Konfiguration nicht laden.",
    );
    nginxLoaded = true;
    await retryHttp(
      () => localTls(settings.origin),
      "Lokale HTTPS-Anmeldung nicht bestätigt. Domain, Zertifikatskette und den nginx-Virtualhost prüfen.",
      signal,
    );
    system(
      ["enable", ...units],
      "NETGRID läuft, konnte aber nicht für den Systemstart eingerichtet werden.",
    );
  } catch (error) {
    if (marked) await unlink(join(conf, "ready"));
    if (activeHere.length) {
      try {
        system(
          ["stop", ...activeHere.reverse()],
          "NETGRID-Dienste konnten nicht zurückgesetzt werden.",
        );
      } catch {
        console.error(
          "Eigene gestartete Paketdienste mit systemctl status prüfen und erforderlichenfalls stoppen.",
        );
      }
    }
    if (proxyCreated) {
      await unlink(proxy);
      if (nginxLoaded) {
        try {
          system(
            ["reload", "nginx.service"],
            "nginx-Rücknahme noch ausstehend.",
          );
        } catch {
          console.error(
            "nginx konnte nach Rücknahme des NETGRID-Virtualhosts nicht neu laden. nginx -t und systemctl reload nginx prüfen.",
          );
        }
      }
    }
    throw error;
  }
}

async function wizard() {
  if (process.getuid() !== 0 || !process.stdin.isTTY || !process.stdout.isTTY)
    throw new SetupError(
      "sudo netgrid setup benötigt ein interaktives Terminal.",
    );
  await safeDirectory(conf, { uid: 0, mask: 0o077 });
  if ((await privateFile(join(conf, "package-owned"))) === undefined)
    throw new SetupError(
      "Installation nicht vollständig. sudo dpkg --configure -a prüfen.",
    );
  if ((await privateFile(join(conf, "package-transition"))) !== undefined)
    throw new SetupError("Ein Paketwechsel ist noch nicht abgeschlossen.");
  unitStates();
  const uid = +command(
    "/usr/bin/id",
    ["-u", user],
    "NETGRID-Dienstkonto fehlt.",
  ).trim();
  if (!Number.isInteger(uid) || uid < 1)
    throw new SetupError("Ungültiges NETGRID-Dienstkonto.");
  await safeDirectory(data, { uid });
  const stored = await privateFile(join(conf, "settings.json"));
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });
  const controller = new AbortController();
  const interrupt = () =>
    controller.abort(
      new SetupError(
        "Einrichtung abgebrochen. Konten und gespeicherte Einstellungen bleiben erhalten.",
      ),
    );
  const signal = controller.signal;
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", interrupt);
  rl.on("close", interrupt);
  const ask = (label) => rl.question(label, { signal });
  const secret = async (label) => {
    const state = command(
      "/usr/bin/stty",
      ["-g"],
      "Terminalmodus nicht lesbar.",
      { stdio: ["inherit", "pipe", "pipe"] },
    ).trim();
    command(
      "/usr/bin/stty",
      ["-echo"],
      "Passwort kann nicht verdeckt gelesen werden.",
      { stdio: ["inherit", "pipe", "pipe"] },
    );
    try {
      return await ask(label);
    } finally {
      command(
        "/usr/bin/stty",
        [state],
        "Terminal-Echo wieder mit stty sane aktivieren.",
        { stdio: ["inherit", "pipe", "pipe"] },
      );
      process.stdout.write("\n");
    }
  };
  try {
    const saved = stored === undefined ? undefined : JSON.parse(stored);
    if (stored !== undefined && (!saved || typeof saved.salt !== "string"))
      throw new SetupError(
        "Die gespeicherte Konfiguration ist unvollständig. Der Token-Salt wird nicht ersetzt.",
      );
    const settings = saved
      ? settingsFrom(saved.origin, saved.web, saved.server, saved.salt)
      : settingsFrom(
          await ask("Domain oder HTTPS-Adresse: "),
          (await ask("Web-Port auf 127.0.0.1 [19124]: ")).trim() || 19124,
          (await ask("Spielserver-Port auf 127.0.0.1 [19125]: ")).trim() ||
            19125,
        );
    const domain = new URL(settings.origin).hostname;
    const certDir = `/etc/letsencrypt/live/${domain}`;
    const cert = certDir + "/fullchain.pem",
      key = certDir + "/privkey.pem";
    try {
      const certificate = new X509Certificate(await readFile(cert));
      if (
        !certificate.checkHost(domain, { subject: "never" }) ||
        Date.parse(certificate.validFrom) > Date.now() ||
        Date.parse(certificate.validTo) <= Date.now()
      )
        throw Error("invalid certificate");
      await lstat(key);
    } catch {
      throw new SetupError(
        `Gültiges Zertifikat samt Schlüssel für ${domain} fehlt unter ${certDir}. DNS A/AAAA auf diesen Server zeigen lassen, TCP 80/443 freigeben, nginx mit auth_request und das Zertifikat bereitstellen. Danach erneut sudo netgrid setup.`,
      );
    }
    await preflight(settings, cert, key);
    const status = await accountCommand(settings, "status");
    let account;
    if (status === "empty") {
      if ((await privateFile(join(conf, "ready"))) !== undefined)
        throw new SetupError(
          "Die bereits eingerichtete Kontendatenbank ist leer oder fehlt. Datensicherung prüfen; keine automatische Neuerstellung.",
        );
      if (
        stored === undefined &&
        (await lstat(join(data, database)).then(
          () => true,
          (e) => {
            if (e.code === "ENOENT") return false;
            throw e;
          },
        ))
      )
        throw new SetupError(
          "Vorhandene Datenbank ohne gespeicherten Salt. Bestehende Installation zuerst sichern und zuordnen.",
        );
      const login = nameFrom(await ask("Administrator-Anmeldename: "), true);
      const display = nameFrom(await ask("Anzeigename: "), false);
      const password = passwordFrom(
        await secret("Passwort: "),
        await secret("Passwort wiederholen: "),
        login,
      );
      account = { login, display, password };
    } else if (status !== "has_admin" || stored === undefined) {
      throw new SetupError(
        "Vorhandener Kontenbestand ohne eindeutig zugehörige Einrichtung oder ohne aktives Passwort-Admin-Konto. Keine Änderungen vorgenommen.",
      );
    }
    signal.throwIfAborted();
    // Single immutable settings record first; it owns the salt across every retry.
    await publishOnce(
      join(conf, "settings.json"),
      JSON.stringify(settings, null, 2) + "\n",
    );
    await publishOnce(
      join(conf, "common.env"),
      `NETGRID_WEB_BASE_URL=${settings.origin}\nNETGRID_DATA_ROOT=${data}\nPORT=${settings.web}\nNETGRID_SERVER_PORT=${settings.server}\n`,
    );
    await publishOnce(
      join(conf, "server.env"),
      `NETGRID_TOKEN_SALT=${settings.salt}\n`,
    );
    await applySetup(settings, account, cert, key, signal);
    console.log(
      `Anmelden unter ${settings.origin}/\nWartung: Profil → Administration → Backend öffnen.\nPrüfe die öffentliche Adresse zusätzlich von außerhalb des Servers. DNS und Firewall werden vom Paket nicht verändert.`,
    );
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw error;
  } finally {
    rl.removeListener("close", interrupt);
    rl.close();
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", interrupt);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [, , mode, verb, ...args] = process.argv;
    if (mode === "--private")
      process.exitCode = await privateCommand(verb, args, process.env);
    else await wizard();
  } catch (error) {
    process.exitCode = 1;
    if (process.argv[2] !== "--private") {
      console.error(
        error instanceof SetupError
          ? error.message
          : "Einrichtung nicht abgeschlossen. Konfiguration und Konten bleiben erhalten. Verzeichnisrechte und Paketstatus prüfen, danach sudo netgrid setup erneut aufrufen.",
      );
    }
  }
}
