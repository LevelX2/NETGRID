// Development jobs only. Runtime data and release packages have their own roots.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  lstatSync,
  mkdirSync,
  mkdtempSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const checkout = fileURLToPath(new URL("../", import.meta.url));
const areas = [
  "Temp",
  "Selfplay",
  "Tests",
  "Builds",
  "Releases",
  "Playwright",
  "Diagnostics",
  "ImageProcessing",
];

function git(cwd, args) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (args[0] === "config" && result.status === 1) return [];
    throw Error("NETGRID_WORK_GIT_FAILED " + result.stderr.trim());
  }
  return result.stdout.split("\0").slice(0, -1);
}

function contains(parent, child) {
  const rel = path.relative(parent, child);
  return (
    !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep)
  );
}

function configuredRoot(cwd, optional) {
  if (optional && !lstatSync(path.join(cwd, ".git"), { throwIfNoEntry: false }))
    return;
  const values = git(cwd, [
    "config",
    "--local",
    "--null",
    "--get-all",
    "netgrid.workRoot",
  ]);
  if (!values.length) {
    if (optional) return;
    throw Error(
      "NETGRID_WORK_ROOT_MISSING (git config --local netgrid.workRoot)",
    );
  }
  const [value] = values;
  if (
    values.length !== 1 ||
    !path.isAbsolute(value) ||
    (process.platform === "win32" && !/^[a-z]:[\\/]/i.test(value))
  )
    throw Error("NETGRID_WORK_ROOT_INVALID");
  const root = path.resolve(value);
  if (root === path.parse(root).root) throw Error("NETGRID_WORK_ROOT_INVALID");
  for (const field of git(cwd, ["worktree", "list", "--porcelain", "-z"])) {
    if (!field.startsWith("worktree ")) continue;
    const tree = field.slice("worktree ".length);
    if (contains(tree, root) || contains(root, tree))
      throw Error("NETGRID_WORK_ROOT_OVERLAP " + tree);
  }
  for (let p = root; p !== path.dirname(p); p = path.dirname(p)) {
    assertDirectory(p, false);
  }
  return root;
}

function assertDirectory(dir, allowMissing) {
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (!stat && allowMissing) return;
  if (!stat || !stat.isDirectory() || stat.isSymbolicLink())
    throw Error("NETGRID_WORK_DIRECTORY_INVALID " + dir);
}

export function workDirectories({
  cwd = checkout,
  initialize = false,
  optional = false,
} = {}) {
  const root = configuredRoot(cwd, optional && !initialize);
  if (!root) return;
  const jobs = Object.fromEntries(
    areas.map((area) => [area, path.join(root, area)]),
  );
  const backups = path.join(root, "Backups");
  const backupDirs = {
    aiEvidence: path.join(backups, "AI-Evidence"),
    runtime: path.join(backups, "Runtime"),
  };
  const dirs = [...Object.values(jobs), backups, ...Object.values(backupDirs)];
  // Inspect existing parents before creating any missing children.
  for (const dir of dirs) assertDirectory(dir, initialize);
  for (const dir of dirs) {
    if (initialize) {
      try {
        mkdirSync(dir);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
    assertDirectory(dir, false);
    accessSync(dir, constants.R_OK | constants.W_OK);
  }
  return { root, jobs, backups: backupDirs };
}

// Reusable development paths belong to a checkout, never to a user profile.
// GUI start and stop must agree on log paths even from different working dirs.
export function developmentPaths(cwd = checkout) {
  const dirs = workDirectories({ cwd, optional: true });
  if (!dirs) return;
  const id = createHash("sha256")
    .update(path.resolve(cwd))
    .digest("hex")
    .slice(0, 16);
  const local = (area, prefix) => {
    const dir = path.join(dirs.jobs[area], prefix + "-" + id);
    try {
      mkdirSync(dir);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
    assertDirectory(dir, false);
    accessSync(dir, constants.R_OK | constants.W_OK);
    return dir;
  };
  return {
    diagnostics: local("Diagnostics", "dev"),
    temp: local("Temp", "dev"),
    compile: local("Builds", "node"),
    webpack: local("Builds", "webpack"),
  };
}

// Unconfigured development checkouts keep their native temporary paths.
export function jobParent(area, cwd = checkout) {
  if (!areas.includes(area)) throw Error("NETGRID_WORK_AREA_INVALID");
  return workDirectories({ cwd, optional: true })?.jobs[area];
}

export function createJobDirectory(area, { cwd = checkout } = {}) {
  if (!areas.includes(area)) throw Error("NETGRID_WORK_AREA_INVALID");
  const { jobs } = workDirectories({ cwd });
  return mkdtempSync(path.join(jobs[area], "job-"));
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === "dev" && !args.length) {
      // ASCII also works with Windows PowerShell's native command encoding.
      console.log(
        JSON.stringify(developmentPaths() ?? {}).replace(
          /[^\x20-\x7e]/g,
          (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
        ),
      );
    } else if (command === "create" && args.length === 1) {
      console.log(createJobDirectory(args[0]));
    } else if (["init", "check"].includes(command) && !args.length) {
      console.log(
        JSON.stringify(
          workDirectories({ initialize: command === "init" }),
          null,
          2,
        ),
      );
    } else {
      throw Error(
        "Aufruf: node scripts/netgrid-work.mjs init | check | dev | create <Bereich>",
      );
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
