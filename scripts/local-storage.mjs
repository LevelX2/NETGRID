// Preloaded only by development storage commands. Installed server bundles
// use their own runtime paths and never depend on the checkout or Git.
import { isMainThread } from "node:worker_threads";
import { developmentPaths } from "./netgrid-work.mjs";

if (
  isMainThread &&
  !process.env.NETGRID_STORAGE_BACKUP_DIR?.trim() &&
  process.env.NETGRID_RUNTIME_PROFILE?.trim().toLowerCase() !== "release"
) {
  const paths = developmentPaths();
  if (paths) process.env.NETGRID_STORAGE_BACKUP_DIR = paths.runtimeBackup;
}
