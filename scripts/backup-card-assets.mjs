import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { backupPublication } from "./lib/card-asset-backup.mjs";
import { prepareFromArgs } from "./prepare-card-asset-publication.mjs";

export function readCloudQuota() {
  // Windows PowerShell projects WinRT directly. PowerShell 7 runs the sync checks.
  const powershell = path.join(
    process.env.SystemRoot,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  try {
    return JSON.parse(
      execFileSync(
        powershell,
        [
          "-NoProfile",
          "-NonInteractive",
          "-File",
          path.join(import.meta.dirname, "get-card-asset-quota.ps1"),
        ],
        {
          windowsHide: true,
          timeout: 30000,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        },
      ),
    );
  } catch (error) {
    throw Error(
      "asset_backup_quota_unavailable:" +
        (error.code ?? error.status ?? "response"),
      { cause: error },
    );
  }
}

function personalDrive() {
  if (
    process.platform !== "win32" ||
    !process.env.OneDriveConsumer ||
    !path.isAbsolute(process.env.OneDriveConsumer)
  )
    throw Error("asset_backup_personal_windows_required");
  const user = process.env.OneDriveConsumer;
  if (realpathSync(user) !== user) throw Error("asset_backup_account_redirect");
  const base = path.join(user, "NETGRID", "Sicherungen", "Bildbestand");
  const waitForSync = (files) =>
    execFileSync(
      "pwsh.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-File",
        path.join(import.meta.dirname, "check-card-asset-onedrive.ps1"),
      ],
      {
        input: JSON.stringify({ base, files }),
        windowsHide: true,
        timeout: 1850000,
      },
    );
  waitForSync([]);
  return { user, base, waitForSync, readCloudQuota };
}
async function current(root) {
  const inventory = {};
  for (const [kind, collector] of [
    [
      "game",
      (await import("./lib/card-asset-bindings.mjs")).collectCardAssetBindings,
    ],
    [
      "production",
      (await import("./lib/card-production-bindings.mjs"))
        .collectProductionBindings,
    ],
  ]) {
    const result = await collector({
      root,
      verifyFiles: false,
      requireComplete: true,
    });
    if (result.issues.length)
      throw Error(
        "asset_backup_inventory:" +
          kind +
          ":" +
          JSON.stringify(result.issues.slice(0, 3)),
      );
    inventory[kind] = result.bindings;
  }
  return inventory;
}
export async function runBackup(args, connect = personalDrive) {
  let options;
  if (args[0] === "stage") {
    const { root, selected, plan, out } = await prepareFromArgs(args.slice(1));
    const planSha = createHash("sha256")
      .update(JSON.stringify(plan, null, 2) + "\n")
      .digest("hex");
    console.error("publication-plan.json SHA-256 " + planSha);
    const inventory = {},
      dirs = {};
    for (const [kind, draft] of Object.entries(selected)) {
      inventory[kind] = draft.current;
      dirs[kind] = path.dirname(draft.indexFile);
    }
    options = {
      root,
      inventory,
      dirs,
      planSha,
      planFile: path.join(out, "publication-plan.json"),
    };
  } else {
    const { values: v } = parseArgs({
      args,
      options: {
        root: { type: "string" },
        plan: { type: "string" },
        "plan-sha256": { type: "string" },
        "game-dir": { type: "string" },
        "production-dir": { type: "string" },
        "verify-only": { type: "boolean" },
        folder: { type: "string" },
        "manifest-sha256": { type: "string" },
      },
    });
    const verifyOnly = v["verify-only"] === true;
    if (
      !v["plan-sha256"] ||
      (verifyOnly
        ? !v["manifest-sha256"] ||
          v.plan ||
          v["game-dir"] ||
          v["production-dir"]
        : !v.plan || v.folder || v["manifest-sha256"])
    )
      throw Error("asset_backup_arguments");
    const root = path.resolve(v.root ?? path.join(import.meta.dirname, ".."));
    options = {
      root,
      inventory: await current(root),
      planFile: v.plan,
      planSha: v["plan-sha256"],
      verifyOnly,
      manifestSha: v["manifest-sha256"],
      folder: v.folder,
      dirs: { game: v["game-dir"], production: v["production-dir"] },
    };
  }
  const drive = connect();
  const output = path.join(options.root, "output");
  const dir = path.join(output, "asset-backup");
  if (
    realpathSync(options.root) !== options.root ||
    dir.toLowerCase().startsWith(drive.user.toLowerCase() + path.sep)
  )
    throw Error("asset_backup_proof_directory");
  for (const folder of [output, dir]) {
    if (!existsSync(folder)) mkdirSync(folder);
    if (realpathSync(folder) !== folder)
      throw Error("asset_backup_proof_directory");
  }
  const proof = await backupPublication({ ...options, ...drive });
  proof.verifiedAt = new Date().toISOString();
  const report = path.join(dir, proof.planSha256 + "-" + Date.now() + ".json");
  writeFileSync(report, JSON.stringify(proof, null, 2) + "\n", {
    flag: "wx",
    flush: true,
  });
  return { ...proof, report };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  runBackup(process.argv.slice(2))
    .then((proof) => console.log(JSON.stringify(proof)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
