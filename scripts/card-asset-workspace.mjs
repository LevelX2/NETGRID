import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  readCardAssetWorkspace,
  writeCardAssetWorkspaceConfig,
} from "./lib/card-asset-workspace.mjs";
import { resolveSelection, verifyCardAssets } from "./sync-card-assets.mjs";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import { collectProductionBindings } from "./lib/card-production-bindings.mjs";
function error(detail) {
  throw Error("CARD_ASSET_WORKSPACE_ARGUMENT:" + detail);
}
export async function main(args) {
  const option = {};
  if (args.shift() !== "configure") error("configure");
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i],
      value = args[i + 1];
    if (
      ![
        "--root",
        "--mode",
        "--profile",
        "--basis",
        "--game-basis",
        "--production-basis",
        "--store",
        "--target",
        "--game-index",
        "--game-index-sha256",
        "--production-index",
        "--production-index-sha256",
      ].includes(flag) ||
      !value ||
      value.startsWith("--") ||
      flag in option
    )
      error(flag);
    option[flag] = value;
  }
  const root = path.resolve(
    option["--root"] ?? path.resolve(import.meta.dirname, ".."),
  );
  const mode = option["--mode"],
    profile = option["--profile"];
  if (
    !["git", "packages", "draft"].includes(mode) ||
    !["standard", "ai", "web", "full"].includes(profile)
  )
    error("mode/profile");
  const selections = { game: null, production: null };
  if (mode === "git") {
    if (
      Object.keys(option).some(
        (k) => !["--root", "--mode", "--profile"].includes(k),
      )
    )
      error("git-selection");
  } else {
    if ((profile === "web" || profile === "full") && !option["--game-index"])
      error("game-index");
    if (
      mode === "draft" &&
      (profile !== "full" || !option["--production-index"])
    )
      error("full-draft-production");
    if (profile !== "full" && option["--production-index"])
      error("production-requires-full");
    if (
      option["--basis"] &&
      (option["--game-basis"] || option["--production-basis"])
    )
      error("conflicting_shared_and_kind_basis");
    for (const kind of ["game", "production"]) {
      if (!option["--" + kind + "-index"]) {
        if (
          option["--" + kind + "-index-sha256"] ||
          option["--" + kind + "-basis"]
        )
          error("index-without-path");
        continue;
      }
      if (
        !(option["--" + kind + "-basis"] ?? option["--basis"]) ||
        !option["--store"] ||
        !option["--target"] ||
        !option["--" + kind + "-index-sha256"]
      )
        error("selection-arguments");
      const selection = {
        indexFile: path.resolve(option["--" + kind + "-index"]),
        indexSha: option["--" + kind + "-index-sha256"],
        basis: option["--" + kind + "-basis"] ?? option["--basis"],
        target: path.resolve(option["--target"]),
      };
      const current = await (kind === "game"
        ? collectCardAssetBindings({
            root,
            verifyFiles: false,
            requireComplete: true,
          })
        : collectProductionBindings({
            root,
            verifyFiles: false,
            requireComplete: true,
          }));
      if (current.issues.length) error("current-binding-inventory");
      const resolved = resolveSelection({
        ...selection,
        kind,
        current: current.bindings,
      });
      const proof = await verifyCardAssets({
        root,
        store: option["--store"],
        target: selection.target,
        selection: resolved,
      });
      if (proof.errors.length) error(JSON.stringify(proof.errors));
      selections[kind] = selection;
    }
  }
  writeCardAssetWorkspaceConfig({ root, mode, profile, ...selections });
  const w = readCardAssetWorkspace({ root });
  console.log(
    JSON.stringify({
      mode: w.mode,
      profile: w.profile,
      gameVersion: w.gameVersion,
      productionVersion: w.productionVersion,
      draftRoot: w.draftRoot,
    }),
  );
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
