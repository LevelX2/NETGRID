import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  archiveLimit,
  hasCompleteWebpRiffHeader,
  entryName,
  planCardAssetZipParts,
  verifyCardAssetZip,
  writeCardAssetZip,
} from "./lib/card-asset-zip.mjs";

import {
  assetPublicationRepository,
  assetPublicationStatus,
  assetReleaseLimit,
  isAssetPublicationHeader,
  isAssetPublicationTag,
} from "./lib/card-asset-publication-contract.mjs";
import {
  assertLosslessGameWebp,
  validateAssetImage,
} from "./lib/card-asset-image-validation.mjs";
import {
  productionBindingsSchema,
  validateProductionPath,
} from "./lib/card-production-bindings.mjs";

export const productionIndexSchema = "netgrid-card-production-package-index-v1";
export const indexSchema = "netgrid-card-asset-package-index-v1";
export const bindingsSchema = "netgrid-card-asset-bindings-v1";
const repository = "LevelX2/NETGRID";
const sha = /^[a-f0-9]{64}$/;
const basisRef = /^[a-f0-9]{40}$/;
const draftTag = /^draft-[a-z0-9][a-z0-9._-]{0,80}$/;
const token = /^[a-z0-9_-]+$/;
const webpPath = /^(?:[a-z0-9_-]+\/)+[a-z0-9_-]+\.webp$/;
const requiredFields = [
  "catalogCardId",
  "printingId",
  "language",
  "family",
  "sourcePath",
  "logicalPath",
  "byteSize",
  "sha256",
];
const lex = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (values) => [...values].sort(lex);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const indexName = (tag) => tag + ".index.json";
const partName = (tag, number) =>
  tag + "-part-" + String(number).padStart(4, "0") + ".zip";

function fail(detail) {
  throw new Error("card_asset_package_invalid:" + detail);
}
function exactKeys(v, keys, label) {
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    !same(sorted(Object.keys(v)), sorted(keys))
  )
    fail("fields:" + label);
}
function validateTag(tag) {
  if (
    typeof tag !== "string" ||
    !draftTag.test(tag) ||
    tag.includes("..") ||
    tag.includes("latest") ||
    tag.endsWith(".")
  )
    fail("draft_tag:" + tag);
}
function validateBasis(basis) {
  if (typeof basis !== "string" || !basisRef.test(basis)) fail("basis_commit");
}
export function normalizeGameBindings(input) {
  if (!Array.isArray(input) || !input.length) fail("bindings_empty");
  const bound = [],
    targets = new Set(),
    keys = new Set(),
    ids = new Map(),
    prints = new Map(),
    sizes = new Map(),
    paths = new Map();
  for (const raw of input) {
    exactKeys(raw, requiredFields, "binding");
    const b = Object.fromEntries(requiredFields.map((key) => [key, raw[key]]));
    const {
      catalogCardId: id,
      printingId,
      language,
      family,
      sourcePath,
      logicalPath,
      byteSize,
      sha256,
    } = b;
    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      typeof printingId !== "string" ||
      !token.test(printingId) ||
      typeof family !== "string" ||
      !/^[a-z0-9-]+$/.test(family) ||
      !["de", "en", "fr", "identity"].includes(language) ||
      typeof sourcePath !== "string" ||
      !webpPath.test(sourcePath) ||
      typeof logicalPath !== "string" ||
      !webpPath.test(logicalPath) ||
      !Number.isSafeInteger(byteSize) ||
      byteSize <= 0 ||
      byteSize >= archiveLimit ||
      typeof sha256 !== "string" ||
      !sha.test(sha256)
    )
      fail("binding_value:" + id + "/" + language);
    if (
      !sourcePath.startsWith("data/local-assets/card-images/") &&
      !sourcePath.startsWith("data/card-assets/localized/de/rendered/full/")
    )
      fail("source_path:" + sourcePath);
    const expectedLogical = sourcePath.startsWith(
      "data/local-assets/card-images/",
    )
      ? sourcePath.slice("data/local-assets/card-images/".length)
      : "de/" + sourcePath.slice("data/card-assets/localized/de/".length);
    if (expectedLogical !== logicalPath)
      fail("logical_source_mismatch:" + logicalPath);
    if (
      language === "identity" &&
      (family !== "system" ||
        logicalPath !== "generated-identities/" + printingId + ".webp")
    )
      fail("identity_path:" + logicalPath);
    if (
      language !== "identity" &&
      sourcePath.startsWith("data/local-assets/card-images/") &&
      logicalPath !==
        "generated-" +
          family +
          "/" +
          printingId +
          "-" +
          language +
          "-" +
          sha256.slice(0, 16) +
          ".webp"
    )
      fail("generated_binding_path:" + logicalPath);
    if (
      sourcePath.startsWith("data/card-assets/localized/de/rendered/full/") &&
      (language !== "de" ||
        logicalPath !== "de/rendered/full/" + printingId + ".webp")
    )
      fail("fixed_de_path:" + logicalPath);
    const key = printingId + "/" + language;
    if (targets.has(logicalPath) || keys.has(key) || paths.has(sourcePath))
      fail("duplicate_binding:" + key + ":" + logicalPath);
    if (ids.has(id) && ids.get(id).printingId !== printingId)
      fail("card_printing_conflict:" + id);
    if (prints.has(printingId) && prints.get(printingId) !== id)
      fail("printing_card_conflict:" + printingId);
    if (sizes.has(sha256) && sizes.get(sha256) !== byteSize)
      fail("hash_size_conflict:" + sha256);
    targets.add(logicalPath);
    keys.add(key);
    paths.set(sourcePath, sha256);
    sizes.set(sha256, byteSize);
    prints.set(printingId, id);
    if (!ids.has(id)) ids.set(id, { printingId, languages: [], family });
    const group = ids.get(id);
    if (group.family !== family) fail("family_conflict:" + id);
    group.languages.push(language);
    bound.push(b);
  }
  for (const [id, group] of ids) {
    const actual = sorted(group.languages);
    if (!same(actual, ["identity"]) && !same(actual, ["de", "en", "fr"]))
      fail("incomplete_languages:" + id + ":" + actual.join(","));
  }
  return bound.sort((a, b) => lex(a.logicalPath, b.logicalPath));
}

const productionFields = [
  "printingId",
  "role",
  "sourcePath",
  "logicalPath",
  "format",
  "byteSize",
  "sha256",
  "width",
  "height",
  "provenance",
];
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort(lex)
        .map((key) => [key, stableValue(value[key])]),
    );
  return value;
}
export function normalizeProductionBindings(input) {
  if (!Array.isArray(input) || !input.length) fail("bindings_empty");
  const keys = new Set(),
    paths = new Map(),
    hashes = new Map();
  const result = [];
  for (const raw of input) {
    exactKeys(raw, productionFields, "production_binding");
    const b = Object.fromEntries(
      productionFields.map((key) => [
        key,
        key === "provenance" ? stableValue(raw[key]) : raw[key],
      ]),
    );
    const key = b.printingId + "/" + b.role + "/" + b.sourcePath;
    if (
      typeof b.printingId !== "string" ||
      !token.test(b.printingId) ||
      !["art", "crop-source", "render-source"].includes(b.role) ||
      typeof b.sourcePath !== "string" ||
      b.logicalPath !== b.sourcePath ||
      !/^[a-zA-Z0-9_-]+(?:[./][a-zA-Z0-9_-]+)*\.(png|webp)$/.test(
        b.sourcePath,
      ) ||
      path.posix.normalize(b.sourcePath) !== b.sourcePath ||
      !["png", "webp"].includes(b.format) ||
      !b.sourcePath.endsWith("." + b.format) ||
      !Number.isSafeInteger(b.byteSize) ||
      b.byteSize <= 0 ||
      b.byteSize >= archiveLimit ||
      typeof b.sha256 !== "string" ||
      !sha.test(b.sha256) ||
      !Number.isSafeInteger(b.width) ||
      b.width <= 0 ||
      !Number.isSafeInteger(b.height) ||
      b.height <= 0 ||
      b.width * b.height > 64 * 1024 * 1024 ||
      !b.provenance ||
      typeof b.provenance !== "object" ||
      Array.isArray(b.provenance)
    )
      fail("production_binding_value:" + key);
    if (validateProductionPath(b) === false)
      fail("production_source_path:" + key);
    if (keys.has(key)) fail("duplicate_production_binding:" + key);
    keys.add(key);
    const identity = [b.sha256, b.format, b.byteSize, b.width, b.height];
    if (paths.has(b.logicalPath) && !same(paths.get(b.logicalPath), identity))
      fail("production_path_conflict:" + b.logicalPath);
    if (hashes.has(b.sha256) && !same(hashes.get(b.sha256), identity))
      fail("production_hash_conflict:" + b.sha256);
    paths.set(b.logicalPath, identity);
    hashes.set(b.sha256, identity);
    result.push(b);
  }
  return result.sort(
    (a, b) =>
      lex(a.logicalPath, b.logicalPath) ||
      lex(a.printingId, b.printingId) ||
      lex(a.role, b.role),
  );
}
function normalizeBindings(input, kind) {
  return kind === "production"
    ? normalizeProductionBindings(input)
    : normalizeGameBindings(input);
}
export function packageKind(index) {
  if (index?.schemaVersion === indexSchema) return "game";
  if (index?.schemaVersion === productionIndexSchema) return "production";
  fail("index_schema");
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function regular(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || realpathSync(file) !== file)
    fail("file_not_regular:" + file);
  return stat;
}
function readLocalIndex(file) {
  regular(file);
  const bytes = readFileSync(file);
  return { index: JSON.parse(bytes.toString("utf8")), sha256: digest(bytes) };
}
export function buildSourceMap(bindings, archives, kind) {
  const all = new Map();
  for (const a of archives) {
    for (const hash of a.containedHashes) {
      if (all.has(hash)) fail("duplicate_archive_content:" + hash);
      all.set(hash, { archive: a.name, entry: entryName(hash, kind) });
    }
  }
  const sources = {};
  for (const hash of sorted(new Set(bindings.map((b) => b.sha256)))) {
    if (!all.has(hash)) fail("missing_archive_content:" + hash);
    sources[hash] = all.get(hash);
  }
  return { all, sources };
}

export function verifyPackageIndex(
  index,
  directory,
  cache = new Map(),
  seen = new Set(),
  metadataOnly = false,
  requirePublicationGameContent = false,
  { reusePublished = false } = {},
) {
  const kind = packageKind(index);
  exactKeys(
    index,
    [
      "schemaVersion",
      "status",
      "basisCommit",
      "releaseTag",
      "mode",
      "previousIndex",
      "bindings",
      "archives",
      "sources",
    ],
    "index",
  );
  const candidate = index.status === assetPublicationStatus;
  if (
    candidate
      ? !isAssetPublicationHeader(index, kind)
      : index.status !== "draft-local" ||
        !["basis", "delta"].includes(index.mode)
  )
    fail("schema_or_status");
  validateBasis(index.basisCommit);
  if (!candidate) validateTag(index.releaseTag);
  if (candidate) {
    // A public index owns its current release and can name immutable,
    // individually bound archive sources from earlier releases of this kind.
    // No earlier index is needed to reconstruct the current selection.
  } else if (index.mode === "basis") {
    if (index.previousIndex !== null) fail("basis_has_previous");
  } else {
    exactKeys(index.previousIndex, ["name", "sha256"], "previousIndex");
    const { name, sha256 } = index.previousIndex;
    if (
      typeof name !== "string" ||
      !name.endsWith(".index.json") ||
      typeof sha256 !== "string" ||
      !sha.test(sha256)
    )
      fail("previous_index");
    const previousTag = name.slice(0, -".index.json".length);
    if (!isAssetPublicationTag(previousTag, kind)) validateTag(previousTag);
    if (name === indexName(index.releaseTag)) fail("previous_self");
  }
  const bindings = normalizeBindings(index.bindings, kind);
  if (!same(bindings, index.bindings)) fail("binding_order");
  if (!Array.isArray(index.archives) || !index.archives.length)
    fail("archive_list");
  if (
    candidate &&
    index.archives.filter((a) => a?.releaseTag === index.releaseTag).length +
      1 >
      assetReleaseLimit
  )
    fail("release_asset_limit");
  const selectedGame =
    kind === "game" && (candidate || requirePublicationGameContent)
      ? new Map(bindings.map((b) => [b.sha256, b.byteSize]))
      : null;
  const names = new Set();
  const partCounts = new Map();
  // Only a draft with an exact, pinned public predecessor may inherit
  // byte proofs. A standalone verification still reads every archive.
  let predecessor;
  const required = new Set(bindings.map((b) => b.sha256));
  const verifiedSizes = new Map();
  if (reusePublished && !candidate && index.mode === "delta") {
    const { name, sha256 } = index.previousIndex;
    const previous = readLocalIndex(path.join(directory, name));
    if (previous.sha256 !== sha256) fail("previous_digest:" + name);
    if (isAssetPublicationHeader(previous.index, kind)) {
      predecessor = { ...previous, proof: resolvePackageIndex(previous.index) };
      for (const b of predecessor.proof.bindings)
        verifiedSizes.set(b.sha256, b.byteSize);
    }
  }
  let priorName;
  for (const a of index.archives) {
    exactKeys(
      a,
      [
        "repository",
        "releaseTag",
        "name",
        "byteSize",
        "sha256",
        "containedHashes",
      ],
      "archive",
    );
    const publishedArchive = isAssetPublicationTag(a.releaseTag, kind);
    if (candidate && !publishedArchive) fail("publication_archive_tag");
    if (!candidate && !publishedArchive) validateTag(a.releaseTag);
    if (!candidate && publishedArchive && index.mode !== "delta")
      fail("publication_archive_in_draft_basis");
    const prefix = a.releaseTag + "-part-";
    const part =
      typeof a.name === "string" &&
      a.name.startsWith(prefix) &&
      a.name.endsWith(".zip")
        ? a.name.slice(prefix.length, -4)
        : "";
    if (
      a.repository !==
        (publishedArchive ? assetPublicationRepository : repository) ||
      typeof a.name !== "string" ||
      !/^\d{4,}$/.test(part) ||
      partName(a.releaseTag, Number(part)) !== a.name ||
      !Number.isSafeInteger(Number(part)) ||
      Number(part) < 1 ||
      (publishedArchive && Number(part) >= assetReleaseLimit) ||
      (index.mode === "basis" && a.releaseTag !== index.releaseTag) ||
      !Number.isSafeInteger(a.byteSize) ||
      a.byteSize <= 0 ||
      a.byteSize >= archiveLimit ||
      typeof a.sha256 !== "string" ||
      !sha.test(a.sha256) ||
      !Array.isArray(a.containedHashes) ||
      !a.containedHashes.length ||
      a.containedHashes.some(
        (h, i) =>
          typeof h !== "string" ||
          !sha.test(h) ||
          (i > 0 && a.containedHashes[i - 1] >= h),
      ) ||
      names.has(a.name) ||
      (priorName && lex(priorName, a.name) >= 0)
    )
      fail("archive_metadata:" + a.name);
    names.add(a.name);
    priorName = a.name;
    const numbers = partCounts.get(a.releaseTag) ?? [];
    numbers.push(Number(part));
    partCounts.set(a.releaseTag, numbers);
    if (metadataOnly) continue;
    // The complete inherited archive list is compared below. Reactivated
    // hashes absent from the previous bindings need their original ZIP.
    if (predecessor && publishedArchive) {
      if (
        !a.containedHashes.some(
          (hash) => required.has(hash) && !verifiedSizes.has(hash),
        )
      )
        continue;
      for (const hash of a.containedHashes) verifiedSizes.delete(hash);
    }
    const archivePath = path.join(directory, a.name);
    regular(archivePath);
    const hit = cache.get(archivePath);
    if (hit && !same(hit.metadata, a))
      fail("archive_metadata_conflict:" + a.name);
    const neededLossless = selectedGame
      ? a.containedHashes.filter((hash) => selectedGame.has(hash))
      : [];
    const canReuse =
      hit && neededLossless.every((hash) => hit.losslessHashes?.has(hash));
    const proof = canReuse
      ? hit.proof
      : verifyCardAssetZip(
          archivePath,
          a.containedHashes,
          archiveLimit,
          kind,
          selectedGame,
          selectedGame ? (_hash, bytes) => assertLosslessGameWebp(bytes) : null,
        );
    cache.set(archivePath, {
      metadata: a,
      proof,
      losslessHashes: canReuse ? hit.losslessHashes : new Set(neededLossless),
    });
    if (proof.sha256 !== a.sha256 || proof.byteSize !== a.byteSize)
      fail("archive_digest:" + a.name);
    for (const hash of a.containedHashes) {
      if (verifiedSizes.has(hash)) fail("duplicate_archive_content:" + hash);
      verifiedSizes.set(hash, proof.entryByteSizes[hash]);
    }
  }
  for (const [tag, numbers] of partCounts) {
    numbers.sort((a, b) => a - b);
    // Only the newly owned release or a complete local draft chain must be
    // gapless. Retained old immutable releases may omit obsolete-only parts.
    if (
      (!isAssetPublicationTag(tag, kind) || tag === index.releaseTag) &&
      numbers.some((n, i) => n !== i + 1)
    )
      fail("archive_part_gap:" + tag);
  }
  const { all, sources } = buildSourceMap(bindings, index.archives, kind);
  if (!same(sources, index.sources)) fail("source_map");
  for (const b of bindings)
    if (!metadataOnly && verifiedSizes.get(b.sha256) !== b.byteSize)
      fail("binding_archive_size:" + b.logicalPath);
  if (candidate) {
    // Every retained ZIP must contribute current content. Unbound historical
    // entries within retained ZIP bytes remain explicit in containedHashes.
    const neededArchives = new Set(
      Object.values(sources).map((source) => source.archive),
    );
    if (
      index.archives.some(
        (archive) =>
          archive.releaseTag === index.releaseTag &&
          !neededArchives.has(archive.name),
      )
    )
      fail("publication_unneeded_archive");
    // Previously published archive bytes remain a reusable hash catalog even
    // when no current binding needs a particular part. Normal acquisition
    // reads only the archives named by missing, current sources.
  } else if (index.mode === "basis") {
    if (all.size !== Object.keys(sources).length)
      fail("basis_unneeded_content");
  } else if (!metadataOnly) {
    const { name, sha256 } = index.previousIndex;
    const lineage = new Set(seen);
    lineage.add(indexName(index.releaseTag));
    if (lineage.has(name)) fail("previous_cycle:" + name);
    const old = predecessor ?? readLocalIndex(path.join(directory, name));
    if (
      old.sha256 !== sha256 ||
      (old.index.status !== "draft-local" &&
        !isAssetPublicationHeader(old.index, kind)) ||
      indexName(old.index.releaseTag) !== name ||
      packageKind(old.index) !== kind
    )
      fail("previous_digest:" + name);
    const prior = predecessor
      ? predecessor.proof
      : verifyPackageIndex(old.index, directory, cache, lineage);
    const inherited = index.archives.filter(
      (a) => a.releaseTag !== index.releaseTag,
    );
    const additions = index.archives
      .filter((a) => a.releaseTag === index.releaseTag)
      .flatMap((a) => a.containedHashes);
    if (
      !same(inherited, old.index.archives) ||
      old.index.releaseTag === index.releaseTag
    )
      fail("inherited_archive_list");
    const needed = sorted(
      Object.keys(sources).filter((hash) => !prior.all.has(hash)),
    );
    if (!same(sorted(additions), needed)) fail("delta_content_list");
  }
  return { all, sources, bindings, kind };
}

export function verifyDraftPackage(
  index,
  directory,
  { publication = false } = {},
) {
  return verifyPackageIndex(
    index,
    directory,
    new Map(),
    new Set(),
    false,
    publication,
    { reusePublished: true },
  );
}

// Independently validate the current index without accessing older indexes or ZIPs.
export function resolvePackageIndex(index) {
  return verifyPackageIndex(index, null, new Map(), new Set(), true);
}

function absoluteOutput(out) {
  const output = path.resolve(out);
  mkdirSync(output, { recursive: true });
  if (!lstatSync(output).isDirectory() || realpathSync(output) !== output)
    fail("output_not_regular:" + output);
  return output;
}

// Exported for bounded, synthetic package tests; the live CLI only obtains
// bindings through the shared verified inventory collector.
export async function packageCardAssets({
  root,
  basis,
  tag,
  out,
  previous,
  previousSha,
  limit = archiveLimit,
  inventory,
  readAsset,
  kind = "game",
}) {
  validateBasis(basis);
  validateTag(tag);
  if (
    !["game", "production"].includes(kind) ||
    inventory.schemaVersion !==
      (kind === "game" ? bindingsSchema : productionBindingsSchema) ||
    !Array.isArray(inventory.issues) ||
    inventory.issues.length
  )
    fail("inventory_not_complete");
  const bindings = normalizeBindings(inventory.bindings, kind);
  const output = path.resolve(out);
  const rootAbs = realpathSync(path.resolve(root));
  // Output may be external or in the repo's ignored output/ tree only.
  const rel = path.relative(rootAbs, output);
  if (
    (!rel ||
      (!rel.startsWith(".." + path.sep) &&
        rel !== ".." &&
        !path.isAbsolute(rel))) &&
    rel !== "output" &&
    !rel.startsWith("output" + path.sep)
  )
    fail("output_inside_source_tree");
  absoluteOutput(output);
  if (existsSync(path.join(output, indexName(tag))))
    fail("index_already_exists:" + tag);
  const inherited = [];
  let previousName = null;
  let prior = new Map();
  const publishedBindings = new Map();
  if (previous === undefined && previousSha !== undefined)
    fail("previous_hash_without_index");
  if (previous !== undefined) {
    const file = path.resolve(previous);
    if (path.dirname(file) !== output) fail("previous_not_in_output_directory");
    const old = readLocalIndex(file);
    const idx = old.index;
    const previousPublic = isAssetPublicationHeader(idx, kind);
    if (
      packageKind(idx) !== kind ||
      (idx.status !== "draft-local" && !previousPublic)
    )
      fail("previous_package_kind_or_status");
    if (
      (previousPublic || previousSha !== undefined) &&
      (typeof previousSha !== "string" ||
        !sha.test(previousSha) ||
        previousSha !== old.sha256)
    )
      fail("previous_index_sha");
    const proof = previousPublic
      ? resolvePackageIndex(idx)
      : verifyPackageIndex(idx, output);
    if (previousPublic)
      for (const b of proof.bindings) publishedBindings.set(b.logicalPath, b);
    if (path.basename(file) !== indexName(idx.releaseTag))
      fail("previous_name");
    previousName = { name: path.basename(file), sha256: old.sha256 };
    prior = proof.all;
    inherited.push(...idx.archives);
    if (idx.releaseTag === tag || inherited.some((a) => a.releaseTag === tag))
      fail("tag_already_used:" + tag);
  }
  // Changed bindings (including new paths to known bytes) still require
  // a local source. Identical published bindings already have a byte proof.
  const sourceByHash = new Map();
  for (const b of bindings) {
    if (
      publishedBindings.has(b.logicalPath) &&
      same(publishedBindings.get(b.logicalPath), b)
    )
      continue;
    const bytes = readAsset(root, b);
    if (
      !Buffer.isBuffer(bytes) ||
      bytes.length !== b.byteSize ||
      digest(bytes) !== b.sha256
    )
      fail("source_digest:" + b.sourcePath);
    if (kind === "production") await validateAssetImage(bytes, b);
    else if (!hasCompleteWebpRiffHeader(bytes))
      fail("not_webp_riff:" + b.sourcePath);
    // A write rereads and verifies the representative so changes between
    // this pass and the write cannot leak.
    if (!sourceByHash.has(b.sha256)) sourceByHash.set(b.sha256, b);
  }
  const novel = [...sourceByHash.values()].filter((b) => !prior.has(b.sha256));
  const parts = planCardAssetZipParts(novel, limit, kind);
  const stage = mkdtempSync(path.join(output, ".card-asset-package-"));
  const newArchives = [];
  const published = [];
  let committed = false;
  try {
    for (let i = 0; i < parts.length; i++) {
      const name = partName(tag, i + 1);
      const target = path.join(output, name);
      if (existsSync(target)) fail("archive_already_exists:" + name);
      const proof = writeCardAssetZip(
        path.join(stage, name),
        parts[i],
        (b) => readAsset(root, b),
        limit,
        kind,
      );
      newArchives.push({
        repository,
        releaseTag: tag,
        name,
        byteSize: proof.byteSize,
        sha256: proof.sha256,
        containedHashes: proof.containedHashes,
      });
    }
    const archives = [...inherited, ...newArchives].sort((a, b) =>
      lex(a.name, b.name),
    );
    const { sources } = buildSourceMap(bindings, archives, kind);
    const index = {
      schemaVersion: kind === "game" ? indexSchema : productionIndexSchema,
      status: "draft-local",
      basisCommit: basis,
      releaseTag: tag,
      mode: previousName ? "delta" : "basis",
      previousIndex: previousName,
      bindings,
      archives,
      sources,
    };
    const stagedIndex = path.join(stage, indexName(tag));
    writeFileSync(stagedIndex, JSON.stringify(index, null, 2) + "\n", {
      flag: "wx",
    });
    // Publish only local new files, never overwrite existing archives or indexes.
    for (const a of newArchives) {
      linkSync(path.join(stage, a.name), path.join(output, a.name));
      published.push(a.name);
    }
    verifyDraftPackage(index, output);
    linkSync(stagedIndex, path.join(output, indexName(tag)));
    committed = true;
    return {
      index,
      indexFile: path.join(output, indexName(tag)),
      newArchiveBytes: newArchives.reduce((n, a) => n + a.byteSize, 0),
      newContentHashes: sorted(novel.map((b) => b.sha256)),
      newArchives,
    };
  } finally {
    // Roll back only links that this invocation created before the final
    // immutable index was published. Never remove historical or input assets.
    if (!committed)
      for (const name of published) unlinkSync(path.join(output, name));
    rmSync(stage, { recursive: true, force: true });
  }
}

function parseArgs(args) {
  const options = new Map();
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i],
      value = args[i + 1];
    if (
      ![
        "--root",
        "--kind",
        "--basis",
        "--tag",
        "--out",
        "--previous",
        "--previous-index-sha256",
        "--max-archive-bytes",
      ].includes(key) ||
      !value ||
      value.startsWith("--") ||
      options.has(key)
    )
      fail("argument:" + key);
    options.set(key, value);
  }
  if (!options.has("--basis") || !options.has("--tag") || !options.has("--out"))
    fail("required_arguments:--basis --tag --out");
  return options;
}
export async function main(args) {
  const opts = parseArgs(args);
  validateBasis(opts.get("--basis"));
  validateTag(opts.get("--tag"));
  const limit = opts.has("--max-archive-bytes")
    ? Number(opts.get("--max-archive-bytes"))
    : archiveLimit;
  const kind = opts.get("--kind") ?? "game";
  planCardAssetZipParts([], limit, kind);
  const root = path.resolve(
    opts.get("--root") ?? path.resolve(import.meta.dirname, ".."),
  );
  const { collectCardAssetBindings, readVerifiedCardAsset } =
    await import("./lib/card-asset-bindings.mjs");
  const inventory =
    kind === "production"
      ? await (
          await import("./lib/card-production-bindings.mjs")
        ).collectProductionBindings({
          root,
          verifyFiles: true,
          requireComplete: true,
        })
      : await collectCardAssetBindings({
          root,
          verifyFiles: false,
          requireComplete: true,
        });
  const { readCardAssetWorkspace } =
    await import("./lib/card-asset-workspace.mjs");
  const workspace = readCardAssetWorkspace({ root });
  const { readVerifiedProductionAsset } =
    await import("./lib/card-production-bindings.mjs");
  const readAsset =
    kind === "production"
      ? (sourceRoot, binding) =>
          readVerifiedProductionAsset(sourceRoot, binding, workspace)
      : (sourceRoot, binding) =>
          readVerifiedCardAsset(sourceRoot, binding, policy, workspace);
  const policy =
    kind === "game"
      ? JSON.parse(
          readFileSync(
            path.join(root, "scripts/release-product-boundary.json"),
            "utf8",
          ),
        )
      : undefined;
  const result = await packageCardAssets({
    root,
    basis: opts.get("--basis"),
    tag: opts.get("--tag"),
    out: opts.get("--out"),
    previous: opts.get("--previous"),
    previousSha: opts.get("--previous-index-sha256"),
    limit,
    inventory,
    kind,
    readAsset,
  });
  process.stdout.write(
    JSON.stringify({
      indexFile: result.indexFile,
      bindings: result.index.bindings.length,
      requiredContentHashes: Object.keys(result.index.sources).length,
      newContentHashes: result.newContentHashes.length,
      newArchives: result.newArchives.length,
      newArchiveBytes: result.newArchiveBytes,
      status: result.index.status,
    }) + "\n",
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
