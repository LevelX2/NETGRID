import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  chmodSync,
  closeSync,
  constants,
  fstatSync,
  lstatSync,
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

// This small trusted supervisor module uses only Node built-ins. The signed
// software archive binds the exact game index; the unprivileged preparation
// tool uses the shared package/sync validators. Root never executes candidate
// code as root, and seals only the exact independently measured image bytes.
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const digest = /^[a-f0-9]{64}$/;
const commit = /^[a-f0-9]{40}$/;
const repository = "LevelX2/NETGRID-Assets";
const indexLimit = 64 * 1024 * 1024;
const identityFields = [
  "repository",
  "releaseTag",
  "indexName",
  "indexByteSize",
  "indexSha256",
  "imageBasis",
];
const fail = (code) => {
  throw Error(code);
};
const exactKeys = (value, fields) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === fields.length &&
  fields.every((field) => Object.hasOwn(value, field));
const safeGamePath = (value) =>
  typeof value === "string" &&
  /^(?:generated-[a-z0-9-]+\/[a-z0-9_-]+\.webp|de\/rendered\/full\/[a-z0-9_-]+\.webp)$/.test(
    value,
  );
const realDirectory = (dir) => {
  const stat = lstatSync(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() || realpathSync(dir) !== dir)
    fail("linux_game_asset_directory_invalid");
  return stat;
};
function protectedDirectory(dir, owner) {
  const stat = realDirectory(dir);
  if (stat.uid !== owner || (stat.mode & 0o022) !== 0)
    fail("linux_game_assets_unprotected");
}
function readRegular(file, limit, exact, owner) {
  const st = lstatSync(file);
  if (
    !st.isFile() ||
    st.isSymbolicLink() ||
    realpathSync(file) !== file ||
    st.size < 1 ||
    st.size > limit ||
    (exact !== undefined && st.size !== exact) ||
    (owner !== undefined && (st.uid !== owner || (st.mode & 0o022) !== 0))
  )
    fail("linux_game_asset_file_invalid");
  const fd = openSync(
    file,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const held = fstatSync(fd);
    if (
      !held.isFile() ||
      held.size !== st.size ||
      held.ino !== st.ino ||
      held.dev !== st.dev ||
      (owner !== undefined && (held.uid !== owner || (held.mode & 0o022) !== 0))
    )
      fail("linux_game_asset_file_invalid");
    const bytes = readFileSync(fd);
    if (bytes.length !== st.size || fstatSync(fd).size !== st.size)
      fail("linux_game_asset_file_invalid");
    return bytes;
  } finally {
    closeSync(fd);
  }
}
function checkedPath(base, rel) {
  if (!safeGamePath(rel)) fail("linux_game_asset_path_invalid");
  const file = path.resolve(base, rel);
  if (!file.startsWith(base + path.sep)) fail("linux_game_asset_path_invalid");
  return file;
}
function identityValid(value, withCount = false) {
  return (
    exactKeys(
      value,
      withCount ? [...identityFields, "bindingCount"] : identityFields,
    ) &&
    value.repository === repository &&
    typeof value.releaseTag === "string" &&
    /^assets-game-[a-z0-9][a-z0-9._-]{0,80}$/.test(value.releaseTag) &&
    !value.releaseTag.includes("..") &&
    !value.releaseTag.includes("latest") &&
    !value.releaseTag.endsWith(".") &&
    value.indexName === value.releaseTag + ".index.json" &&
    Number.isSafeInteger(value.indexByteSize) &&
    value.indexByteSize > 0 &&
    value.indexByteSize <= indexLimit &&
    typeof value.indexSha256 === "string" &&
    digest.test(value.indexSha256) &&
    typeof value.imageBasis === "string" &&
    commit.test(value.imageBasis) &&
    (!withCount ||
      (Number.isSafeInteger(value.bindingCount) && value.bindingCount > 0))
  );
}
// The versioned selection and exact index bytes were validated against the
// authoritative current collectors when building the signed program archive.
// The installed verifier checks that identity and the safe complete game paths,
// without a second catalog, Git checkout, pnpm or production index.
export function readLinuxGameBinding(releaseDir) {
  const root = realpathSync(releaseDir);
  const owner = realDirectory(root).uid;
  protectedDirectory(root, owner);
  for (const name of ["data", "data/card-assets", "game-assets"])
    protectedDirectory(path.join(root, name), owner);
  const build = JSON.parse(
    readRegular(path.join(root, "build.json"), 32768, undefined, owner),
  );
  const gameAssets = build.gameAssets;
  if (build.updateProtocol !== 3 || !identityValid(gameAssets, true))
    fail("linux_game_binding_invalid");
  const selection = JSON.parse(
    readRegular(
      path.join(root, "data/card-assets/delivery-selection.json"),
      65536,
      undefined,
      owner,
    ),
  );
  if (
    selection.schemaVersion !== "netgrid-card-asset-delivery-selection-v1" ||
    !identityValid(selection.game) ||
    identityFields.some((key) => selection.game[key] !== gameAssets[key])
  )
    fail("linux_game_binding_invalid");
  const indexFile = path.join(root, "game-assets", gameAssets.indexName);
  const bytes = readRegular(
    indexFile,
    indexLimit,
    gameAssets.indexByteSize,
    owner,
  );
  if (sha(bytes) !== gameAssets.indexSha256) fail("linux_game_index_digest");
  const index = JSON.parse(bytes.toString("utf8"));
  if (
    index.schemaVersion !== "netgrid-card-asset-package-index-v1" ||
    index.status !== "release-candidate" ||
    index.mode !== "publication" ||
    index.previousIndex !== null ||
    index.releaseTag !== gameAssets.releaseTag ||
    index.basisCommit !== gameAssets.imageBasis ||
    !Array.isArray(index.bindings) ||
    index.bindings.length !== gameAssets.bindingCount
  )
    fail("linux_game_binding_invalid");
  const seen = new Set();
  for (const row of index.bindings) {
    if (
      !safeGamePath(row?.logicalPath) ||
      seen.has(row.logicalPath) ||
      typeof row.sha256 !== "string" ||
      !digest.test(row.sha256) ||
      !Number.isSafeInteger(row.byteSize) ||
      row.byteSize < 1 ||
      row.byteSize >= 2 ** 31
    )
      fail("linux_game_binding_invalid");
    seen.add(row.logicalPath);
  }
  return { root, gameAssets, index, indexFile, bindings: index.bindings };
}
export function linuxGameSelectionDir(
  releaseDir,
  binding = readLinuxGameBinding(releaseDir),
) {
  return path.join(
    path.dirname(realpathSync(releaseDir)),
    "game-assets",
    "game",
    binding.gameAssets.indexSha256,
  );
}
function directoryIfMissing(dir, owner) {
  try {
    mkdirSync(dir, { mode: 0o755 });
    chmodSync(dir, 0o755);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  protectedDirectory(dir, owner);
}
function pool(releaseDir, owner, create = false) {
  const parent = path.dirname(realpathSync(releaseDir));
  protectedDirectory(parent, owner);
  const top = path.join(parent, "game-assets"),
    game = path.join(top, "game");
  for (const dir of [top, game]) {
    if (create) directoryIfMissing(dir, owner);
    else protectedDirectory(dir, owner);
  }
  return game;
}
function verifyFiles(dir, bindings, owner, checkBytes = true) {
  protectedDirectory(dir, owner);
  const expected = new Map(bindings.map((row) => [row.logicalPath, row]));
  const directories = new Set(
    bindings.flatMap(({ logicalPath }) => {
      const parts = logicalPath.split("/");
      return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
    }),
  );
  function walk(folder) {
    protectedDirectory(folder, owner);
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name),
        rel = path.relative(dir, file).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (!directories.has(rel)) fail("linux_game_unexpected_file");
        walk(file);
      } else {
        const row = expected.get(rel);
        if (!row || !entry.isFile() || entry.isSymbolicLink())
          fail("linux_game_unexpected_file");
        const stat = lstatSync(file);
        if (
          stat.uid !== owner ||
          (stat.mode & 0o022) !== 0 ||
          stat.size !== row.byteSize ||
          realpathSync(file) !== file
        )
          fail("linux_game_asset_file_invalid");
        if (
          checkBytes &&
          sha(readRegular(file, row.byteSize, row.byteSize, owner)) !==
            row.sha256
        )
          fail("linux_game_asset_digest");
        expected.delete(rel);
      }
    }
  }
  walk(dir);
  if (expected.size) fail("linux_game_asset_missing");
  return dir;
}
export function verifySealedLinuxGameSelection({
  releaseDir,
  binding = readLinuxGameBinding(releaseDir),
  owner = lstatSync(realpathSync(releaseDir)).uid,
  checkBytes = true,
}) {
  const dir = linuxGameSelectionDir(releaseDir, binding);
  pool(releaseDir, owner);
  return verifyFiles(dir, binding.bindings, owner, checkBytes);
}
function existingSelection(releaseDir, binding, owner) {
  const dest = linuxGameSelectionDir(releaseDir, binding);
  // Missing is allowed in preparation only; an existing invalid selection
  // is never silently replaced, repaired or treated as a cache miss.
  const parent = path.dirname(realpathSync(releaseDir));
  protectedDirectory(parent, owner);
  for (const dir of [
    path.join(parent, "game-assets"),
    path.join(parent, "game-assets", "game"),
  ]) {
    if (!lstatSync(dir, { throwIfNoEntry: false })) return undefined;
    protectedDirectory(dir, owner);
  }
  if (!lstatSync(dest, { throwIfNoEntry: false })) return undefined;
  return verifySealedLinuxGameSelection({ releaseDir, binding, owner });
}
export function sealLinuxGameSelection({
  releaseDir,
  source,
  binding = readLinuxGameBinding(releaseDir),
  owner = process.getuid(),
}) {
  const existing = existingSelection(releaseDir, binding, owner);
  if (existing) return existing;
  source = path.resolve(source);
  realDirectory(source);
  const parent = pool(releaseDir, owner, true);
  const dest = linuxGameSelectionDir(releaseDir, binding);
  const stage = mkdtempSync(path.join(parent, ".stage-"));
  try {
    const made = new Set([stage]);
    for (const row of binding.bindings) {
      const from = checkedPath(source, row.logicalPath),
        to = checkedPath(stage, row.logicalPath);
      const bytes = readRegular(from, row.byteSize, row.byteSize);
      if (sha(bytes) !== row.sha256) fail("linux_game_asset_digest");
      // Every newly made directory is root-owned; the stage is inaccessible to
      // the service until fully checked and atomically published.
      const parents = [];
      for (let dir = path.dirname(to); !made.has(dir); dir = path.dirname(dir))
        parents.push(dir);
      for (const dir of parents.reverse()) {
        mkdirSync(dir, { mode: 0o755 });
        chmodSync(dir, 0o755);
        made.add(dir);
      }
      writeFileSync(to, bytes, { flag: "wx", mode: 0o644 });
      chmodSync(to, 0o644);
    }
    verifyFiles(stage, binding.bindings, owner, true);
    chmodSync(stage, 0o755);
    if (lstatSync(dest, { throwIfNoEntry: false }))
      return verifySealedLinuxGameSelection({ releaseDir, binding, owner });
    try {
      renameSync(stage, dest);
    } catch (error) {
      if (
        !["EEXIST", "ENOTEMPTY"].includes(error.code) ||
        !lstatSync(dest, { throwIfNoEntry: false })
      )
        throw error;
      return verifySealedLinuxGameSelection({ releaseDir, binding, owner });
    }
    return dest;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
// Stage only an already signature-verified/promoted software directory.
// The subprocess gets no service secrets, no DB path, no operator token.
export async function prepareAndSealLinuxGameAssets({
  releaseDir,
  cache,
  uid,
  gid,
  owner = process.getuid(),
  execute = promisify(execFile),
}) {
  releaseDir = realpathSync(releaseDir);
  const binding = readLinuxGameBinding(releaseDir);
  protectedDirectory(releaseDir, owner);
  const existing = existingSelection(releaseDir, binding, owner);
  if (existing) return existing;
  cache = path.resolve(cache);
  if (
    !Number.isSafeInteger(uid) ||
    uid < 1 ||
    !Number.isSafeInteger(gid) ||
    gid < 1 ||
    cache === releaseDir ||
    cache.startsWith(releaseDir + path.sep) ||
    releaseDir.startsWith(cache + path.sep)
  )
    fail("linux_game_preparation_invalid");
  try {
    await execute(
      process.execPath,
      [
        path.join(releaseDir, "scripts/linux/prepare-game-assets.mjs"),
        "--root",
        releaseDir,
        "--cache",
        cache,
      ],
      {
        uid,
        gid,
        cwd: releaseDir,
        timeout: 2 * 60 * 60 * 1000,
        maxBuffer: 1024 * 1024,
        env: { NODE_ENV: "production", HOME: cache },
      },
    );
  } catch (error) {
    // Classify only a bounded safe code, not subprocess paths or messages.
    const detail =
      typeof error?.stderr === "string" ? error.stderr.slice(0, 4096) : "";
    if (/(?:digest|sha256|checksum|zip_invalid|asset_file_size)/i.test(detail))
      fail("linux_game_asset_digest");
    if (/(?:status_404|not_found|asset_missing|archive_missing)/i.test(detail))
      fail("linux_game_asset_missing");
    fail("linux_game_preparation_failed");
  }
  // Never trust a path or proof emitted by the subprocess. Derive the exact
  // expected consumer and independently measure all signed index bindings.
  const source = path.join(
    cache,
    "selection",
    "game",
    binding.gameAssets.indexSha256,
  );
  return sealLinuxGameSelection({ releaseDir, source, binding, owner });
}
