import { createHash } from "node:crypto";
import {
  createReadStream,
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
import { readDeliverySelection } from "./lib/card-asset-delivery-selection.mjs";
import { isAssetPublicationHeader } from "./lib/card-asset-publication-contract.mjs";
import {
  writeCardAssetWorkspaceConfig,
  workspaceDraftPath,
  workspaceConfigPath,
} from "./lib/card-asset-workspace.mjs";
import {
  assertCardAssetSyncRoots,
  resolveSelection,
  syncCardAssets,
} from "./sync-card-assets.mjs";
import {
  assertCurrentReleaseAssets,
  assertHistoricalReleaseAssets,
  createPublicAssetReader,
} from "./fetch-card-assets.mjs";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const fail = (code) => {
  throw Error("card_asset_delivery_invalid:" + code);
};
function within(base, file) {
  const relative = path.relative(base, file);
  return (
    relative === "" ||
    (!path.isAbsolute(relative) &&
      relative !== ".." &&
      !relative.startsWith(".." + path.sep))
  );
}
function directory(file) {
  file = path.resolve(file);
  const parent = path.dirname(file);
  if (parent !== file) directory(parent);
  if (!lstatSync(file, { throwIfNoEntry: false })) {
    try {
      mkdirSync(file);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  const stat = lstatSync(file);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    realpathSync(file) !== file
  )
    fail("cache_directory_redirect");
  return file;
}
function regular(file, expected) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isFile() || stat.isSymbolicLink() || realpathSync(file) !== file)
    fail("cache_file_redirect:" + path.basename(file));
  if (stat.size !== expected.byteSize)
    fail("cache_file_size:" + path.basename(file));
  return true;
}
function readArchiveValidator(file) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat || stat.size > 130 || !regular(file, { byteSize: stat.size }))
    fail("cache_archive_validator:" + path.basename(file));
  return readFileSync(file, "utf8");
}
function assertIndex(file, expected) {
  if (!regular(file, expected) || sha(readFileSync(file)) !== expected.sha256)
    fail("cache_index_digest:" + path.basename(file));
}
async function commitCacheFile(stageFile, cacheFile, expected, indexFile) {
  try {
    linkSync(stageFile, cacheFile);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    // Do not repair or replace an existing file after a concurrent writer.
    // Index is small; archives may be large. The source archive was already
    // fully proven by sync; if a race supplied another file, verify its bytes
    // by the same measured size/hash rather than merely trusting its name.
    if (indexFile) assertIndex(cacheFile, expected);
    else {
      if (!regular(cacheFile, expected)) fail("cache_archive_race");
      const digest = createHash("sha256");
      let byteSize = 0;
      for await (const chunk of createReadStream(cacheFile)) {
        byteSize += chunk.length;
        if (byteSize > expected.byteSize) fail("cache_archive_race");
        digest.update(chunk);
      }
      if (
        byteSize !== expected.byteSize ||
        digest.digest("hex") !== expected.sha256 ||
        !regular(cacheFile, expected)
      )
        fail("cache_archive_race:" + path.basename(cacheFile));
    }
  }
}

// Normal preparation is deliberately separate from the full fresh public
// evidence command. The only network path here is for a missing pinned index
// or a missing current content archive, never a runtime image route.
export async function deliverCardAssets({
  root,
  kind,
  store,
  target,
  packages,
  configureWorkspace,
  current,
  fetcher = globalThis.fetch,
  fetchMetadata,
  revalidateProduction = false,
}) {
  if (!["game", "production"].includes(kind)) fail("kind");
  if (
    configureWorkspace !== undefined &&
    (configureWorkspace !== "web" || kind !== "game")
  )
    fail("explicit_game_web_workspace_only");
  root = path.resolve(root);
  store = path.resolve(store);
  target = path.resolve(target);
  packages = path.resolve(packages);
  if (
    configureWorkspace &&
    (!within(path.join(root, "output"), target) ||
      [workspaceDraftPath, workspaceConfigPath].some(
        (p) =>
          within(path.join(root, p), target) ||
          within(target, path.join(root, p)),
      ))
  )
    fail("workspace_target_must_be_owned_output");
  const chosen = readDeliverySelection(root)[kind];
  assertCardAssetSyncRoots(root, store, target, packages);
  if (
    within(packages, root) ||
    (within(root, packages) && !within(path.join(root, "output"), packages))
  )
    fail("cache_inside_source_tree");
  if (!Array.isArray(current)) fail("current_inventory");
  directory(packages);
  const stage = mkdtempSync(path.join(packages, ".asset-delivery-"));
  const expectedIndex = {
    name: chosen.indexName,
    sha256: chosen.indexSha256,
    byteSize: chosen.indexByteSize,
  };
  const cacheIndex = path.join(packages, chosen.indexName),
    stageIndex = path.join(stage, chosen.indexName);
  const reader = createPublicAssetReader(fetcher, fetchMetadata);
  let indexDownloaded = false,
    selection;
  const downloaded = [];
  const cachedReads = [];
  const archiveValidators = new Map();
  const validateSource = revalidateProduction && kind === "production";
  async function currentRelease() {
    const info = await reader.getRelease(chosen.releaseTag, kind);
    if (selection) assertCurrentReleaseAssets(selection.index, info.assets);
    return info;
  }
  try {
    let sourceIndex = cacheIndex;
    const hasIndex = regular(cacheIndex, expectedIndex);
    if (hasIndex) assertIndex(cacheIndex, expectedIndex);
    if (!hasIndex || validateSource) {
      await currentRelease();
      await reader.getAsset(chosen.releaseTag, kind, expectedIndex, stage);
      sourceIndex = stageIndex;
      indexDownloaded = true;
    }
    selection = resolveSelection({
      indexFile: sourceIndex,
      indexSha: chosen.indexSha256,
      basis: chosen.imageBasis,
      kind,
      current,
    });
    if (
      !isAssetPublicationHeader(selection.index, kind) ||
      selection.index.releaseTag !== chosen.releaseTag
    )
      fail("index_release_binding");
    if (indexDownloaded) await currentRelease();

    const synced = await syncCardAssets({
      root,
      store,
      target,
      packages: stage,
      selection,
      async provideArchive(archive) {
        const cacheFile = path.join(packages, archive.name),
          stageFile = path.join(stage, archive.name);
        const cached = regular(cacheFile, archive);
        if (cached && !validateSource) {
          linkSync(cacheFile, stageFile);
          cachedReads.push(archive.name);
          return;
        }
        await currentRelease(); // current index owner is still immutable
        const info = await reader.getRelease(archive.releaseTag, kind);
        if (archive.releaseTag !== chosen.releaseTag)
          assertHistoricalReleaseAssets(archive.releaseTag, info.assets);
        // A 304 saves only the transfer. syncCardAssets still reads the
        // complete ZIP, checks the digest and validates every bound image.
        const conditional = validateSource
          ? {
              ifNoneMatch: cached
                ? readArchiveValidator(cacheFile + ".etag")
                : undefined,
            }
          : undefined;
        const result = await reader.getAsset(
          archive.releaseTag,
          kind,
          archive,
          stage,
          conditional,
        );
        if (result.notModified) {
          linkSync(cacheFile, stageFile);
          cachedReads.push(archive.name);
          return;
        }
        const { etag, ...entry } = result;
        if (etag && !cached) archiveValidators.set(archive.name, etag);
        downloaded.push({ releaseTag: archive.releaseTag, ...entry });
      },
    });
    // The local synchronizer verifies every required store and consumer byte
    // plus each archive actually consumed. Only now publish new cache files.
    if (indexDownloaded)
      await commitCacheFile(stageIndex, cacheIndex, expectedIndex, true);
    for (const entry of downloaded)
      await commitCacheFile(
        path.join(stage, entry.name),
        path.join(packages, entry.name),
        entry,
        false,
      );
    for (const [name, etag] of archiveValidators)
      writeFileSync(path.join(packages, name + ".etag"), etag, { flag: "wx" });
    const config = {
      indexFile: cacheIndex,
      indexSha: chosen.indexSha256,
      basis: chosen.imageBasis,
      target,
    };
    if (configureWorkspace)
      writeCardAssetWorkspaceConfig({
        root,
        mode: "packages",
        profile: "web",
        game: config,
      });
    return {
      kind,
      repository: chosen.repository,
      releaseTag: chosen.releaseTag,
      ...config,
      consumer: synced.consumer,
      bindings: synced.bindings,
      hashes: synced.hashes,
      downloadedIndexBytes: indexDownloaded ? chosen.indexByteSize : 0,
      downloadedImageBytes: downloaded.reduce(
        (sum, entry) => sum + entry.byteSize,
        0,
      ),
      downloadedArchives: downloaded,
      cachedArchives: cachedReads,
      archiveReads: synced.archiveReads,
      archiveBytes: synced.archiveBytes,
      errors: synced.errors,
    };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function parseArgs(args) {
  const required = ["root", "kind", "store", "target", "packages"],
    allowed = [...required, "configure-workspace"];
  const opts = Object.create(null);
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i].slice(2),
      value = args[i + 1];
    if (
      !args[i].startsWith("--") ||
      !allowed.includes(name) ||
      opts[name] ||
      !value ||
      value.startsWith("--")
    )
      fail("argument:" + args[i]);
    opts[name] = value;
  }
  if (required.some((name) => !opts[name])) fail("required_arguments");
  return opts;
}
export async function main(
  args,
  fetchMetadata,
  { revalidateProduction = false } = {},
) {
  const opts = parseArgs(args);
  if (!["game", "production"].includes(opts.kind)) fail("kind");
  const collector =
    opts.kind === "game"
      ? (await import("./lib/card-asset-bindings.mjs")).collectCardAssetBindings
      : (await import("./lib/card-production-bindings.mjs"))
          .collectProductionBindings;
  const current = await collector({
    root: path.resolve(opts.root),
    verifyFiles: false,
    requireComplete: true,
  });
  if (current.issues.length) fail("current_inventory");
  const result = await deliverCardAssets({
    root: opts.root,
    kind: opts.kind,
    store: opts.store,
    target: opts.target,
    packages: opts.packages,
    configureWorkspace: opts["configure-workspace"],
    fetchMetadata,
    revalidateProduction,
    current: current.bindings,
  });
  console.log(JSON.stringify(result));
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
