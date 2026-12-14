import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const thread = process.env.CODEX_THREAD_ID;
if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(thread ?? ""))
  throw new Error("NETGRID_WORKTREE_THREAD_ID_INVALID");

function gitPath(flag) {
  return fs.realpathSync(
    execFileSync("git", ["rev-parse", "--path-format=absolute", flag], {
      encoding: "utf8",
      windowsHide: true,
    }).trim(),
  );
}

const admin = gitPath("--git-dir");
if (path.dirname(admin) !== path.join(gitPath("--git-common-dir"), "worktrees"))
  throw new Error("NETGRID_LINKED_WORKTREE_REQUIRED");
const marker = path.join(admin, "netgrid-owner-thread");
try {
  fs.writeFileSync(marker, thread + "\n", { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  if (
    !fs.lstatSync(marker).isFile() ||
    fs.readFileSync(marker, "utf8").trim() !== thread
  )
    throw new Error("NETGRID_WORKTREE_OWNER_CONFLICT");
}
