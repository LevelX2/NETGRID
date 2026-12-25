import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scripts = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(scripts);
const owner = process.env.CODEX_THREAD_ID;
const [mode, requested, name, base] = process.argv.slice(2);
const profile = requested?.toLowerCase();
const marker = "netgrid.worktreeProfile";

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  }).trimEnd();
}

function rules(kind) {
  const result = ["/*"];
  if (kind !== "ai") result.push("!/data/scenarios/ai-decision-checkpoints/");
  const dirs = ["data/card-assets", "docs/ui-designsets"];
  if (kind !== "web") dirs.unshift("data/local-assets");
  for (const dir of dirs) {
    for (const ext of ["webp", "png", "jpg", "jpeg"])
      result.push(`!/${dir}/**/*.${ext}`);
  }
  if (kind === "web") result.push("/data/card-assets/localized/de/rendered/**");
  return result;
}

function apply(dir, kind) {
  if (kind === "full") git(dir, "sparse-checkout", "disable");
  else
    git(
      dir,
      "sparse-checkout",
      "set",
      "--no-cone",
      "--no-sparse-index",
      ...rules(kind),
    );
}

function create() {
  if (
    !/^[a-z0-9][a-z0-9_-]*$/i.test(name ?? "") ||
    /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(name)
  )
    throw new Error("NETGRID_WORKTREE_NAME_INVALID");
  const dir = path.join(os.homedir(), ".codex", "worktrees", name, "NETGRID");
  for (const parent of [path.dirname(path.dirname(dir)), path.dirname(dir)]) {
    if (fs.lstatSync(parent, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error("NETGRID_WORKTREE_LINKED_PARENT");
  }
  if (fs.lstatSync(dir, { throwIfNoEntry: false }))
    throw new Error("NETGRID_WORKTREE_EXISTS");
  const commit = git(
    root,
    "rev-parse",
    "--verify",
    "--end-of-options",
    base + "^{commit}",
  );
  git(
    root,
    "worktree",
    "add",
    "--no-checkout",
    "-b",
    "codex/" + name,
    dir,
    commit,
  );
  // Register before populating so even interrupted checkouts have an owner.
  execFileSync(
    process.execPath,
    [path.join(scripts, "register-netgrid-worktree.mjs")],
    { cwd: dir, stdio: "inherit" },
  );
  if (profile === "full")
    git(dir, "config", "--worktree", "core.sparseCheckout", "false");
  else apply(dir, profile);
  git(dir, "read-tree", "-mu", "HEAD");
  git(dir, "config", "--worktree", marker, profile);
  console.log(dir);
}

function expand() {
  const dir = git(process.cwd(), "rev-parse", "--show-toplevel");
  const admin = git(dir, "rev-parse", "--absolute-git-dir");
  const common = git(
    dir,
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  );
  if (
    path.resolve(admin) === path.resolve(common) ||
    fs.realpathSync(common) !==
      fs.realpathSync(
        git(root, "rev-parse", "--path-format=absolute", "--git-common-dir"),
      ) ||
    fs.readFileSync(path.join(admin, "netgrid-owner-thread"), "utf8").trim() !==
      owner
  )
    throw new Error("NETGRID_WORKTREE_OWNER_CONFLICT");
  const current = git(dir, "config", "--worktree", "--get", marker);
  if (!["standard", "ai", "web", "full"].includes(current))
    throw new Error("NETGRID_WORKTREE_UNMANAGED");
  if (current === profile || current === "full" || profile === "standard")
    return;
  if (
    git(dir, "sparse-checkout", "list").split(/\r?\n/).join("\n") !==
    rules(current).join("\n")
  )
    throw new Error("NETGRID_WORKTREE_CUSTOM_RULES");
  if (git(dir, "status", "--porcelain", "--untracked-files=normal"))
    throw new Error("NETGRID_WORKTREE_DIRTY");
  // Combining AI and Web requires both sets. Never narrow a checkout.
  const next = current === "standard" ? profile : "full";
  apply(dir, next);
  git(dir, "config", "--worktree", marker, next);
  console.log(next);
}

if (
  ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE"].some(
    (key) => process.env[key],
  )
)
  throw new Error("NETGRID_WORKTREE_GIT_OVERRIDE");
if (mode === "rules") {
  if (!["standard", "ai", "web", "full"].includes(profile))
    throw new Error("NETGRID_WORKTREE_PROFILE_INVALID");
  if (profile === "full" || name !== undefined || base !== undefined)
    throw new Error("NETGRID_WORKTREE_SPARSE_RULES_INVALID");
  // Read-only bootstrap before any checkout or owner registration.
  console.log(rules(profile).join("\n"));
} else {
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(owner ?? ""))
    throw new Error("NETGRID_WORKTREE_THREAD_ID_INVALID");
  if (!["standard", "ai", "web", "full"].includes(profile))
    throw new Error("NETGRID_WORKTREE_PROFILE_INVALID");
  // Git must already isolate settings. Never migrate existing checkouts implicitly.
  if (
    git(
      root,
      "config",
      "--local",
      "--bool",
      "--get",
      "extensions.worktreeConfig",
    ) !== "true"
  )
    throw new Error("NETGRID_WORKTREE_CONFIG_REQUIRED");
  if (mode === "new") create();
  else if (mode === "expand") expand();
  else throw new Error("NETGRID_WORKTREE_MODE_INVALID");
}
