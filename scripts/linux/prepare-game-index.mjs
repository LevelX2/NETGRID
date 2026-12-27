import {
  constants,
  copyFileSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readDeliverySelection } from "../lib/card-asset-delivery-selection.mjs";
import { isAssetPublicationHeader } from "../lib/card-asset-publication-contract.mjs";
import { resolveSelection } from "../sync-card-assets.mjs";
import {
  createPublicAssetReader,
  assertCurrentReleaseAssets,
} from "../fetch-card-assets.mjs";

const fail = (code) => {
  throw Error("linux_game_index_invalid:" + code);
};
const inside = (base, file) => {
  const rel = path.relative(base, file);
  return (
    rel === "" ||
    (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep))
  );
};
async function currentBindings(root) {
  const { collectCardAssetBindings } =
    await import("../lib/card-asset-bindings.mjs");
  const inventory = await collectCardAssetBindings({
    root,
    verifyFiles: false,
    requireComplete: true,
  });
  if (inventory.issues.length) fail("current_bindings");
  return inventory.bindings;
}
export function validateLinuxGameIndex({ root, indexFile, current }) {
  root = path.resolve(root);
  if (!path.isAbsolute(indexFile ?? "") || !Array.isArray(current))
    fail("explicit_index_and_bindings_required");
  indexFile = path.resolve(indexFile);
  const chosen = readDeliverySelection(root).game;
  const stat = lstatSync(indexFile);
  if (
    !stat.isFile() ||
    stat.isSymbolicLink() ||
    realpathSync(indexFile) !== indexFile ||
    path.basename(indexFile) !== chosen.indexName ||
    stat.size !== chosen.indexByteSize
  )
    fail("file_name_size_or_path");
  const selection = resolveSelection({
    indexFile,
    indexSha: chosen.indexSha256,
    basis: chosen.imageBasis,
    kind: "game",
    current,
  });
  if (
    !isAssetPublicationHeader(selection.index, "game") ||
    selection.index.releaseTag !== chosen.releaseTag
  )
    fail("published_index");
  return {
    indexFile,
    selection,
    gameAssets: { ...chosen, bindingCount: selection.proof.bindings.length },
  };
}
export async function collectLinuxGameIndex({ root, indexFile }) {
  return validateLinuxGameIndex({
    root,
    indexFile,
    current: await currentBindings(root),
  });
}
// Prepare one tiny public TEXT index; never request ZIP bytes.
export async function prepareLinuxGameIndex({
  root,
  out,
  indexFile,
  fetcher = globalThis.fetch,
  fetchMetadata,
  current,
}) {
  root = realpathSync(path.resolve(root));
  out = path.resolve(out);
  if (
    inside(out, root) ||
    (inside(root, out) && !inside(path.join(root, "output"), out)) ||
    out === path.join(root, "output")
  )
    fail("output_location");
  if (lstatSync(out, { throwIfNoEntry: false })) fail("output_exists");
  const parent = path.dirname(out);
  mkdirSync(parent, { recursive: true });
  if (realpathSync(parent) !== parent) fail("output_redirect");
  current ??= await currentBindings(root);
  const chosen = readDeliverySelection(root).game;
  const stage = mkdtempSync(path.join(parent, ".linux-game-index-"));
  const target = path.join(stage, chosen.indexName);
  try {
    let reader;
    if (indexFile) {
      validateLinuxGameIndex({ root, indexFile, current });
      copyFileSync(indexFile, target, constants.COPYFILE_EXCL);
    } else {
      reader = createPublicAssetReader(fetcher, fetchMetadata);
      await reader.getAsset(
        chosen.releaseTag,
        "game",
        {
          name: chosen.indexName,
          sha256: chosen.indexSha256,
          byteSize: chosen.indexByteSize,
        },
        stage,
      );
    }
    const proof = validateLinuxGameIndex({ root, indexFile: target, current });
    if (reader)
      assertCurrentReleaseAssets(
        proof.selection.index,
        (await reader.getRelease(chosen.releaseTag, "game")).assets,
      );
    if (lstatSync(out, { throwIfNoEntry: false })) fail("output_exists");
    renameSync(stage, out);
    return {
      indexFile: path.join(out, chosen.indexName),
      gameAssets: proof.gameAssets,
    };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// Copy only the software-side game binding and exact executable helper closure.
// The caller has already checked the complete current index in the extracted
// source. Never copy a consumer directory, production index, archive or WebP.
export const linuxInstalledAssetPaths = Object.freeze([
  "data/card-assets/delivery-selection.json",
  "scripts/card-asset-delivery.mjs",
  "scripts/fetch-card-assets.mjs",
  "scripts/package-card-assets.mjs",
  "scripts/sync-card-assets.mjs",
  "scripts/lib/card-asset-delivery-selection.mjs",
  "scripts/lib/card-asset-publication-contract.mjs",
  "scripts/lib/card-asset-zip.mjs",
  "scripts/lib/card-asset-image-validation.mjs",
  "scripts/lib/card-production-bindings.mjs",
  "scripts/lib/card-asset-workspace.mjs",
  "scripts/linux/prepare-game-assets.mjs",
  "scripts/linux/update-game-assets.mjs",
]);
export function packageLinuxGameAssets({ root, out, selectedGame }) {
  root = realpathSync(root);
  out = realpathSync(out);
  const proof = validateLinuxGameIndex({
    root,
    indexFile: selectedGame.indexFile,
    current: selectedGame.selection.proof.bindings,
  });
  function copy(relative, destination = relative) {
    const source = path.join(root, relative);
    if (!lstatSync(source).isFile() || realpathSync(source) !== source)
      fail("source_file");
    const file = path.join(out, destination);
    mkdirSync(path.dirname(file), { recursive: true });
    if (realpathSync(path.dirname(file)) !== path.dirname(file))
      fail("destination_redirect");
    copyFileSync(source, file, constants.COPYFILE_EXCL);
  }
  for (const file of linuxInstalledAssetPaths) copy(file);
  copy("scripts/linux/update-game-assets.mjs", "update-game-assets.mjs");
  copy(
    "scripts/linux/update-game-assets.mjs",
    "updater/update-game-assets.mjs",
  );
  const packagedIndex = path.join(
    out,
    "game-assets",
    proof.gameAssets.indexName,
  );
  mkdirSync(path.dirname(packagedIndex), { recursive: true });
  if (realpathSync(path.dirname(packagedIndex)) !== path.dirname(packagedIndex))
    fail("destination_redirect");
  copyFileSync(proof.indexFile, packagedIndex, constants.COPYFILE_EXCL);
  validateLinuxGameIndex({
    root: out,
    indexFile: packagedIndex,
    current: proof.selection.proof.bindings,
  });
  return proof.gameAssets;
}

export async function main(args, fetchMetadata) {
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i],
      value = args[i + 1];
    if (!["--root", "--out", "--index"].includes(key) || !value || options[key])
      fail("arguments");
    options[key] = value;
  }
  if (!options["--root"] || !options["--out"]) fail("required_root_out");
  const result = await prepareLinuxGameIndex({
    root: options["--root"],
    fetchMetadata,
    out: options["--out"],
    indexFile: options["--index"]
      ? path.resolve(options["--index"])
      : undefined,
  });
  console.log(JSON.stringify(result));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2));
