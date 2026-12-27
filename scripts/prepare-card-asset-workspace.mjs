import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { deliverCardAssets } from "./card-asset-delivery.mjs";
import { readDeliverySelection } from "./lib/card-asset-delivery-selection.mjs";
import {
  readCardAssetWorkspace,
  writeCardAssetWorkspaceConfig,
} from "./lib/card-asset-workspace.mjs";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import { collectProductionBindings } from "./lib/card-production-bindings.mjs";

export async function prepareWorkspace({
  root = path.resolve(import.meta.dirname, ".."),
  cache = process.env.NETGRID_ASSET_CACHE ??
    path.join(os.homedir(), ".netgrid", "card-assets"),
  profile = "web",
  fetcher,
} = {}) {
  if (
    !["web", "full", "draft", "startup"].includes(profile) ||
    !path.isAbsolute(cache)
  )
    throw Error("CARD_ASSET_PREPARE_ARGUMENT");
  const target = path.join(root, "output", "card-asset-selection");
  const store = path.join(cache, "store");
  if (profile === "startup") {
    const active = readCardAssetWorkspace({ root });
    const selected = readDeliverySelection(root);
    // Never replace a draft during an ordinary local start. Every requested
    // image remains bound to its digest by the runtime resolver.
    if (active.mode === "draft") {
      if (!active.gameVersion || !active.productionVersion)
        throw Error("CARD_ASSET_DRAFT_INCOMPLETE");
      return { mode: active.mode, unchanged: true };
    }
    if (active.gameVersion === selected.game.indexSha256)
      return { mode: active.mode, unchanged: true };
    profile = active.productionVersion ? "full" : "web";
  }
  const mode = profile === "draft" ? "draft" : "packages";
  const selections = {};
  const results = [];
  for (const kind of profile === "web" ? ["game"] : ["game", "production"]) {
    const start = Date.now();
    const collect =
      kind === "game" ? collectCardAssetBindings : collectProductionBindings;
    const { bindings, issues } = await collect({
      root,
      verifyFiles: false,
      requireComplete: true,
    });
    if (issues.length)
      throw Error("CARD_ASSET_PREPARE_BINDINGS:" + kind + ":" + issues[0].code);
    const result = await deliverCardAssets({
      root,
      kind,
      store,
      packages: path.join(cache, "packages", kind),
      target,
      current: bindings,
      fetcher,
    });
    const { indexFile, indexSha, basis } = result;
    selections[kind] = { indexFile, indexSha, basis, target };
    results.push({ ...result, elapsedMs: Date.now() - start });
  }
  // Publish only after every requested selection has passed synchronization.
  writeCardAssetWorkspaceConfig({
    root,
    profile: profile === "draft" ? "full" : profile,
    mode,
    ...selections,
  });
  return { mode, results };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  if (process.argv.length > 3) throw Error("CARD_ASSET_PREPARE_ARGUMENT");
  prepareWorkspace({ profile: process.argv[2] })
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
