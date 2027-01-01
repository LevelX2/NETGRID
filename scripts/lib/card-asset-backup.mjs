import { createHash } from "node:crypto";
import {
  constants,
  copyFileSync,
  createReadStream,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  assetPublicationRepository,
  isAssetPublicationHeader,
  isAssetPublicationTag,
} from "./card-asset-publication-contract.mjs";
import { verifyCardAssetZip } from "./card-asset-zip.mjs";
import {
  resolveSelection,
  syncCardAssets,
  verifyCardAssets,
} from "../sync-card-assets.mjs";

const hex = /^[a-f0-9]{64}$/;
const legacy = /^\d{4}-\d\d-\d\d_[a-f0-9]{10}(?:-asset-packages)?$/;
const planName = "publication-plan.json";
const listName = "sicherungsumfang.json";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
function fail(code) {
  throw Error("card_asset_backup_invalid:" + code);
}
function check(file, dir = false) {
  const st = lstatSync(file);
  if (
    st.isSymbolicLink() ||
    realpathSync(file) !== file ||
    !(dir ? st.isDirectory() : st.isFile())
  )
    fail("redirect:" + file);
  return st;
}
function exists(file) {
  return !!lstatSync(file, { throwIfNoEntry: false });
}
function read(file, sha) {
  if (!hex.test(sha) || check(file).size > 64 * 1024 * 1024)
    fail("metadata:" + file);
  const bytes = readFileSync(file);
  if (digest(bytes) !== sha) fail("digest:" + file);
  return JSON.parse(bytes.toString("utf8"));
}
async function matches(file, size, sha) {
  if (check(file).size !== size) return false;
  const hash = createHash("sha256");
  for await (const part of createReadStream(file)) hash.update(part);
  return hash.digest("hex") === sha;
}
function directory(file) {
  if (!exists(file)) {
    directory(path.dirname(file));
    mkdirSync(file);
  }
  check(file, true);
  return file;
}
function archiveProof(file, a, kind) {
  const proof = verifyCardAssetZip(file, a.containedHashes, undefined, kind);
  if (proof.sha256 !== a.sha256 || proof.byteSize !== a.byteSize)
    fail("archive:" + a.name);
}

// Older ZIPs can predate the hash pool. Resolve their original locations
// through the backup lists without opening the historical image archives.
function legacyLocation(base, kind, a) {
  for (const dir of readdirSync(base)) {
    if (!/^paket-[a-f0-9]{64}$/.test(dir)) continue;
    const file = path.join(base, dir, listName);
    if (!exists(file)) continue;
    if (check(file).size > 64 * 1024 * 1024) fail("metadata:" + file);
    const list = JSON.parse(readFileSync(file, "utf8"));
    const entry = list.files.find(
      (row) =>
        row.path === kind + "/" + a.name &&
        row.sha256 === a.sha256 &&
        row.byteSize === a.byteSize,
    );
    if (entry) return entry.stored;
  }
  fail("missing:" + a.name);
}
async function locate(base, kind, a, inherited) {
  const pool = "archives/" + a.sha256 + ".zip";
  const pooled = path.join(base, pool);
  if (!exists(base) || exists(pooled)) return pool;
  if (inherited) return legacyLocation(base, kind, a);
  for (const folder of readdirSync(base)
    .filter((x) => legacy.test(x))
    .sort()
    .reverse()) {
    const dir = path.join(base, folder, kind);
    if (!exists(dir)) continue;
    check(dir, true);
    for (const name of readdirSync(dir).sort()) {
      if (
        !/^(?:assets|draft)-(game|production)-[a-z0-9._-]+-part-\d+\.zip$/.test(
          name,
        )
      )
        continue;
      if (await matches(path.join(dir, name), a.byteSize, a.sha256))
        return [folder, kind, name].join("/");
    }
  }
  return pool;
}
function checkPlan(plan) {
  const kinds = new Set();
  if (
    Object.keys(plan).length !== 5 ||
    plan.schemaVersion !== "netgrid-card-asset-publication-plan-v1" ||
    plan.status !== "local-only" ||
    plan.repository !== assetPublicationRepository ||
    !/^[a-f0-9]{40}$/.test(plan.basisCommit) ||
    !Array.isArray(plan.releases) ||
    !plan.releases.length
  )
    fail("plan");
  for (const r of plan.releases) {
    if (
      kinds.has(r.kind) ||
      !isAssetPublicationTag(r.releaseTag, r.kind) ||
      r.index.name !== r.releaseTag + ".index.json" ||
      !hex.test(r.index.sha256)
    )
      fail("release");
    kinds.add(r.kind);
  }
}
function select(plan, r, file, current) {
  const s = resolveSelection({
    indexFile: file,
    indexSha: r.index.sha256,
    basis: plan.basisCommit,
    kind: r.kind,
    current,
  });
  const index = s.index;
  if (
    !isAssetPublicationHeader(index, r.kind) ||
    index.releaseTag !== r.releaseTag ||
    check(file).size !== r.index.byteSize ||
    s.proof.bindings.length !== r.bindings ||
    s.hashes.size !== r.requiredContentHashes
  )
    fail("selection:" + r.kind);
  const reused = index.archives.filter((a) => a.releaseTag !== r.releaseTag);
  const added = index.archives.filter((a) => a.releaseTag === r.releaseTag);
  if (
    !isDeepStrictEqual(reused, r.reusedArchiveSources) ||
    added.length !== r.assets.length
  )
    fail("archive_list");
  for (const [i, a] of added.entries()) {
    const draft = r.assets[i];
    if (
      !/^draft-[a-z0-9][a-z0-9._-]{0,80}-part-\d+\.zip$/.test(
        draft.sourceArchiveName,
      ) ||
      draft.name !== a.name ||
      draft.sha256 !== a.sha256 ||
      draft.byteSize !== a.byteSize ||
      !isDeepStrictEqual(draft.containedHashes, a.containedHashes)
    )
      fail("draft:" + a.name);
  }
  return s;
}

async function restore({ root, base, entries, plan, inventory }) {
  const tmp = mkdtempSync(
    path.join(realpathSync(os.tmpdir()), "netgrid-restore-"),
  );
  try {
    for (const row of entries) {
      const source = path.join(base, row.stored),
        file = path.join(tmp, row.path);
      check(source);
      directory(path.dirname(file));
      copyFileSync(source, file, constants.COPYFILE_EXCL);
      if (!(await matches(file, row.byteSize, row.sha256)))
        fail("restore_digest:" + row.path);
    }
    const results = [];
    for (const r of plan.releases) {
      const packages = path.join(tmp, r.kind);
      const selection = select(
        plan,
        r,
        path.join(packages, r.index.name),
        inventory[r.kind],
      );
      const options = {
        root,
        packages,
        selection,
        store: path.join(tmp, r.kind + "-store"),
        target: path.join(tmp, "consumer"),
      };
      const synced = await syncCardAssets(options);
      // A retained delta archive may contain only retired bindings.
      const used = new Set(synced.archiveReads.map((a) => a.name));
      for (const a of selection.index.archives)
        if (!used.has(a.name))
          archiveProof(path.join(packages, a.name), a, r.kind);
      const report = await verifyCardAssets(options);
      if (report.errors.length)
        fail("restore:" + JSON.stringify(report.errors));
      results.push({
        kind: r.kind,
        tag: r.releaseTag,
        indexSha256: r.index.sha256,
        bindings: report.bindings,
        hashes: report.hashes,
      });
    }
    return results;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const backupLimitBytes = 100_000_000_000;

function storedBytes(dir) {
  check(dir, true);
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    bytes += entry.isDirectory() ? storedBytes(file) : check(file).size;
  }
  return bytes;
}

export function checkBackupSize(base, requiredBytes) {
  const existingBytes = exists(base) ? storedBytes(base) : 0;
  const totalBytes = existingBytes + requiredBytes;
  if (totalBytes > backupLimitBytes)
    fail(
      "size_limit:existing=" +
        existingBytes +
        ":required=" +
        requiredBytes +
        ":limit=" +
        backupLimitBytes,
    );
  return {
    existingBytes,
    requiredBytes,
    totalBytes,
    limitBytes: backupLimitBytes,
  };
}

export async function backupPublication({
  root,
  base,
  planFile,
  planSha,
  inventory,
  dirs = {},
  verifyOnly = false,
  folder = "paket-" + planSha,
  manifestSha,
  waitForSync,
}) {
  if (
    !hex.test(planSha) ||
    (!verifyOnly && folder !== "paket-" + planSha) ||
    (folder !== "paket-" + planSha && !legacy.test(folder)) ||
    (verifyOnly && !hex.test(manifestSha))
  )
    fail("arguments");
  const dest = path.join(base, folder);
  const listFile = path.join(dest, listName);
  const source = verifyOnly
    ? path.join(dest, planName)
    : path.resolve(planFile);
  const plan = read(source, planSha);
  checkPlan(plan);
  if (verifyOnly && typeof waitForSync !== "function") fail("sync_required");
  if (verifyOnly || exists(base)) check(base, true);
  const list = verifyOnly ? read(listFile, manifestSha) : null;
  if (verifyOnly && !Array.isArray(list.files)) fail("manifest");
  const results = [];
  const checkedPaths = new Set();
  const entries = [],
    pending = new Map();
  async function add(
    logical,
    stored,
    byteSize,
    sha256,
    local,
    archive,
    kind,
    inherited = false,
  ) {
    const target = path.join(base, stored);
    entries.push({ path: logical, stored, byteSize, sha256 });
    if (inherited && !verifyOnly) {
      if (!exists(target) || check(target).size !== byteSize)
        fail("missing:" + stored);
      return;
    }
    checkedPaths.add(target);
    if (exists(target)) {
      if (!(await matches(target, byteSize, sha256)))
        fail("existing_file:" + stored);
    } else if (verifyOnly) fail("missing:" + stored);
    else if (!pending.has(stored)) {
      if (!local || !(await matches(local, byteSize, sha256)))
        fail("source:" + logical);
      if (archive) archiveProof(local, archive, kind);
      pending.set(stored, { local, byteSize, sha256 });
    }
  }
  await add(
    planName,
    folder + "/" + planName,
    check(source).size,
    planSha,
    source,
  );
  for (const r of plan.releases) {
    const kind = r.kind,
      logical = kind + "/" + r.index.name;
    const file = verifyOnly
      ? path.join(dest, logical)
      : path.join(path.dirname(source), r.index.name);
    const { index, proof, hashes } = select(plan, r, file, inventory[kind]);
    results.push({
      kind,
      tag: r.releaseTag,
      indexSha256: r.index.sha256,
      bindings: proof.bindings.length,
      hashes: hashes.size,
    });
    await add(
      logical,
      folder + "/" + logical,
      r.index.byteSize,
      r.index.sha256,
      file,
    );
    for (const a of index.archives) {
      const name = kind + "/" + a.name;
      const inherited = a.releaseTag !== r.releaseTag;
      const stored = verifyOnly
        ? (list.files.find((e) => e.path === name)?.stored ??
          folder + "/" + name)
        : await locate(base, kind, a, inherited);
      if (
        stored !== "archives/" + a.sha256 + ".zip" &&
        stored !== folder + "/" + name &&
        !/^\d{4}-\d\d-\d\d_[a-f0-9]{10}(?:-asset-packages)?\/(?:game|production)\/(?:assets|draft)-[a-z0-9._-]+-part-\d+\.zip$/.test(
          stored,
        )
      )
        fail("archive_path");
      const original =
        r.assets.find((e) => e.name === a.name)?.sourceArchiveName ?? a.name;
      await add(
        name,
        stored,
        a.byteSize,
        a.sha256,
        dirs[kind] && path.resolve(dirs[kind], original),
        a,
        kind,
        inherited,
      );
    }
  }
  const record = { basisCommit: plan.basisCommit, files: entries };
  const bytes = Buffer.from(JSON.stringify(record, null, 2) + "\n");
  const sha = verifyOnly ? manifestSha : digest(bytes);
  let wroteList = false;
  let backupSize = null;
  if (verifyOnly) {
    const byPath = (a, b) => a.path.localeCompare(b.path);
    const normalized = list.files.map((e) => ({
      ...e,
      stored: e.stored ?? folder + "/" + e.path,
    }));
    if (
      list.basisCommit !== plan.basisCommit ||
      !isDeepStrictEqual(normalized.sort(byPath), [...entries].sort(byPath))
    )
      fail("manifest");
  } else {
    const needsList = !exists(listFile);
    if (!needsList) read(listFile, sha);
    const requiredBytes = [...pending.values()].reduce(
      (sum, entry) => sum + entry.byteSize,
      needsList ? bytes.length : 0,
    );
    backupSize = checkBackupSize(base, requiredBytes);
    for (const [stored, { local, byteSize, sha256 }] of pending) {
      const file = path.join(base, stored);
      directory(path.dirname(file));
      copyFileSync(local, file, constants.COPYFILE_EXCL);
      if (!(await matches(file, byteSize, sha256)))
        fail("copied_file:" + stored);
    }
    if (needsList) {
      directory(dest);
      writeFileSync(listFile, bytes, { flag: "wx", flush: true });
      read(listFile, sha);
      wroteList = true;
    }
  }
  const paths = [...checkedPaths, listFile];
  let restored = null;
  if (verifyOnly) {
    await waitForSync(paths);
    read(listFile, sha);
    restored = await restore({ root, base, entries, plan, inventory });
    await waitForSync(paths);
    read(listFile, sha);
  }
  return {
    basisCommit: plan.basisCommit,
    planSha256: planSha,
    manifestSha256: sha,
    folder,
    locallyVerifiedFiles: paths.length,
    synchronizedFiles: verifyOnly ? paths.length : null,
    copiedFiles: pending.size + Number(wroteList),
    copiedBytes: backupSize?.requiredBytes ?? 0,
    backupSize,
    restoredFrom: verifyOnly ? "synchronized-folder" : null,
    results: verifyOnly ? restored : results,
  };
}
