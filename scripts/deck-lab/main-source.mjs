import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");

// Read before importing the planner: its catalogue and rule constants are cached.
export function mainSource(directory = root) {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: directory,
      windowsHide: true,
      encoding: "utf8",
    }).trim();
  if (
    directory !==
      resolve(
        git("rev-parse", "--path-format=absolute", "--git-common-dir"),
        "..",
      ) ||
    git("branch", "--show-current") !== "main"
  )
    throw Error("lab_refresh_main_required");
  const revision = git("rev-parse", "HEAD");
  if (revision !== git("rev-parse", "refs/heads/main"))
    throw Error("lab_refresh_main_changed");
  if (
    git(
      "status",
      "--porcelain",
      "--",
      "packages",
      "scripts",
      "data",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "tsconfig.base.json",
    )
  )
    throw Error("lab_refresh_source_dirty");
  return revision;
}
