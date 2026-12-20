import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import {
  readFileSync,
  realpathSync,
  statSync,
  statfsSync,
  existsSync,
  symlinkSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  chmodSync,
  chownSync,
} from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as sleep } from "node:timers/promises";
import { UpdatePlan } from "./update-plan.mjs";

if (process.platform !== "linux" || process.getuid() !== 0)
  throw Error("linux_supervisor_required");
const root = "/opt/netgrid";
const state = "/var/lib/netgrid-updater";
const pause = state + "/pause";
const socket = "/run/netgrid-updater/control.sock";
const uid = Number(execFileSync("/usr/bin/id", ["-u", "netgrid"]));
const gid = Number(execFileSync("/usr/bin/id", ["-g", "netgrid"]));
if (!uid || !gid) throw Error("netgrid_user_required");
const execute = promisify(execFile);
const systemctl = (verb) =>
  execute(
    "/usr/bin/systemctl",
    [verb, "netgrid-server.service", "netgrid-web.service"],
    { timeout: 120000 },
  );

function trusted(path) {
  const info = statSync(path);
  if (info.uid !== 0 || (info.mode & 0o022) !== 0)
    throw Error("release_not_protected");
}
function identify(dir) {
  if (!dir.startsWith(root + "/") || realpathSync(dir) !== dir)
    throw Error("invalid_release_directory");
  trusted(dir);
  trusted(dir + "/build.json");
  const { revision, buildNumber, commit, dirty, updateProtocol } = JSON.parse(
    readFileSync(dir + "/build.json", "utf8"),
  );
  if (
    !/^[a-f0-9]{40}$/.test(revision) ||
    commit !== revision.slice(0, 9) ||
    updateProtocol !== 1 ||
    dirty !== false ||
    !/^[1-9][0-9]*$/.test(buildNumber)
  )
    throw Error("invalid_release_identity");
  return { dir, build: buildNumber, commit, revision };
}
function verify(release) {
  if (identify(release.dir).revision !== release.revision)
    throw Error("release_changed");
}
const host = {
  release(link) {
    const path = root + "/" + link;
    if (link === "candidate" && !existsSync(path)) return null;
    return identify(realpathSync(path));
  },
  checkCapacity() {
    const file = "/var/lib/netgrid/runtime/multiplayer/netgrid.sqlite";
    const db = statSync(file);
    if (!db.isFile() || !db.size) throw Error("update_database_missing");
    const bytes =
      db.size + (statSync(file + "-wal", { throwIfNoEntry: false })?.size ?? 0);
    const backups = "/var/lib/netgrid/runtime/backups";
    const shared = statSync(backups).dev === statSync("/tmp").dev;
    for (const dir of [backups, "/tmp"]) {
      const disk = statfsSync(dir);
      if (disk.bavail * disk.bsize < bytes * (shared ? 2 : 1))
        throw Error("update_disk_space");
    }
  },
  progress(id, phase) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw Error("progress_id_invalid");
    const file = state + "/progress-" + id + ".json";
    writeFileSync(file + ".tmp", JSON.stringify({ phase }));
    chmodSync(file + ".tmp", 0o644);
    renameSync(file + ".tmp", file);
  },
  hold() {
    writeFileSync(pause, randomBytes(16).toString("hex"), {
      flag: "wx",
      mode: 0o644,
    });
    chmodSync(pause, 0o644);
  },
  releaseHold() {
    unlinkSync(pause);
  },
  drain: (release) => ready(release),
  stop: () => systemctl("stop"),
  backup: (release) => storage(release, "backup-update"),
  probe: (release) => storage(release, "update-probe"),
  cancelMatches: (release, matches) =>
    storage(release, "update-cancel-matches", JSON.stringify(matches)),
  resume: (release, from) => storage(release, "update-resume", String(from)),
  async resumeLive(release, from) {
    // Reconfirm the admission barrier independently of the web client.
    if (!(await heldServer(release))) throw Error("update_hold_unconfirmed");
    await storage(release, "update-resume-live", String(from));
  },
  switchTo(release) {
    verify(release);
    const link = root + "/.next-" + randomBytes(12).toString("hex");
    symlinkSync(release.dir, link);
    renameSync(link, root + "/current");
  },
  async start(release) {
    verify(release);
    await systemctl("start");
    await ready(release);
    await execute("/usr/sbin/nginx", ["-t", "-c", "/etc/netgrid/nginx.conf"], {
      timeout: 15000,
    });
    const publicPage = await fetch("https://netgrid-game.de/", {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!publicPage.ok || !(await publicPage.text()).includes("/access.js"))
      throw Error("login_unavailable");
  },
};
async function storage(release, command, ...args) {
  verify(release);
  const { stdout } = await execute(
    process.execPath,
    [release.dir + "/storage-admin.mjs", command, ...args],
    {
      uid,
      gid,
      timeout: 180000,
      maxBuffer: 4194304,
      cwd: release.dir,
      env: {
        NODE_ENV: "production",
        NETGRID_RUNTIME_PROFILE: "release",
        NETGRID_DEPLOYMENT_PROFILE: "private_internet",
        NETGRID_DATA_ROOT: "/var/lib/netgrid",
        HOME: "/var/lib/netgrid",
      },
    },
  );
  const result = JSON.parse(stdout);
  if (
    command === "update-probe" &&
    (!Array.isArray(result.matches) || !result.players || !result.bindings)
  )
    throw Error("invalid_update_probe");
  if (command !== "update-probe" && !result.ok)
    throw Error("storage_command_failed");
  return result;
}
async function heldServer(release) {
  const response = await fetch("http://127.0.0.1:19125/health", {
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) return null;
  const status = await response.json();
  return status.updateHeld === true &&
    status.ok === true &&
    status.storage?.ok === true &&
    status.storage.kind === "sqlite" &&
    status.profile === "private_internet" &&
    status.build?.commit === release.commit &&
    status.build.buildNumber === release.build
    ? status
    : null;
}
async function ready(release) {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    try {
      const status = await heldServer(release);
      if (status) {
        const html = await (
          await fetch("http://127.0.0.1:19124/", {
            signal: AbortSignal.timeout(5000),
          })
        ).text();
        if (
          html.includes(
            'data-netgrid-build="' +
              status.build.productVersion +
              "/" +
              release.build +
              "/" +
              release.commit +
              '"',
          )
        )
          return;
      }
    } catch (error) {
      if (Date.now() >= deadline) throw error;
    }
    await sleep(500);
  }
  throw Error("health_timeout");
}

trusted(root);
trusted(state);
const db = new DatabaseSync(state + "/schedule.sqlite");
const plan = new UpdatePlan(db, host);
if (existsSync(pause) && plan.data.phase !== "manual") plan.finish("manual");
if (process.argv[2] === "--acknowledge-recovery") {
  await plan.acknowledgeRecovery(existsSync(pause));
  db.close();
  process.exit(0);
}
const server = createServer(async (req, res) => {
  try {
    if (req.method !== "POST" || req.url !== "/") throw Error("bad_command");
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2048) throw Error("too_large");
    }
    const result = plan.command(JSON.parse(body));
    res.end(JSON.stringify(result));
  } catch {
    res.writeHead(409);
    res.end();
  }
});
server.requestTimeout = 5000;
if (existsSync(socket)) unlinkSync(socket);
server.listen(socket, () => {
  chownSync(socket, 0, gid);
  chmodSync(socket, 0o660);
  setInterval(() => void plan.tick(), 500);
});
