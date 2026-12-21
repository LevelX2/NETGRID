import { spawn, spawnSync } from "node:child_process";
import { createServer, Socket } from "node:net";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import { jobParent } from "./netgrid-work.mjs";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");
const { values } = parseArgs({
  options: {
    release: { type: "string", default: "output/windows-release" },
    "installer-input": {
      type: "string",
      default: "output/windows-installer-input",
    },
  },
});
const releaseRoot = path.resolve(projectRoot, values.release);
const installerInput = path.resolve(projectRoot, values["installer-input"]);
const scratch = mkdtempSync(
  path.join(jobParent("Releases") ?? tmpdir(), "netgrid-launcher-smoke-"),
);
const programRoot = path.join(scratch, "program");
const dataRoot = path.join(scratch, "data");
const serverPort = await freePort();
let webPort = await freePort();
while (webPort === serverPort) webPort = await freePort();
const serverUrl = `http://127.0.0.1:${serverPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;

try {
  cpSync(releaseRoot, programRoot, { recursive: true });
  copyFile(
    path.join(installerInput, "runtime", "node", "node.exe"),
    path.join(programRoot, "runtime", "node", "node.exe"),
  );
  copyFile(
    path.join(installerInput, "launcher", "NETGRID.exe"),
    path.join(programRoot, "NETGRID.exe"),
  );
  const runtimeConfig = path.join(
    installerInput,
    "runtime-config",
    "NETGRID.RuntimeConfig.exe",
  );
  run(runtimeConfig, [
    "initialize",
    "--data-root",
    dataRoot,
    "--program-root",
    programRoot,
    "--template",
    path.join(releaseRoot, "config", "runtime.env.example"),
    "--server-port",
    String(serverPort),
    "--web-port",
    String(webPort),
    "--state-file",
    path.join(scratch, "install-state.json"),
  ]);
  const environmentPath = path.join(dataRoot, "config", "runtime.env");
  const settings = readFileSync(environmentPath, "utf8").split(/\r?\n/);
  for (const assignment of [
    `PORT=${webPort}`,
    `NETGRID_SERVER_PORT=${serverPort}`,
    `NETGRID_LAUNCHER_WEB_URL=${webUrl}`,
    `NETGRID_LAUNCHER_SERVER_URL=${serverUrl}`,
    `NETGRID_WEB_BASE_URL=${webUrl}`,
    `NETGRID_SERVER_BASE_URL=${serverUrl}`,
  ]) {
    if (!settings.includes(assignment))
      throw new Error(`launcher_smoke_network_mismatch:${assignment}`);
  }

  const launcher = spawn(
    path.join(programRoot, "NETGRID.exe"),
    [
      "--headless-smoke",
      "--program-root",
      programRoot,
      "--environment-file",
      environmentPath,
    ],
    {
      cwd: programRoot,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const output = await waitForExit(launcher, 300_000);
  if (output.exitCode !== 0)
    throw new Error(`launcher_smoke_failed:${output.exitCode}:${output.text}`);
  if (
    !existsSync(path.join(dataRoot, "runtime", "multiplayer", "netgrid.sqlite"))
  )
    throw new Error("launcher_smoke_sqlite_missing");
  const serverLog = readFileSync(
    path.join(dataRoot, "runtime", "logs", "launcher-server.log"),
    "utf8",
  );
  if (!serverLog.includes("server stopping (launcher)"))
    throw new Error("launcher_graceful_server_stop_missing");
  await assertPortClosed(serverPort);
  await assertPortClosed(webPort);
  const secret = /^NETGRID_TOKEN_SALT=(.+)$/m.exec(
    readFileSync(environmentPath, "utf8"),
  )?.[1];
  if (!secret) throw new Error("launcher_diagnostics_secret_missing");
  const logs = path.join(dataRoot, "runtime", "logs");
  writeFileSync(
    path.join(logs, "launcher-sensitive.log"),
    `NETGRID_TOKEN_SALT=${secret}\nraw=${secret}\n`,
  );
  writeFileSync(path.join(dataRoot, "runtime", "private.sqlite"), "database");
  mkdirSync(path.join(dataRoot, "card-images"), { recursive: true });
  writeFileSync(path.join(dataRoot, "card-images", "private.png"), "image");
  const diagnostics = path.join(scratch, "diagnostics.zip");
  run(path.join(programRoot, "NETGRID.exe"), [
    "--export-diagnostics",
    diagnostics,
    "--program-root",
    programRoot,
    "--environment-file",
    environmentPath,
  ]);
  const extracted = path.join(scratch, "diagnostics");
  mkdirSync(extracted);
  run("tar.exe", ["-xf", diagnostics, "-C", extracted]);
  const diagnosticFiles = collectFiles(extracted);
  const diagnosticText = diagnosticFiles
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  if (
    diagnosticText.includes(secret) ||
    /\.sqlite$|private\.png$/i.test(diagnosticFiles.join("\n"))
  )
    throw new Error("launcher_diagnostics_leak");
  if (!diagnosticText.includes("<redacted>"))
    throw new Error("launcher_diagnostics_redaction_missing");
  process.stdout.write(
    `WINDOWS_LAUNCHER_SMOKE_OK ports=${serverPort},${webPort} recoveryAttempts=1 diagnostics=redacted\n`,
  );
} finally {
  grantCleanupAccess(scratch);
  rmSync(scratch, { recursive: true, force: true });
}

function copyFile(source, target) {
  if (!existsSync(source))
    throw new Error(`launcher_smoke_input_missing:${source}`);
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(source, target);
}

function collectFiles(root) {
  const result = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) result.push(...collectFiles(target));
    else if (entry.isFile()) result.push(target);
  }
  return result;
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `launcher_smoke_command_failed:${result.status}:${result.stderr}`,
    );
}

function waitForExit(child, timeoutMs) {
  return new Promise((resolvePromise, reject) => {
    let text = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`launcher_smoke_timeout:${text}`));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => {
      text = `${text}${chunk}`.slice(-12_000);
    });
    child.stderr.on("data", (chunk) => {
      text = `${text}${chunk}`.slice(-12_000);
    });
    child.once("error", reject);
    child.once("exit", (exitCode) => {
      clearTimeout(timer);
      resolvePromise({ exitCode, text });
    });
  });
}

function freePort() {
  return new Promise((resolvePromise, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("launcher_smoke_port_resolution_failed"));
        return;
      }
      server.close((error) => {
        if (error) reject(error);
        else if ([3100, 8787].includes(address.port))
          reject(new Error("launcher_smoke_reserved_port"));
        else resolvePromise(address.port);
      });
    });
  });
}

async function assertPortClosed(port) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const closed = await new Promise((resolvePromise) => {
      const socket = new Socket();
      socket.once("connect", () => {
        socket.destroy();
        resolvePromise(false);
      });
      socket.once("error", () => resolvePromise(true));
      socket.connect(port, "127.0.0.1");
    });
    if (closed) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
  }
  throw new Error(`launcher_smoke_port_still_open:${port}`);
}

function grantCleanupAccess(target) {
  if (process.platform !== "win32" || !existsSync(target)) return;
  spawnSync(
    "icacls.exe",
    [target, "/grant", "*S-1-5-32-545:(OI)(CI)F", "/T", "/C"],
    {
      windowsHide: true,
      stdio: "ignore",
    },
  );
}
