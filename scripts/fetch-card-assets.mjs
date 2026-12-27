import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdtempSync,
  realpathSync,
  renameSync,
  rmSync,
} from "node:fs";
import { open } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { verifyPackageIndex } from "./package-card-assets.mjs";
import {
  assetPublicationRepository as repository,
  assetReleaseLimit,
  isAssetPublicationTag,
  isAssetPublicationHeader,
} from "./lib/card-asset-publication-contract.mjs";
import {
  resolveSelection,
  syncCardAssets,
  verifyCardAssets,
} from "./sync-card-assets.mjs";

const apiBase = "https://api.github.com/repos/" + repository;
const publicBase = "https://github.com/" + repository + "/releases/download/";
const allowedCdn = new Set([
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "github-releases.githubusercontent.com",
]);
const digestPattern = /^[a-f0-9]{64}$/;
const basisPattern = /^[a-f0-9]{40}$/;
const maxArchive = 2 ** 31;
const maxIndex = 64 * 1024 * 1024;
const maxJson = 16 * 1024 * 1024;

function fail(code) {
  throw Error("card_asset_public_fetch_invalid:" + code);
}
function contained(root, file) {
  const relative = path.relative(root, file);
  return (
    relative === "" ||
    (!path.isAbsolute(relative) &&
      relative !== ".." &&
      !relative.startsWith(".." + path.sep))
  );
}
function regularDirectory(directory) {
  const absolute = path.resolve(directory);
  const parent = path.dirname(absolute);
  if (parent !== absolute) regularDirectory(parent);
  const stat = lstatSync(absolute);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    realpathSync(absolute) !== absolute
  )
    fail("directory_redirect:" + absolute);
  return absolute;
}
function validateTag(tag, kind) {
  if (!isAssetPublicationTag(tag, kind)) fail("fixed_tag_required");
}
function safeAssetName(name) {
  return (
    typeof name === "string" &&
    /^[a-z0-9][a-z0-9._-]{0,160}$/.test(name) &&
    !name.includes("..") &&
    !name.endsWith(".")
  );
}
function publicUrl(tag, name) {
  if (!safeAssetName(name)) fail("asset_name");
  return publicBase + encodeURIComponent(tag) + "/" + encodeURIComponent(name);
}
function requestOptions(accept, timeout) {
  return {
    method: "GET",
    credentials: "omit",
    redirect: "manual",
    headers: {
      Accept: accept,
      "Accept-Encoding": "identity",
      "User-Agent": "NETGRID-asset-public-verifier",
      ...(accept === "application/vnd.github+json"
        ? { "X-GitHub-Api-Version": "2026-03-10" }
        : {}),
    },
    signal: AbortSignal.timeout(timeout),
  };
}
async function cancel(response) {
  if (response?.body) await response.body.cancel().catch(() => {});
}
// This is evidence, not a rate-limit diagnosis. Only allowlisted bounded
// numeric fields and the expected REST resource may leave the response.
// Never log the body, arbitrary headers, URLs, credentials or retry a denial.
function metadataHttpEvidence(response, requests) {
  const fields = [`metadata_requests=${requests}`];
  for (const name of [
    "x-ratelimit-limit",
    "x-ratelimit-remaining",
    "x-ratelimit-reset",
    "x-ratelimit-used",
    "retry-after",
  ]) {
    const value = response.headers.get(name);
    if (/^[0-9]{1,14}$/.test(value ?? "")) fields.push(`${name}=${value}`);
  }
  if (response.headers.get("x-ratelimit-resource") === "core")
    fields.push("x-ratelimit-resource=core");
  return fields.join(" ");
}
async function json(fetcher, url, label, requests, source) {
  let response;
  try {
    response = await fetcher(
      url,
      requestOptions("application/vnd.github+json", 60_000),
    );
  } catch {
    fail(source + "_request:" + label + " metadata_requests=" + requests);
  }
  if (response.status !== 200 || !response.body) {
    await cancel(response);
    fail(
      source +
        "_http:" +
        label +
        ":" +
        response.status +
        " " +
        metadataHttpEvidence(response, requests),
    );
  }
  const chunks = [];
  let length = 0;
  try {
    for await (const chunk of response.body) {
      length += chunk.byteLength;
      if (length > maxJson) fail("metadata_too_large:" + label);
      chunks.push(Buffer.from(chunk));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail("metadata_invalid_or_interrupted:" + label);
  }
}

// A single strong ETag only. Never accept weak validators, lists or '*'.
const isArchiveETag = (value) => /^"[A-Za-z0-9._:-]{1,128}"$/.test(value);

// No API redirect or credentials. Binary redirects may go only to known
// GitHub HTTPS asset delivery hosts. Signed URLs are never reported or stored.
async function assetResponse(fetcher, tag, name, ifNoneMatch) {
  let url = publicUrl(tag, name);
  const signal = AbortSignal.timeout(4 * 60 * 60 * 1000);
  for (let hop = 0; hop <= 5; hop++) {
    let response;
    try {
      const options = requestOptions("application/octet-stream", 60_000);
      if (ifNoneMatch) options.headers["If-None-Match"] = ifNoneMatch;
      response = await fetcher(url, { ...options, signal });
    } catch {
      fail("anonymous_download:" + name);
    }
    if (response.status === 200 && response.body) return response;
    if (response.status === 304 && ifNoneMatch) {
      await cancel(response);
      if (response.headers.get("etag") !== ifNoneMatch)
        fail("archive_validator_mismatch:" + name);
      return response;
    }
    if (![301, 302, 303, 307, 308].includes(response.status)) {
      await cancel(response);
      fail("anonymous_download_http:" + name + ":" + response.status);
    }
    const location = response.headers.get("location");
    await cancel(response);
    let next;
    try {
      next = new URL(location, url);
    } catch {
      fail("asset_redirect:" + name);
    }
    if (
      !location ||
      next.protocol !== "https:" ||
      next.username ||
      next.password ||
      next.port ||
      next.hash ||
      !allowedCdn.has(next.hostname)
    )
      fail("asset_redirect:" + name);
    url = next.toString();
  }
  fail("asset_redirect_limit:" + name);
}
async function download(fetcher, tag, asset, expected, directory, cache) {
  if (
    asset.state !== "uploaded" ||
    asset.size !== expected.byteSize ||
    !Number.isSafeInteger(asset.size) ||
    asset.size < 1 ||
    asset.size >= maxArchive ||
    (asset.digest != null && asset.digest !== "sha256:" + expected.sha256) ||
    asset.browser_download_url !== publicUrl(tag, expected.name)
  )
    fail("asset_metadata:" + expected.name);
  const ifNoneMatch = cache?.ifNoneMatch;
  if (ifNoneMatch !== undefined && !isArchiveETag(ifNoneMatch))
    fail("archive_validator_invalid:" + expected.name);
  const response = await assetResponse(
    fetcher,
    tag,
    expected.name,
    ifNoneMatch,
  );
  if (response.status === 304) return { notModified: true };
  let file;
  let bytes = 0;
  const hash = createHash("sha256");
  try {
    file = await open(path.join(directory, expected.name), "wx");
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > expected.byteSize) fail("asset_size:" + expected.name);
      hash.update(chunk);
      for (let offset = 0; offset < chunk.byteLength; ) {
        const { bytesWritten } = await file.write(
          chunk,
          offset,
          chunk.byteLength - offset,
        );
        if (!bytesWritten) fail("short_write:" + expected.name);
        offset += bytesWritten;
      }
    }
    if (bytes !== expected.byteSize) fail("asset_size:" + expected.name);
    if (hash.digest("hex") !== expected.sha256)
      fail("asset_digest:" + expected.name);
    await file.sync();
  } catch (error) {
    if (error?.message?.startsWith("card_asset_public_fetch_invalid:"))
      throw error;
    fail("transfer_interrupted:" + expected.name);
  } finally {
    await file?.close();
    await cancel(response);
  }
  const etag = response.headers.get("etag");
  return {
    name: expected.name,
    byteSize: bytes,
    sha256: expected.sha256,
    ...(cache && isArchiveETag(etag) ? { etag } : {}),
  };
}
async function releaseAssets(readMetadata, id) {
  const result = new Map(),
    ids = new Set();
  for (let page = 1; page <= Math.floor(assetReleaseLimit / 100) + 1; page++) {
    const records = await readMetadata(
      apiBase + "/releases/" + id + "/assets?per_page=100&page=" + page,
      "assets_page_" + page,
    );
    if (!Array.isArray(records) || records.length > 100) fail("asset_page");
    for (const asset of records) {
      if (
        !asset ||
        !safeAssetName(asset.name) ||
        !Number.isSafeInteger(asset.id) ||
        asset.id < 1 ||
        result.has(asset.name) ||
        ids.has(asset.id)
      )
        fail("duplicate_or_invalid_asset");
      result.set(asset.name, asset);
      ids.add(asset.id);
      if (result.size > assetReleaseLimit) fail("asset_count");
    }
    if (records.length < 100) return result;
  }
  fail("asset_page_limit");
}
// The CI transport is scoped to the fixed API requests. Index, archive and
// redirect requests always use the original anonymous fetcher.
export function createPublicAssetReader(
  fetcher = globalThis.fetch,
  fetchMetadata,
) {
  let repoChecked = false;
  let metadataRequests = 0;
  const readMetadata = (url, label) =>
    json(
      fetchMetadata ?? fetcher,
      url,
      label,
      ++metadataRequests,
      fetchMetadata ? "actions" : "anonymous",
    );
  const releases = new Map();
  async function getRelease(tag, kind) {
    validateTag(tag, kind);
    if (releases.has(tag)) return releases.get(tag);
    if (!repoChecked) {
      const repo = await readMetadata(apiBase, "repository");
      if (
        repo?.full_name !== repository ||
        repo.private !== false ||
        repo.visibility !== "public"
      )
        fail("public_repository_required");
      repoChecked = true;
    }
    const release = await readMetadata(
      apiBase + "/releases/tags/" + encodeURIComponent(tag),
      "release",
    );
    if (
      release?.tag_name !== tag ||
      release.draft !== false ||
      release.immutable !== true ||
      typeof release.published_at !== "string" ||
      !Number.isFinite(Date.parse(release.published_at)) ||
      !Number.isSafeInteger(release.id) ||
      release.id < 1
    )
      fail("published_immutable_release_required");
    const ref = await readMetadata(
      apiBase + "/git/ref/tags/" + encodeURIComponent(tag),
      "tag_ref",
    );
    if (
      ref?.ref !== "refs/tags/" + tag ||
      !basisPattern.test(ref.object?.sha ?? "") ||
      !["commit", "tag"].includes(ref.object?.type)
    )
      fail("fixed_tag_ref");
    const assets = await releaseAssets(readMetadata, release.id);
    const info = { release, ref, assets };
    releases.set(tag, info);
    return info;
  }
  async function getAsset(tag, kind, expected, directory, cache) {
    const { assets } = await getRelease(tag, kind);
    if (!assets.has(expected.name))
      fail("missing_release_asset:" + expected.name);
    return download(
      fetcher,
      tag,
      assets.get(expected.name),
      expected,
      directory,
      cache,
    );
  }
  return { getRelease, getAsset };
}

// The new release owns only its index and new archive parts. Historical
// immutable releases may contain parts no longer needed by this selection.
// Their declared own release inventory still must have canonical names.
export function assertCurrentReleaseAssets(index, assets) {
  const expected = new Set([
    index.releaseTag + ".index.json",
    ...index.archives
      .filter((a) => a.releaseTag === index.releaseTag)
      .map((a) => a.name),
  ]);
  if (
    expected.size !== assets.size ||
    [...expected].some((name) => !assets.has(name))
  )
    fail("release_asset_list_mismatch");
}

export function assertHistoricalReleaseAssets(tag, assets) {
  if (!assets.has(tag + ".index.json"))
    fail("historical_release_missing_index");
  const prefix = tag + "-part-";
  const parts = [];
  for (const name of assets.keys()) {
    if (name === tag + ".index.json") continue;
    const number =
      name.startsWith(prefix) && name.endsWith(".zip")
        ? name.slice(prefix.length, -4)
        : "";
    if (
      !/^\d{4,}$/.test(number) ||
      Number(number) < 1 ||
      Number(number) >= assetReleaseLimit ||
      name !== prefix + String(Number(number)).padStart(4, "0") + ".zip"
    )
      fail("historical_release_asset_list");
    parts.push(Number(number));
  }
  parts.sort((a, b) => a - b);
  if (parts.some((n, i) => n !== i + 1)) fail("historical_release_asset_list");
}

function validateOutputRoots({ root, store, target, downloadDir }) {
  root = regularDirectory(root);
  store = path.resolve(store);
  target = path.resolve(target);
  downloadDir = path.resolve(downloadDir);
  const parent = regularDirectory(path.dirname(downloadDir));
  if (
    lstatSync(downloadDir, { throwIfNoEntry: false }) ||
    [root, store, target].some(
      (other) => contained(other, downloadDir) || contained(downloadDir, other),
    )
  )
    fail("external_fresh_download_directory_required");
  return { root, store, target, downloadDir, parent };
}

// The only production caller uses the global anonymous Fetch implementation.
// An injected transport/current inventory exists solely to exercise bounded
// synthetic HTTP responses and known binding graphs without real publication.
export async function fetchCardAssets({
  root,
  store,
  target,
  downloadDir,
  kind,
  tag,
  basis,
  indexSha,
  indexBytes,
  current,
  fetcher = globalThis.fetch,
}) {
  validateTag(tag, kind);
  if (
    !basisPattern.test(basis ?? "") ||
    !digestPattern.test(indexSha ?? "") ||
    !Number.isSafeInteger(indexBytes) ||
    indexBytes < 1 ||
    indexBytes > maxIndex
  )
    fail("explicit_basis_index_hash_and_size_required");
  ({ root, store, target, downloadDir } = validateOutputRoots({
    root,
    store,
    target,
    downloadDir,
  }));
  const reader = createPublicAssetReader(fetcher);
  const { release, ref, assets } = await reader.getRelease(tag, kind);
  const indexName = tag + ".index.json";
  if (!assets.has(indexName)) fail("missing_index");
  const stage = mkdtempSync(
    path.join(path.dirname(downloadDir), ".asset-public-download-"),
  );
  try {
    const downloads = [];
    downloads.push(
      await reader.getAsset(
        tag,
        kind,
        {
          name: indexName,
          sha256: indexSha,
          byteSize: indexBytes,
        },
        stage,
      ),
    );
    const selection = resolveSelection({
      indexFile: path.join(stage, indexName),
      indexSha,
      basis,
      kind,
      current,
    });
    if (
      !isAssetPublicationHeader(selection.index, kind) ||
      selection.index.releaseTag !== tag
    )
      fail("publication_index_required");
    assertCurrentReleaseAssets(selection.index, assets);
    for (const archive of selection.index.archives) {
      if (archive.repository !== repository) fail("archive_release_binding");
      const source = await reader.getRelease(archive.releaseTag, kind);
      if (archive.releaseTag !== tag)
        assertHistoricalReleaseAssets(archive.releaseTag, source.assets);
      downloads.push(
        await reader.getAsset(archive.releaseTag, kind, archive, stage),
      );
    }
    // Even a full shared store must not bypass fresh-byte verification of any
    // asset in the fixed release. The common verifier checks ZIP contents,
    // paths, required sizes, CRC, duplicate and unexpected entries.
    verifyPackageIndex(selection.index, stage);
    const synced = await syncCardAssets({
      root,
      store,
      target,
      packages: stage,
      selection,
    });
    const checked = await verifyCardAssets({ root, store, target, selection });
    if (checked.errors.length)
      fail("offline_verify:" + JSON.stringify(checked.errors));
    // Keep downloaded index and archives for independent offline proof. This
    // is not a workspace configuration or activation. Previous selections
    // are immutable index-scoped paths, never replaced by this operation.
    if (lstatSync(downloadDir, { throwIfNoEntry: false }))
      fail("download_directory_race");
    renameSync(stage, downloadDir);
    return {
      repository,
      tag,
      kind,
      basis,
      releaseId: release.id,
      tagObject: { type: ref.object.type, sha: ref.object.sha },
      indexFile: path.join(downloadDir, indexName),
      indexSha,
      indexBytes,
      downloads,
      downloadBytes: downloads.reduce((n, file) => n + file.byteSize, 0),
      consumer: synced.consumer,
      bindings: checked.bindings,
      hashes: checked.hashes,
      offlineVerified: true,
    };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
function parseArgs(args) {
  const fields = [
    "root",
    "store",
    "target",
    "download-dir",
    "kind",
    "tag",
    "basis",
    "index-sha256",
    "index-bytes",
  ];
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i].slice(2),
      value = args[i + 1];
    if (
      !args[i].startsWith("--") ||
      !fields.includes(name) ||
      name in options ||
      !value ||
      value.startsWith("--")
    )
      fail("argument:" + args[i]);
    options[name] = value;
  }
  if (fields.some((field) => !options[field])) fail("required_arguments");
  return options;
}
export async function main(args) {
  const opts = parseArgs(args);
  validateTag(opts.tag, opts.kind);
  // Only game binding metadata is needed for a game-only public retrieval.
  // Neither collector reads image files in this mode.
  const collector =
    opts.kind === "game"
      ? (await import("./lib/card-asset-bindings.mjs")).collectCardAssetBindings
      : (await import("./lib/card-production-bindings.mjs"))
          .collectProductionBindings;
  const inventory = await collector({
    root: path.resolve(opts.root),
    verifyFiles: false,
    requireComplete: true,
  });
  if (inventory.issues.length)
    fail("current_inventory:" + JSON.stringify(inventory.issues));
  const result = await fetchCardAssets({
    root: opts.root,
    store: opts.store,
    target: opts.target,
    downloadDir: opts["download-dir"],
    kind: opts.kind,
    tag: opts.tag,
    basis: opts.basis,
    indexSha: opts["index-sha256"],
    indexBytes: Number(opts["index-bytes"]),
    current: inventory.bindings,
  });
  console.log(JSON.stringify(result));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
