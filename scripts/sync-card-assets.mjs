import { createHash } from "node:crypto";
import {
  constants,
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { archiveLimit, verifyCardAssetZip } from "./lib/card-asset-zip.mjs";
import {
  validateAssetImage,
  assertLosslessGameWebp,
} from "./lib/card-asset-image-validation.mjs";
import { isAssetPublicationHeader } from "./lib/card-asset-publication-contract.mjs";
import { resolvePackageIndex } from "./package-card-assets.mjs";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const fullSha = /^[a-f0-9]{64}$/;
const basisRef = /^[a-f0-9]{40}$/;
const key = (b, kind) =>
  kind === "game"
    ? b.logicalPath
    : [b.logicalPath, b.printingId, b.role].join("|");
const stable = (v) =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === "object"
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, stable(v[k])]),
        )
      : v;
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
function fail(s) {
  throw Error("card_asset_sync_invalid:" + s);
}
const within = (base, file) => {
  const relative = path.relative(base, file);
  return (
    relative === "" ||
    (!path.isAbsolute(relative) &&
      relative !== ".." &&
      !relative.startsWith(".." + path.sep))
  );
};

// Check each existing path component. Never follow a symlink/junction to a
// package, consumer output or store. Nonexistent paths are not created by verify.
function directory(target, create = false) {
  const file = path.resolve(target);
  const parent = path.dirname(file);
  if (parent !== file) directory(parent, create);
  try {
    const stat = lstatSync(file);
    if (
      !stat.isDirectory() ||
      stat.isSymbolicLink() ||
      realpathSync(file) !== file
    )
      fail("directory_redirect:" + file);
  } catch (error) {
    if (error.code !== "ENOENT" || !create) throw error;
    try {
      mkdirSync(file);
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    const stat = lstatSync(file);
    if (
      !stat.isDirectory() ||
      stat.isSymbolicLink() ||
      realpathSync(file) !== file
    )
      fail("directory_redirect:" + file);
  }
  return file;
}
function regular(file) {
  directory(path.dirname(file));
  const s = lstatSync(file);
  if (!s.isFile() || s.isSymbolicLink() || realpathSync(file) !== file)
    fail("file_redirect:" + file);
  return s;
}
function readRegular(file, maxBytes) {
  const st = regular(file);
  if (st.size > maxBytes || st.size < 1) fail("file_size:" + file);
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const b = readFileSync(fd);
    if (b.length !== st.size) fail("changed_size:" + file);
    regular(file);
    return b;
  } finally {
    closeSync(fd);
  }
}
function writeDurable(file, bytes) {
  const fd = openSync(file, "wx");
  try {
    writeFileSync(fd, bytes);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}
function safeIn(base, logical) {
  const file = path.resolve(base, logical);
  if (file === base || !within(base, file)) fail("path_escape:" + logical);
  return file;
}
function expected(b, kind) {
  return kind === "production"
    ? b
    : {
        format: "webp",
        width: b.language === "identity" ? null : 756,
        height: b.language === "identity" ? null : 1056,
        sourcePath: b.sourcePath,
      };
}
async function checkContent(file, b, selection, decoded = new Set()) {
  const { kind } = selection;
  const requireLossless =
    kind === "game" && isAssetPublicationHeader(selection.index, kind);
  const bytes = readRegular(file, b.byteSize);
  if (bytes.length !== b.byteSize || sha(bytes) !== b.sha256)
    fail("content_digest:" + b.logicalPath + ":" + b.sha256 + ":" + file);
  const shape = expected(b, kind);
  const decodeKey = [b.sha256, shape.format, shape.width, shape.height].join(
    ":",
  );
  if (!decoded.has(decodeKey)) {
    if (requireLossless) assertLosslessGameWebp(bytes);
    await validateAssetImage(bytes, shape);
    decoded.add(decodeKey);
  }
  return bytes;
}

// Pure metadata resolution. Explicitly compare against the current source
// authority, not a second list or existing checkout image bytes.
export function matchCurrentBindings(bindings, current, kind) {
  if (!Array.isArray(current) || bindings.length !== current.length)
    fail("binding_count");
  const actual = new Map(current.map((b) => [key(b, kind), b]));
  if (actual.size !== current.length) fail("duplicate_current_binding");
  for (const b of bindings) {
    const authority = actual.get(key(b, kind));
    if (!authority) fail("unexpected_binding:" + key(b, kind));
    for (const [field, value] of Object.entries(authority))
      if (value != null && !same(value, b[field]))
        fail("current_binding_mismatch:" + key(b, kind) + ":" + field);
    actual.delete(key(b, kind));
  }
  if (actual.size) fail("missing_current_binding:" + [...actual.keys()][0]);
}
export function resolveSelection({
  indexFile,
  indexSha,
  basis,
  kind,
  current,
}) {
  if (
    !["game", "production"].includes(kind) ||
    !fullSha.test(indexSha ?? "") ||
    !basisRef.test(basis ?? "")
  )
    fail("required_kind_index_sha_basis");
  indexFile = path.resolve(indexFile);
  const bytes = readRegular(indexFile, 64 * 1024 * 1024);
  if (sha(bytes) !== indexSha) fail("index_digest:" + indexFile);
  const index = JSON.parse(bytes.toString("utf8"));
  const proof = resolvePackageIndex(index);
  if (
    proof.kind !== kind ||
    index.basisCommit !== basis ||
    path.basename(indexFile) !== index.releaseTag + ".index.json"
  )
    fail("index_kind_basis_or_name:" + indexFile);
  matchCurrentBindings(proof.bindings, current, kind);
  const hashes = new Map();
  for (const b of proof.bindings) {
    const prior = hashes.get(b.sha256);
    if (prior) {
      // A shared hash is valid only where the expected format/size agree;
      // identity dimensions may be unspecified, and the stricter binding wins.
      const a = expected(prior, kind),
        z = expected(b, kind);
      if (
        a.format !== z.format ||
        (a.width != null && z.width != null && a.width !== z.width) ||
        (a.height != null && z.height != null && a.height !== z.height)
      )
        fail("shared_hash_format:" + b.sha256);
    }
    if (
      !prior ||
      (kind === "game" &&
        prior.language === "identity" &&
        b.language !== "identity")
    )
      hashes.set(b.sha256, b);
  }
  return { index, proof, indexSha, hashes, kind };
}
function storeFile(store, hash) {
  return path.join(store, "sha256", hash);
}
function selectionPath(target, selection) {
  return path.join(target, selection.kind, selection.indexSha);
}
export function assertCardAssetSyncRoots(root, store, target, packages) {
  root = directory(root);
  store = path.resolve(store);
  target = path.resolve(target);
  if (
    within(root, store) ||
    within(store, root) ||
    within(store, target) ||
    within(target, store) ||
    (within(root, target) && !within(path.join(root, "output"), target)) ||
    within(target, root) ||
    (packages &&
      (within(store, path.resolve(packages)) ||
        within(target, path.resolve(packages)) ||
        within(path.resolve(packages), store) ||
        within(path.resolve(packages), target)))
  )
    fail("overlapping_store_or_consumer_source");
  // A shared store must not be hidden in some other checkout either. This
  // check uses only local path metadata, not Git objects or remote access.
  for (let folder = store; ; folder = path.dirname(folder)) {
    if (existsSync(path.join(folder, ".git")))
      fail("store_inside_worktree:" + folder);
    if (path.dirname(folder) === folder) break;
  }
  return { root, store, target };
}

function reportFailure(errors, label, error) {
  errors.push({ binding: label, reason: error.message });
}
function listFiles(root, dir = root) {
  directory(dir);
  const paths = [];
  for (const name of readdirSync(dir).sort()) {
    const file = path.join(dir, name);
    const st = lstatSync(file);
    if (st.isSymbolicLink()) fail("consumer_redirect:" + file);
    if (st.isDirectory()) paths.push(...listFiles(root, file));
    else if (st.isFile())
      paths.push(path.relative(root, file).split(path.sep).join("/"));
    else fail("consumer_special_file:" + file);
  }
  return paths;
}
async function verifyConsumer(selection, target, errors, decoded) {
  const dest = selectionPath(target, selection);
  const byPath = new Map(
    selection.proof.bindings.map((b) => [b.logicalPath, b]),
  );
  for (const [logical, b] of byPath)
    try {
      await checkContent(safeIn(dest, logical), b, selection, decoded);
    } catch (error) {
      reportFailure(errors, logical, error);
    }
  try {
    const extras = listFiles(dest).filter((f) => !byPath.has(f));
    for (const name of extras)
      reportFailure(errors, name, Error("unexpected_consumer_file"));
  } catch (error) {
    reportFailure(errors, dest, error);
  }
  return dest;
}
export async function verifyCardAssets({ root, store, target, selection }) {
  ({ store, target } = assertCardAssetSyncRoots(root, store, target));
  const errors = [],
    decoded = new Set();
  for (const [hash, b] of selection.hashes)
    try {
      await checkContent(storeFile(store, hash), b, selection, decoded);
    } catch (error) {
      reportFailure(errors, b.logicalPath, error);
    }
  const consumer = await verifyConsumer(selection, target, errors, decoded);
  return {
    consumer,
    bindings: selection.proof.bindings.length,
    hashes: selection.hashes.size,
    archiveReads: [],
    archiveBytes: 0,
    errors,
  };
}

// Only immutable complete content is published. Stage a verified ZIP's needed
// entries and validate its whole digest/list before exposing ANY of them.
export async function syncCardAssets({
  root,
  store,
  target,
  packages,
  selection,
  provideArchive,
}) {
  ({ store, target } = assertCardAssetSyncRoots(root, store, target, packages));
  directory(path.join(store, "sha256"), true);
  directory(path.join(target, selection.kind), true);
  const missing = new Map(),
    reads = [],
    decoded = new Set();
  // Only game faces have a small, bounded decode size. Keep production art
  // serial. Check each unique digest before exposing any consumer files.
  const entries = [...selection.hashes];
  for (let i = 0; i < entries.length; ) {
    const batch = entries.slice(i, i + (selection.kind === "game" ? 4 : 1));
    const identity = batch.findIndex(([, b]) => b.language === "identity");
    if (identity >= 0) batch.length = Math.max(1, identity);
    i += batch.length;
    const results = await Promise.allSettled(
      batch.map(async ([hash, b]) => {
        await checkContent(storeFile(store, hash), b, selection, decoded);
      }),
    );
    // Wait for all in-flight reads. Preserve manifest order for errors and
    // archive requests, including when several entries are missing.
    for (const [index, result] of results.entries()) {
      if (result.status === "fulfilled") continue;
      if (result.reason?.code !== "ENOENT") throw result.reason;
      const [hash, binding] = batch[index];
      missing.set(hash, binding);
    }
  }
  const requested = new Map();
  for (const [hash, b] of missing) {
    const name = selection.proof.sources[hash].archive;
    if (!requested.has(name)) requested.set(name, new Map());
    requested.get(name).set(hash, b);
  }
  for (const [name, needed] of requested) {
    const archive = selection.index.archives.find((a) => a.name === name);
    let stage;
    try {
      // Only the explicit delivery preparation may supply an archive on
      // demand. Warm content never calls this hook; the local sync CLI has
      // no network path. The file is always reverified below.
      if (provideArchive) await provideArchive(archive);
      const file = safeIn(directory(packages), name);
      const st = regular(file);
      if (st.size !== archive.byteSize) fail("archive_size:" + name);
      stage = mkdtempSync(path.join(store, ".asset-incoming-"));
      const expectedSizes = new Map(
        [...needed].map(([h, b]) => [h, b.byteSize]),
      );
      const proof = verifyCardAssetZip(
        file,
        archive.containedHashes,
        archiveLimit,
        selection.kind,
        expectedSizes,
        (hash, bytes) => writeDurable(path.join(stage, hash), bytes),
      );
      if (
        proof.sha256 !== archive.sha256 ||
        proof.byteSize !== archive.byteSize
      )
        fail("archive_digest:" + name);
      reads.push({ name, byteSize: proof.byteSize });
      for (const [hash, b] of needed)
        await checkContent(path.join(stage, hash), b, selection, decoded);
      for (const [hash, b] of needed) {
        const to = storeFile(store, hash);
        try {
          linkSync(path.join(stage, hash), to);
        } catch (error) {
          if (error.code !== "EEXIST") throw error; // another process won; verify winner
        }
        await checkContent(to, b, selection, decoded);
      }
    } catch (error) {
      throw Error(
        "card_asset_archive:" +
          name +
          ":bindings=" +
          [...needed.values()]
            .slice(0, 3)
            .map((b) => b.logicalPath)
            .join(",") +
          ":" +
          needed.size +
          ":" +
          error.message,
        {
          cause: error,
        },
      );
    } finally {
      if (stage) rmSync(stage, { recursive: true, force: true });
    } // own unpublished staging only
  }

  const dest = selectionPath(target, selection);
  // A workspace requests a particular immutable selection, never global current.
  if (!existsSync(dest)) {
    const stage = mkdtempSync(path.join(target, selection.kind, ".selection-"));
    try {
      const paths = new Map(
        selection.proof.bindings.map((b) => [b.logicalPath, b]),
      );
      for (const [logical, b] of paths) {
        const bytes = await checkContent(
          storeFile(store, b.sha256),
          b,
          selection,
          decoded,
        );
        const file = safeIn(stage, logical);
        directory(path.dirname(file), true);
        writeDurable(file, bytes); // separate file: consumer can't change shared store
      }
      try {
        renameSync(stage, dest);
      } catch (error) {
        if (
          !["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code) ||
          !existsSync(dest)
        )
          throw error;
      }
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
  const errors = [];
  await verifyConsumer(selection, target, errors, decoded);
  if (errors.length) fail("consumer_verification:" + JSON.stringify(errors));
  return {
    consumer: dest,
    bindings: selection.proof.bindings.length,
    hashes: selection.hashes.size,
    archiveReads: reads,
    archiveBytes: reads.reduce((a, b) => a + b.byteSize, 0),
    errors,
  };
}

function parseArgs(args, mode) {
  const opts = {};
  const allowed = [
    "root",
    "kind",
    "index",
    "index-sha256",
    "basis",
    "store",
    "target",
    ...(mode === "sync" ? ["packages"] : []),
  ];
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].slice(2),
      value = args[i + 1];
    if (
      !args[i].startsWith("--") ||
      !allowed.includes(key) ||
      key in opts ||
      !value ||
      value.startsWith("--")
    )
      fail("argument:" + args[i]);
    opts[key] = value;
  }
  if (
    ["kind", "index", "index-sha256", "basis", "store", "target"].some(
      (k) => !opts[k],
    ) ||
    (mode === "sync" && !opts.packages)
  )
    fail("required_arguments");
  return opts;
}
export async function main(args) {
  const mode = args.shift();
  if (!["sync", "verify"].includes(mode)) fail("mode");
  const opts = parseArgs(args, mode);
  const root = path.resolve(
    opts.root ?? path.resolve(import.meta.dirname, ".."),
  );
  // Independently validate the existing authoritative game binding graph.
  const { collectCardAssetBindings } =
    await import("./lib/card-asset-bindings.mjs");
  const game = await collectCardAssetBindings({
    root,
    verifyFiles: false,
    requireComplete: true,
  });
  const inventory =
    opts.kind === "production"
      ? await (
          await import("./lib/card-production-bindings.mjs")
        ).collectProductionBindings({
          root,
          verifyFiles: false,
          requireComplete: true,
        })
      : game;
  if (inventory.issues.length)
    fail("current_inventory:" + JSON.stringify(inventory.issues));
  const selection = resolveSelection({
    indexFile: opts.index,
    indexSha: opts["index-sha256"],
    basis: opts.basis,
    kind: opts.kind,
    current: inventory.bindings,
  });
  const result = await (mode === "sync" ? syncCardAssets : verifyCardAssets)({
    root,
    store: opts.store,
    target: opts.target,
    packages: opts.packages,
    selection,
  });
  console.log(JSON.stringify(result));
  if (result.errors.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
