import { spawn } from "node:child_process";
import { jobParent } from "./netgrid-work.mjs";
import {
  isolatedStorage,
  playwrightOutput,
  tempEnvironment,
} from "./lib/job-environment.mjs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const corepackCommand =
  process.platform === "win32" ? process.execPath : "corepack";
const corepackPrefix =
  process.platform === "win32"
    ? [
        path.join(
          path.dirname(process.execPath),
          "node_modules",
          "corepack",
          "dist",
          "corepack.js",
        ),
      ]
    : [];
const playwrightArgs = process.argv.slice(2);
if (playwrightArgs[0] === "--") playwrightArgs.shift();
const browserPairArgumentIndex = playwrightArgs.findIndex((argument) =>
  argument.startsWith("--browser-pair="),
);
const browserPair =
  browserPairArgumentIndex >= 0
    ? playwrightArgs.splice(browserPairArgumentIndex, 1)[0]?.split("=", 2)[1]
    : undefined;
const browserPairEnvironment =
  browserPair === undefined
    ? {}
    : browserPair === "chrome-edge"
      ? {
          NETGRID_E2E_HOST_BROWSER_CHANNEL: "chrome",
          NETGRID_E2E_JOINER_BROWSER_CHANNEL: "msedge",
        }
      : (() => {
          throw new Error(
            `Unsupported browser pair '${browserPair}'. Supported: chrome-edge`,
          );
        })();
const started = [];

const typecheckResult = await run(
  corepackCommand,
  [...corepackPrefix, "pnpm", "typecheck:e2e"],
  {},
);
if (typecheckResult !== 0) process.exit(typecheckResult);

const serverPort = await freePort();
const webPort = await freePort();
if (
  serverPort === webPort ||
  [serverPort, webPort].some((p) => p === 3100 || p === 8787)
)
  throw Error("NETGRID_E2E_PORT_CONFLICT");
const serverUrl = `http://127.0.0.1:${serverPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;
const testRoot = jobParent("Tests");
const parent = testRoot ?? path.join(root, "tmp");
if (!testRoot) await mkdir(parent, { recursive: true });
const runtimeDir = await mkdtemp(path.join(parent, "e2e-runtime-"));
const webDistDirName = `.next-e2e-${Date.now()}`;
const webDistDir = path.join(root, "apps", "web", webDistDirName);
const runtimeEnvironment = {
  ...isolatedStorage(runtimeDir, "netgrid.sqlite"),
  ...(testRoot ? tempEnvironment(runtimeDir) : {}),
  NETGRID_SERVER_HOST: "127.0.0.1",
  NETGRID_SERVER_PORT: String(serverPort),
  NETGRID_TOKEN_SALT: "v1-0-7-e2e-token-salt",
  NETGRID_DEPLOYMENT_PROFILE: "local",
  NETGRID_PUBLIC_HOST: "127.0.0.1",
  NETGRID_WEB_BASE_URL: webUrl,
  NETGRID_SERVER_BASE_URL: serverUrl,
  NEXT_PUBLIC_NETGRID_SERVER_URL: serverUrl,
  NETGRID_ALLOWED_ORIGINS: webUrl,
  NETGRID_RATE_LIMIT_PROFILE: "local",
};

try {
  start(
    "server",
    ["pnpm", "--filter", "@netgrid/server", "exec", "tsx", "src/index.ts"],
    {
      ...runtimeEnvironment,
      PORT: String(serverPort),
      HOST: "127.0.0.1",
    },
  );
  await waitForUrl(`${serverUrl}/health`, "server");

  const accountBootstrap = await run(
    corepackCommand,
    [
      ...corepackPrefix,
      "pnpm",
      "account:auth",
      "--",
      "bootstrap",
      "stats_alpha",
      "Statistik Alpha",
    ],
    {
      ...runtimeEnvironment,
      NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD: "Statistik Browser Alpha 2026!",
    },
  );
  if (accountBootstrap !== 0)
    throw new Error("Could not bootstrap the E2E account");

  start(
    "web",
    [
      "pnpm",
      "--filter",
      "@netgrid/web",
      "exec",
      "next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(webPort),
    ],
    {
      ...runtimeEnvironment,
      NETGRID_NEXT_DIST_DIR: webDistDirName,
    },
  );
  await waitForUrl(webUrl, "web");

  const artifacts = playwrightOutput(playwrightArgs, process.env);
  if (artifacts) console.log("NETGRID_PLAYWRIGHT_OUTPUT", artifacts.dir);
  const result = await run(
    corepackCommand,
    [
      ...corepackPrefix,
      "pnpm",
      "exec",
      "playwright",
      "test",
      ...(artifacts?.output ?? []),
      ...playwrightArgs,
    ],
    {
      ...runtimeEnvironment,
      ...artifacts?.html,
      PLAYWRIGHT_BASE_URL: webUrl,
      NETGRID_E2E_SERVER_URL: serverUrl,
      NETGRID_E2E_RUNTIME_PATH: runtimeEnvironment.NETGRID_SQLITE_STORAGE_PATH,
      NETGRID_E2E_RUNTIME_DIR: runtimeDir,
      ...browserPairEnvironment,
    },
  );
  process.exitCode = result;
} finally {
  await Promise.allSettled(
    started.reverse().map((child) => stopProcessTree(child)),
  );
  // Windows can release SQLite/WAL and Next file handles shortly after the
  // process tree exits. Wait only for these transient filesystem errors;
  // persistent locks still reject and fail the E2E command (no swallowed cleanup).
  const cleanupOptions = {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 100,
  };
  await rm(runtimeDir, cleanupOptions);
  await rm(webDistDir, cleanupOptions);
}

function start(label, args, env) {
  const child = spawn(corepackCommand, [...corepackPrefix, ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  child.stdout.on("data", (chunk) =>
    process.stdout.write(`[${label}] ${redactLogChunk(chunk)}`),
  );
  child.stderr.on("data", (chunk) =>
    process.stderr.write(`[${label}] ${redactLogChunk(chunk)}`),
  );
  child.on("exit", (code, signal) => {
    if (process.exitCode === undefined && code !== null && code !== 0) {
      process.stderr.write(
        `[${label}] exited with code ${code}${signal ? ` (${signal})` : ""}\n`,
      );
      process.exitCode = code;
    }
  });
  started.push(child);
  return child;
}

function redactLogChunk(chunk) {
  return String(chunk)
    .replace(/(joinToken=)[A-Za-z0-9_-]+/g, "$1[redacted]")
    .replace(
      /("(?:hostSessionToken|hostReconnectToken|sessionToken|reconnectToken|joinToken|tokenHash)"\s*:\s*")[^"]+(")/g,
      "$1[redacted]$2",
    )
    .replace(/sha256:[a-f0-9]{64}/gi, "sha256:[redacted]")
    .replace(
      /privateDeckSnapshots|privatePayload|cardInstances|decklist/gi,
      "[redacted-field]",
    );
}

function run(command, args, env) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, ...env },
      stdio: "inherit",
      shell: false,
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

function waitForUrl(url, label) {
  const deadline = Date.now() + 60_000;
  return new Promise((resolve, reject) => {
    const poll = async () => {
      try {
        const response = await fetch(url);
        if (response.ok) {
          resolve();
          return;
        }
      } catch {
        // keep polling
      }
      if (Date.now() > deadline) {
        reject(new Error(`Timed out waiting for ${label} at ${url}`));
        return;
      }
      setTimeout(poll, 500);
    };
    void poll();
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === "object") resolve(address.port);
        else reject(new Error("Could not allocate local port"));
      });
    });
  });
}

function stopProcessTree(child) {
  return new Promise((resolve) => {
    if (!child.pid || child.killed) {
      resolve();
      return;
    }
    if (process.platform === "win32") {
      const killer = spawn(
        "taskkill.exe",
        ["/pid", String(child.pid), "/T", "/F"],
        { stdio: "ignore" },
      );
      killer.on("exit", () => resolve());
      killer.on("error", () => resolve());
      return;
    }
    child.kill("SIGTERM");
    setTimeout(() => {
      if (!child.killed) child.kill("SIGKILL");
      resolve();
    }, 1_500);
  });
}
