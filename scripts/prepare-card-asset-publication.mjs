import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  assetPublicationMode,
  assetPublicationRepository,
  assetPublicationStatus,
  isAssetPublicationTag,
} from "./lib/card-asset-publication-contract.mjs";
import {
  buildSourceMap,
  packageKind,
  resolvePackageIndex,
  verifyPackageIndex,
} from "./package-card-assets.mjs";
import { matchCurrentBindings } from "./sync-card-assets.mjs";

const fullSha = /^[a-f0-9]{64}$/;
const basisRef = /^[a-f0-9]{40}$/;
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const indexLimit = 64 * 1024 * 1024;
const encode = (value) => Buffer.from(JSON.stringify(value, null, 2) + "\n");
const fail = (detail) => {
  throw Error("card_asset_publication_invalid:" + detail);
};

function readDraft({ indexFile, indexSha, kind, basis, current }) {
  const file = path.resolve(indexFile);
  if (!fullSha.test(indexSha ?? "")) fail("required_index_sha:" + kind);
  const st = lstatSync(file);
  if (
    !st.isFile() ||
    st.isSymbolicLink() ||
    realpathSync(file) !== file ||
    st.size < 1 ||
    st.size > indexLimit
  )
    fail("index_file:" + kind);
  const bytes = readFileSync(file);
  if (bytes.length !== st.size || digest(bytes) !== indexSha)
    fail("index_hash:" + kind);
  const index = JSON.parse(bytes.toString("utf8"));
  if (
    index.status !== "draft-local" ||
    packageKind(index) !== kind ||
    index.basisCommit !== basis ||
    path.basename(file) !== index.releaseTag + ".index.json"
  )
    fail("index_kind_basis_or_name:" + kind);
  const proof = verifyPackageIndex(
    index,
    path.dirname(file),
    new Map(),
    new Set(),
    false,
    true,
  );
  matchCurrentBindings(proof.bindings, current, kind);
  return {
    index,
    proof,
    sourceIndex: {
      name: path.basename(file),
      sha256: indexSha,
      byteSize: bytes.length,
    },
  };
}

function prepareKind({
  kind,
  releaseTag,
  indexFile,
  indexSha,
  current,
  basis,
}) {
  if (!isAssetPublicationTag(releaseTag, kind)) fail("release_tag:" + kind);
  const {
    index: draft,
    proof,
    sourceIndex,
  } = readDraft({ indexFile, indexSha, kind, basis, current });
  const required = new Set(Object.keys(proof.sources));
  const retained = draft.archives.filter((archive) =>
    archive.containedHashes.some((hash) => required.has(hash)),
  );
  const assets = [];
  const archives = retained.map((archive, i) => {
    const name =
      releaseTag + "-part-" + String(i + 1).padStart(4, "0") + ".zip";
    assets.push({
      name,
      byteSize: archive.byteSize,
      sha256: archive.sha256,
      sourceArchiveName: archive.name,
      sourceReleaseTag: archive.releaseTag,
      containedHashes: archive.containedHashes,
    });
    return {
      ...archive,
      repository: assetPublicationRepository,
      releaseTag,
      name,
    };
  });
  const { sources } = buildSourceMap(proof.bindings, archives, kind);
  const index = {
    schemaVersion: draft.schemaVersion,
    status: assetPublicationStatus,
    basisCommit: basis,
    releaseTag,
    mode: assetPublicationMode,
    previousIndex: null,
    bindings: proof.bindings,
    archives,
    sources,
  };
  // Recheck the new independent metadata with the same strict index validator.
  // The byte proofs above apply to exactly the archive sizes, hashes and entries
  // retained here. Names/target tags change; no archive is rewritten.
  resolvePackageIndex(index);
  const bytes = encode(index);
  if (bytes.length > indexLimit) fail("candidate_index_size:" + kind);
  const candidate = {
    name: releaseTag + ".index.json",
    byteSize: bytes.length,
    sha256: digest(bytes),
  };
  const retainedUnboundHashes = archives
    .flatMap((a) => a.containedHashes)
    .filter((h) => !required.has(h))
    .sort();
  return {
    bytes,
    result: {
      kind,
      releaseTag,
      sourceIndex,
      index: candidate,
      schemaVersion: index.schemaVersion,
      bindings: proof.bindings.length,
      requiredContentHashes: required.size,
      retainedUnboundHashes,
      omittedArchiveNames: draft.archives
        .filter((archive) => !retained.includes(archive))
        .map((archive) => archive.name),
      assetCount: assets.length + 1,
      downloadByteSize:
        bytes.length + assets.reduce((sum, asset) => sum + asset.byteSize, 0),
      assets,
    },
  };
}

function outputDirectory(root, out) {
  const output = path.resolve(out);
  const source = realpathSync(path.resolve(root));
  const rel = path.relative(source, output);
  const inside =
    rel === "" ||
    (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep));
  if (inside && rel !== "output" && !rel.startsWith("output" + path.sep))
    fail("output_inside_source_tree");
  if (
    output === source ||
    existsSync(output) ||
    realpathSync(path.dirname(output)) !== path.dirname(output)
  )
    fail("output_must_be_fresh:" + output);
  return output;
}

// Inputs are proven local Draft indexes. No network or publishing authority
// exists in this module. The CLI supplies the real current inventory; the
// exported core also permits small independent synthetic fixtures.
export function prepareCardAssetPublication({
  root,
  basis,
  game,
  production,
  out,
}) {
  if (!basisRef.test(basis ?? "")) fail("basis_commit");
  const output = outputDirectory(root, out);
  const prepared = [
    prepareKind({ ...game, kind: "game", basis }),
    prepareKind({ ...production, kind: "production", basis }),
  ];
  const plan = {
    schemaVersion: "netgrid-card-asset-publication-plan-v1",
    status: "local-only",
    repository: assetPublicationRepository,
    basisCommit: basis,
    releases: prepared.map((entry) => entry.result),
  };
  // Refuse existing destination and writes to source paths. Plan is the final
  // completion marker. On error, remove only files made by this invocation.
  mkdirSync(output);
  const created = [];
  let done = false;
  try {
    for (const [name, bytes] of [
      ...prepared.map((entry) => [entry.result.index.name, entry.bytes]),
      ["publication-plan.json", encode(plan)],
    ]) {
      const file = path.join(output, name);
      const fd = openSync(file, "wx");
      created.push(file);
      try {
        writeFileSync(fd, bytes);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    }
    done = true;
    return plan;
  } finally {
    if (!done) {
      for (const file of created) unlinkSync(file);
      rmdirSync(output);
    }
  }
}

function parseArgs(args) {
  const allowed = [
    "root",
    "basis",
    "game-index",
    "game-index-sha256",
    "game-tag",
    "production-index",
    "production-index-sha256",
    "production-tag",
    "out",
  ];
  const opts = Object.create(null);
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i].slice(2);
    const value = args[i + 1];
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
  for (const name of allowed.filter((n) => n !== "root"))
    if (!opts[name]) fail("required_argument:--" + name);
  return opts;
}
export async function main(args) {
  const opts = parseArgs(args);
  if (
    !basisRef.test(opts.basis) ||
    !fullSha.test(opts["game-index-sha256"]) ||
    !fullSha.test(opts["production-index-sha256"]) ||
    !isAssetPublicationTag(opts["game-tag"], "game") ||
    !isAssetPublicationTag(opts["production-tag"], "production")
  )
    fail("basis_hash_or_tag");
  const root = path.resolve(
    opts.root ?? path.resolve(import.meta.dirname, ".."),
  );
  const { collectCardAssetBindings } =
    await import("./lib/card-asset-bindings.mjs");
  const { collectProductionBindings } =
    await import("./lib/card-production-bindings.mjs");
  // For first publication require the actual local product bytes and the
  // original production provenance (including crops) to be checked as well.
  const game = await collectCardAssetBindings({
    root,
    verifyFiles: true,
    requireComplete: true,
  });
  const production = await collectProductionBindings({
    root,
    verifyFiles: true,
    requireComplete: true,
  });
  if (game.issues.length || production.issues.length)
    fail("inventory_incomplete");
  const plan = prepareCardAssetPublication({
    root,
    basis: opts.basis,
    out: opts.out,
    game: {
      indexFile: opts["game-index"],
      indexSha: opts["game-index-sha256"],
      releaseTag: opts["game-tag"],
      current: game.bindings,
    },
    production: {
      indexFile: opts["production-index"],
      indexSha: opts["production-index-sha256"],
      releaseTag: opts["production-tag"],
      current: production.bindings,
    },
  });
  console.log(JSON.stringify(plan));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
