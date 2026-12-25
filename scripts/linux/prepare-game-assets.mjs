import {
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { readLinuxGameBinding } from "./update-game-assets.mjs";
import { deliverCardAssets } from "../card-asset-delivery.mjs";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
function directory(dir) {
  dir = path.resolve(dir);
  const parent = path.dirname(dir);
  if (parent !== dir) directory(parent);
  try {
    mkdirSync(dir);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  const stat = lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || realpathSync(dir) !== dir)
    throw Error("linux_game_cache_directory_invalid");
  return dir;
}
function assertCachedIndex(file, binding) {
  const stat = lstatSync(file),
    expected = binding.gameAssets;
  if (
    !stat.isFile() ||
    stat.isSymbolicLink() ||
    realpathSync(file) !== file ||
    stat.size !== expected.indexByteSize ||
    sha(readFileSync(file)) !== expected.indexSha256
  )
    throw Error("linux_game_cache_index_invalid");
}
// The signed release already contains the exact public index, proven against
// the current game collector during build. Seed only these pinned text bytes;
// the shared delivery core reads/downloads only archives missing current hashes.
export async function prepareLinuxGameAssets({
  root,
  cache,
  fetcher = globalThis.fetch,
}) {
  root = realpathSync(root);
  cache = path.resolve(cache);
  if (
    cache === root ||
    cache.startsWith(root + path.sep) ||
    root.startsWith(cache + path.sep)
  )
    throw Error("linux_game_cache_root_invalid");
  const binding = readLinuxGameBinding(root);
  const packages = directory(path.join(cache, "packages"));
  const file = path.join(packages, binding.gameAssets.indexName);
  if (lstatSync(file, { throwIfNoEntry: false }))
    assertCachedIndex(file, binding);
  else {
    const stage = mkdtempSync(path.join(packages, ".game-index-"));
    try {
      const temp = path.join(stage, binding.gameAssets.indexName);
      writeFileSync(temp, readFileSync(binding.indexFile), { flag: "wx" });
      assertCachedIndex(temp, binding);
      try {
        linkSync(temp, file);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        assertCachedIndex(file, binding);
      }
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
  return deliverCardAssets({
    root,
    kind: "game",
    store: path.join(cache, "store"),
    packages,
    target: path.join(cache, "selection"),
    current: binding.bindings,
    fetcher,
  });
}
function parseArgs(args) {
  if (
    args.length !== 4 ||
    args[0] !== "--root" ||
    args[2] !== "--cache" ||
    !args[1] ||
    !args[3]
  )
    throw Error("linux_game_preparation_arguments");
  return { root: args[1], cache: args[3] };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  prepareLinuxGameAssets(parseArgs(process.argv.slice(2)))
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
