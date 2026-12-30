import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import os from "node:os";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  packageCardAssets,
  bindingsSchema,
  resolvePackageIndex,
  verifyPackageIndex,
} from "./package-card-assets.mjs";
import { writeCardAssetWorkspaceConfig } from "./lib/card-asset-workspace.mjs";
import { productionBindingsSchema } from "./lib/card-production-bindings.mjs";
import { browserDisplayAssetsSource } from "./lib/browser-display-assets.mjs";
import {
  resolveSelection,
  syncCardAssets,
  verifyCardAssets,
} from "./sync-card-assets.mjs";
import { validateAssetImage } from "./lib/card-asset-image-validation.mjs";
const sharp = createRequire(
  new URL("../packages/card-images/package.json", import.meta.url),
)("sharp");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const basis = "a".repeat(40);
const rootDir = path.resolve(import.meta.dirname, "..");
const clone = (o) => JSON.parse(JSON.stringify(o));
const put = (file, b) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, b);
};
const json = (file, o) => put(file, JSON.stringify(o, null, 2) + "\n");
async function image(color, format = "png", width = 24, height = 18) {
  return sharp({ create: { width, height, channels: 3, background: color } })
    [format]()
    .toBuffer();
}
function fixture(t) {
  const temp = mkdtempSync(path.join(os.tmpdir(), "netgrid-asset-sync-test-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = path.join(temp, "root"),
    packages = path.join(temp, "packages");
  mkdirSync(root);
  return {
    temp,
    root,
    packages,
    store: path.join(temp, "store"),
    target: path.join(temp, "consumer"),
    pack: (kind, tag, bindings, previous, limit = 4000) =>
      packageCardAssets({
        root,
        basis,
        tag: "draft-" + tag,
        out: packages,
        previous,
        limit,
        kind,
        inventory: {
          schemaVersion:
            kind === "game" ? bindingsSchema : productionBindingsSchema,
          bindings,
          issues: [],
        },
        readAsset: (r, b) => readFileSync(path.join(r, b.sourcePath)),
      }),
    choose: (result, kind, current = result.index.bindings) =>
      resolveSelection({
        indexFile: result.indexFile,
        indexSha: sha(readFileSync(result.indexFile)),
        basis,
        kind,
        current,
      }),
  };
}
function game(f, id, name, language, bytes, family = "synthetic") {
  const hash = sha(bytes),
    logicalPath =
      "generated-" +
      family +
      "/" +
      name +
      "-" +
      language +
      "-" +
      hash.slice(0, 16) +
      ".webp";
  const sourcePath = "data/local-assets/card-images/" + logicalPath;
  put(path.join(f.root, sourcePath), bytes);
  return {
    catalogCardId: id,
    printingId: name,
    language,
    family,
    sourcePath,
    logicalPath,
    byteSize: bytes.length,
    sha256: hash,
  };
}
async function gameBindings(f, family = "synthetic") {
  const red = await image("red", "webp", 756, 1056),
    blue = await image("blue", "webp", 756, 1056);
  return ["de", "en", "fr"].map((lang, i) =>
    game(f, 1, "alpha", lang, i ? blue : red, family),
  );
}
function art(f, name, file, bytes, dimensions = { width: 24, height: 18 }) {
  const sourcePath = "data/card-assets/runner-programs/art/" + file + ".png";
  put(path.join(f.root, sourcePath), bytes);
  return {
    printingId: name,
    role: "art",
    sourcePath,
    logicalPath: sourcePath,
    format: "png",
    byteSize: bytes.length,
    sha256: sha(bytes),
    ...dimensions,
    provenance: {
      kind: "native",
      manifest: "data/card-assets/runner-programs/art/manifest.json",
    },
  };
}
async function productionBindings(f) {
  const a = await image("red"),
    b = await image("blue"),
    c = await image("pink");
  const shared = art(f, "alpha", "shared", a);
  const p = [
    shared,
    { ...shared, printingId: "beta" },
    art(f, "gamma", "separate", b),
    art(f, "delta", "third", c),
  ];
  // Genuine original WebP provenance input and its actual cropped PNG.
  const owner = "maintenance_window_mw-c69",
    source = await image("green", "webp", 756, 1056),
    crop = { left: 0, top: 0, width: 24, height: 18 };
  const sourcePath =
    "data/local-assets/card-images/generated-maintenance-window/" +
    owner +
    "-en-" +
    sha(source).slice(0, 16) +
    ".webp";
  const cropPath =
    "data/card-assets/french-card-shells/maintenance-window/art/" +
    owner +
    ".png";
  const cropBytes = await sharp(source).extract(crop).png().toBuffer();
  put(path.join(f.root, sourcePath), source);
  put(path.join(f.root, cropPath), cropBytes);
  p.push(
    {
      printingId: owner,
      role: "art",
      sourcePath: cropPath,
      logicalPath: cropPath,
      format: "png",
      byteSize: cropBytes.length,
      sha256: sha(cropBytes),
      width: crop.width,
      height: crop.height,
      provenance: {
        kind: "crop",
        manifest:
          "docs/ui-designsets/french-card-shells/maintenance-window/crop-provenance.json",
        crop,
        source: sourcePath,
        sourceSHA256: sha(source),
      },
    },
    {
      printingId: owner,
      role: "crop-source",
      sourcePath,
      logicalPath: sourcePath,
      format: "webp",
      byteSize: source.length,
      sha256: sha(source),
      width: 756,
      height: 1056,
      provenance: {
        kind: "crop-source",
        manifest:
          "docs/ui-designsets/french-card-shells/maintenance-window/crop-provenance.json",
        crop,
        art: cropPath,
        artSHA256: sha(cropBytes),
      },
    },
  );
  return p;
}
async function assertFiles(result, bindings, source) {
  for (const b of bindings)
    assert.deepEqual(
      readFileSync(path.join(result.consumer, b.logicalPath)),
      readFileSync(path.join(source, b.sourcePath)),
    );
}
function meas(r) {
  return {
    names: r.archiveReads.map((a) => a.name),
    count: r.archiveReads.length,
    bytes: r.archiveBytes,
  };
}
function mutateIndex(f, result, modifier, kind, current) {
  const index = clone(result.index);
  modifier(index);
  const location = path.join(
    f.temp,
    "bad-index",
    index.releaseTag + ".index.json",
  );
  json(location, index);
  return () =>
    resolveSelection({
      indexFile: location,
      indexSha: sha(readFileSync(location)),
      basis,
      kind,
      current,
    });
}

test("5a: production separate deterministic basis/delta, original bytes, repeated motif, crop, same path replacement, multiple ZIP parts, foreign rejection", async (t) => {
  const f = fixture(t),
    bindings = await productionBindings(f);
  const a = await f.pack("production", "p1", bindings, undefined, 2600);
  assert.equal(a.index.bindings.length, 6);
  assert.equal(Object.keys(a.index.sources).length, 5);
  assert.ok(a.newArchives.length >= 2);
  assert.equal(
    a.index.schemaVersion,
    "netgrid-card-production-package-index-v1",
  );
  assert.ok(
    Object.values(a.index.sources).every((s) => s.entry.endsWith(".asset")),
  );
  const copy = await packageCardAssets({
    root: f.root,
    basis,
    tag: "draft-p1",
    out: path.join(f.temp, "copy"),
    limit: 2600,
    kind: "production",
    inventory: {
      schemaVersion: productionBindingsSchema,
      bindings: [...bindings].reverse(),
      issues: [],
    },
    readAsset: (r, b) => readFileSync(path.join(r, b.sourcePath)),
  });
  assert.deepEqual(readFileSync(a.indexFile), readFileSync(copy.indexFile));
  for (const ar of a.index.archives)
    assert.deepEqual(
      readFileSync(path.join(f.packages, ar.name)),
      readFileSync(path.join(f.temp, "copy", ar.name)),
    );
  const stable = await f.pack("production", "p2", bindings, a.indexFile, 2600);
  assert.equal(stable.newArchives.length, 0);
  const replaced = art(f, "gamma", "separate", await image("purple")),
    next = bindings.map((b) => (b.printingId === "gamma" ? replaced : b));
  const delta = await f.pack("production", "p3", next, stable.indexFile, 2600);
  assert.equal(delta.newContentHashes.length, 1);
  assert.equal(delta.newArchives.length, 1);
  verifyPackageIndex(a.index, f.packages);
  verifyPackageIndex(delta.index, f.packages);
  const gameRows = await gameBindings(f),
    gameBasis = await f.pack("game", "g1", gameRows);
  assert.ok(
    gameBasis.index.bindings.every(
      (b) => b.sourcePath.endsWith(".webp") && !b.sourcePath.includes("/art/"),
    ),
  );
  assert.ok(
    Object.values(gameBasis.index.sources).every((s) =>
      s.entry.endsWith(".webp"),
    ),
  );
  await assert.rejects(
    f.pack("game", "wrong-kind", gameRows, a.indexFile),
    /previous_package_kind/,
  );
  const foreign = {
    ...bindings[0],
    sourcePath: "data/private-imports/secret.png",
    logicalPath: "data/private-imports/secret.png",
  };
  await assert.rejects(
    f.pack("production", "foreign", [foreign, ...bindings.slice(1)]),
    /FOREIGN_SOURCE/,
  );
  const wrongHash = { ...bindings[0], sha256: "f".repeat(64) };
  await assert.rejects(
    f.pack("production", "wrong-hash", [wrongHash, ...bindings.slice(2)]),
    /source_digest/,
  );
  assert.throws(
    () =>
      resolvePackageIndex({
        ...a.index,
        schemaVersion: gameBasis.index.schemaVersion,
      }),
    /fields:binding/,
  );
  console.log(
    "production-package-metrics",
    JSON.stringify({
      basis: a.newArchives.map((x) => [x.name, x.byteSize]),
      stable: stable.newArchiveBytes,
      delta: delta.newArchiveBytes,
      bindings: 6,
      hashes: 5,
    }),
  );
});

test("game store checks every batch and rejects damaged hits before publication", async (t) => {
  const f = fixture(t);
  const rows = [];
  for (const color of ["red", "green", "blue", "white", "yellow", "black"]) {
    const bytes = await image(color, "webp", 756, 1056);
    const id = rows.length + 1;
    for (const language of ["de", "en", "fr"])
      rows.push(game(f, id, color, language, bytes));
  }
  const pack = await f.pack("game", "batches", rows);
  const selection = f.choose(pack, "game");
  assert.equal(selection.hashes.size, 6);
  const cold = await syncCardAssets({ ...f, selection });
  await assertFiles(cold, rows, f.root);
  const target = path.join(f.temp, "warm");
  const warm = await syncCardAssets({ ...f, selection, target });
  assert.deepEqual(warm.archiveReads, []);
  await assertFiles(warm, rows, f.root);
  const hashes = [...selection.hashes.keys()];
  const last = path.join(f.store, "sha256", hashes.at(-1));
  const content = readFileSync(last);
  content[content.length - 1] ^= 1;
  writeFileSync(last, content);
  const damaged = path.join(f.temp, "damaged");
  await assert.rejects(
    syncCardAssets({ ...f, selection, target: damaged }),
    /content_digest/,
  );
  assert.deepEqual(readdirSync(path.join(damaged, "game")), []);
});

test("5b: both kinds cold, partial and warm select exact current bytes, no older index or archive access on full store", async (t) => {
  const f = fixture(t),
    rowsByKind = {
      game: await gameBindings(f),
      production: await productionBindings(f),
    };
  for (const kind of ["game", "production"]) {
    const rows = rowsByKind[kind],
      a = await f.pack(kind, kind + "-v1", rows, undefined, 2600);
    const stable = await f.pack(kind, kind + "-v2", rows, a.indexFile, 2600);
    const selection = f.choose(stable, kind);
    const cold = path.join(f.temp, kind + "-cold"),
      partial = path.join(f.temp, kind + "-partial");
    // Omit predecessor index: only currently requested sources matter.
    renameSync(a.indexFile, a.indexFile + ".unused");
    const r = await syncCardAssets({
      ...f,
      store: cold,
      target: f.target,
      selection,
    });
    await assertFiles(r, rows, f.root);
    assert.equal(r.archiveReads.length, a.newArchives.length);
    assert.equal(r.archiveBytes, a.newArchiveBytes);
    const first = a.index.archives[0],
      needed = first.containedHashes.filter((h) => selection.hashes.has(h));
    mkdirSync(path.join(partial, "sha256"), { recursive: true });
    for (const h of needed)
      put(
        path.join(partial, "sha256", h),
        readFileSync(path.join(cold, "sha256", h)),
      );
    const part = await syncCardAssets({
      ...f,
      store: partial,
      target: path.join(f.temp, kind + "-target-partial"),
      selection,
    });
    await assertFiles(part, rows, f.root);
    assert.equal(part.archiveReads.length, r.archiveReads.length - 1);
    assert.equal(part.archiveBytes, r.archiveBytes - first.byteSize);
    const warm = await syncCardAssets({
      ...f,
      store: cold,
      target: path.join(f.temp, kind + "-target-warm"),
      packages: path.join(f.temp, "unreachable"),
      selection,
    });
    assert.equal(warm.archiveReads.length, 0);
    assert.equal(warm.archiveBytes, 0);
    await assertFiles(warm, rows, f.root);
    const offline = await verifyCardAssets({
      ...f,
      store: cold,
      target: f.target,
      selection,
    });
    assert.deepEqual(offline.errors, []);
    assert.equal(offline.archiveBytes, 0);
    console.log(
      "sync-" + kind,
      JSON.stringify({ cold: meas(r), partial: meas(part), warm: meas(warm) }),
    );
  }
});

test("5b: missing part, corrupted archive same size, invalid index list/size/path, symlink and stale checkout files fail closed", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f),
    a = await f.pack("game", "bad", rows, undefined, 2600),
    sel = f.choose(a, "game");
  const first = a.index.archives[0],
    arch = path.join(f.packages, first.name),
    bytes = readFileSync(arch);
  renameSync(arch, arch + ".missing");
  await assert.rejects(syncCardAssets({ ...f, selection: sel }), /ENOENT/);
  // Sources are still present in the checkout; cannot mask missing package.
  assert.ok(rows.every((b) => existsSync(path.join(f.root, b.sourcePath))));
  assert.ok(!existsSync(path.join(f.target, "game", sel.indexSha)));
  renameSync(arch + ".missing", arch);
  const damaged = Buffer.from(bytes);
  damaged[115] ^= 128;
  writeFileSync(arch, damaged);
  await assert.rejects(
    syncCardAssets({ ...f, selection: sel }),
    /card_asset_archive|entry_digest/,
  );
  assert.ok(
    first.containedHashes.every(
      (h) => !existsSync(path.join(f.store, "sha256", h)),
    ),
  );
  writeFileSync(arch, bytes);
  for (const [mutator, expected] of [
    [(i) => (i.archives[0].name = "../escape.zip"), /archive_metadata/],
    [(i) => (i.archives[0].byteSize = 2 ** 31), /archive_metadata/],
    [
      (i) =>
        i.archives[0].containedHashes.push(i.archives[0].containedHashes[0]),
      /archive_metadata/,
    ],
    [(i) => (i.sources[Object.keys(i.sources)[0]].entry = "bad"), /source_map/],
    [
      (i) => (i.bindings[0].sha256 = "0".repeat(64)),
      /generated_binding_path|missing_archive_content/,
    ],
  ])
    assert.throws(mutateIndex(f, a, mutator, "game", rows), expected);
  assert.throws(() => f.choose(a, "production"), /index_kind_basis_or_name/);
  if (process.platform === "win32") {
    const link = path.join(f.temp, "redirected-packages");
    symlinkSync(f.packages, link, "junction");
    await assert.rejects(
      syncCardAssets({ ...f, packages: link, selection: sel }),
      /directory_redirect/,
    );
  } else {
    renameSync(arch, arch + ".link-source");
    symlinkSync(arch + ".link-source", arch);
    await assert.rejects(
      syncCardAssets({ ...f, selection: sel }),
      /file_redirect/,
    );
    rmSync(arch);
    renameSync(arch + ".link-source", arch);
  }
  await syncCardAssets({ ...f, selection: sel });
  const h = Object.keys(a.index.sources)[0],
    file = path.join(f.store, "sha256", h);
  const bad = readFileSync(file);
  bad[30] ^= 1;
  writeFileSync(file, bad);
  const verification = await verifyCardAssets({ ...f, selection: sel });
  assert.equal(verification.errors.length, 1);
  assert.match(verification.errors[0].reason, /content_digest/);
  await assert.rejects(
    syncCardAssets({ ...f, selection: sel }),
    /content_digest/,
  );
});

test("5b: an altered consumer cannot change the store or another selection and is never silently repaired", async (t) => {
  const f = fixture(t);
  const rows = await gameBindings(f);
  const pack = await f.pack("game", "consumer-copy", rows);
  const selection = f.choose(pack, "game");
  const first = await syncCardAssets({ ...f, selection });
  const clean = {
    ...f,
    selection,
    target: path.join(f.temp, "other-consumer"),
    packages: path.join(f.temp, "unavailable"),
  };
  const b = rows[0];
  const file = path.join(first.consumer, b.logicalPath);
  const original = readFileSync(file);
  const tampered = Buffer.from(original);
  tampered[tampered.length - 1] ^= 1;
  writeFileSync(file, tampered);
  assert.deepEqual(
    readFileSync(path.join(f.store, "sha256", b.sha256)),
    original,
  );
  const check = await verifyCardAssets({ ...f, selection });
  assert.equal(check.errors.length, 1);
  assert.equal(check.errors[0].binding, b.logicalPath);
  assert.match(check.errors[0].reason, /content_digest/);
  await assert.rejects(
    syncCardAssets({ ...f, selection }),
    /consumer_verification.*content_digest/,
  );
  assert.deepEqual(readFileSync(file), tampered);
  const other = await syncCardAssets(clean);
  assert.equal(other.archiveBytes, 0);
  assert.deepEqual(
    readFileSync(path.join(other.consumer, b.logicalPath)),
    original,
  );
  assert.deepEqual((await verifyCardAssets(clean)).errors, []);
});

test("5b: reject invalid PNG/WebP and wrong expected dimensions even with matching digest", async (t) => {
  const f = fixture(t);
  const corrupt = Buffer.from(await image("red"));
  corrupt.fill(0, 33, corrupt.length - 10);
  const b = art(f, "alpha", "broken", corrupt);
  await assert.rejects(f.pack("production", "badpng", [b]), /image_decode/);
  const tooSmall = await image("red", "webp", 24, 18);
  const rows = ["de", "en", "fr"].map((l) => game(f, 1, "alpha", l, tooSmall));
  const pkg = await f.pack("game", "wrong-dimensions", rows),
    sel = f.choose(pkg, "game");
  await assert.rejects(
    syncCardAssets({ ...f, selection: sel }),
    /format_or_dimensions/,
  );
  const brokenWebp = Buffer.from(await image("blue", "webp", 756, 1056));
  brokenWebp.fill(0, 20);
  const webps = ["de", "en", "fr"].map((l) =>
    game(f, 1, "alpha", l, brokenWebp),
  );
  const corruptPkg = await f.pack("game", "badwebp", webps),
    corruptSel = f.choose(corruptPkg, "game");
  await assert.rejects(
    syncCardAssets({ ...f, selection: corruptSel }),
    /image_decode/,
  );
  assert.deepEqual(readdirSync(path.join(f.store, "sha256")), []);
});

// Actual separate Node processes with their own package index and target directory.
function launch(f, result, kind, target) {
  const options = {
    root: f.root,
    store: f.store,
    target,
    packages: f.packages,
  };
  const selection = {
    indexFile: result.indexFile,
    indexSha: sha(readFileSync(result.indexFile)),
    basis,
    kind,
    current: result.index.bindings,
  };
  const fixtureFile = path.join(f.temp, "child-" + randomUUID() + ".json");
  json(fixtureFile, { options, selection });
  const source =
    'import {readFileSync} from "node:fs"; import {resolveSelection,syncCardAssets} from ' +
    JSON.stringify(
      pathToUrl(path.join(rootDir, "scripts/sync-card-assets.mjs")),
    ) +
    "; const {options,selection}=JSON.parse(readFileSync(process.argv[1])); await syncCardAssets({...options,selection:resolveSelection(selection)});";
  const p = spawn(
    process.execPath,
    ["--input-type=module", "-e", source, fixtureFile],
    { cwd: rootDir, stdio: ["ignore", "pipe", "pipe"] },
  );
  let error = "";
  p.stderr.on("data", (b) => (error += b));
  const completion = new Promise((resolve) =>
    p.on("exit", (code, signal) => resolve({ code, signal, error })),
  );
  return { p, completion };
}
function pathToUrl(file) {
  return pathToFileURL(file).href;
}
function waitFor(check, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeout;
    const timer = setInterval(() => {
      try {
        if (check()) {
          clearInterval(timer);
          resolve();
        } else if (Date.now() > deadline) {
          clearInterval(timer);
          reject(Error("condition timeout"));
        }
      } catch (e) {
        clearInterval(timer);
        reject(e);
      }
    }, 2);
  });
}

test("5c: concurrent processes same and different contents, two versions same logical card, immutable consumers and interruption/retry", async (t) => {
  const f = fixture(t),
    first = await productionBindings(f),
    a = await f.pack("production", "parallel-a", first, undefined, 2600);
  const replacement = art(f, "gamma", "separate", await image("purple")),
    next = first.map((b) => (b.printingId === "gamma" ? replacement : b));
  const b = await f.pack("production", "parallel-b", next, a.indexFile, 2600);
  const target1 = f.target,
    target2 = path.join(f.temp, "another-consumer"),
    target3 = path.join(f.temp, "third-consumer");
  const children = [
    launch(f, a, "production", target1),
    launch(f, a, "production", target1),
    launch(f, b, "production", target2),
  ];
  const outcomes = await Promise.all(children.map((x) => x.completion));
  for (const r of outcomes) assert.equal(r.code, 0, r.error);
  const sa = f.choose(a, "production"),
    sb = f.choose(b, "production");
  const va = await verifyCardAssets({ ...f, target: target1, selection: sa }),
    vb = await verifyCardAssets({ ...f, target: target2, selection: sb });
  assert.deepEqual(va.errors, []);
  assert.deepEqual(vb.errors, []);
  assert.notDeepEqual(
    readFileSync(path.join(va.consumer, replacement.logicalPath)),
    readFileSync(path.join(vb.consumer, replacement.logicalPath)),
  );
  // Force a longer snapshot materialization with many tiny, shared-content
  // bindings, stop during the real temporary selection directory, and retry.
  const pixels = await image("gold");
  const many = Array.from({ length: 350 }, (_, i) =>
    art(f, "a" + i, "long-" + i, pixels),
  );
  const c = await f.pack("production", "interrupt", many, undefined, 2600),
    sc = f.choose(c, "production");
  const proc = launch(f, c, "production", target3);
  try {
    await waitFor(() => {
      const d = path.join(target3, "production");
      return (
        existsSync(d) && readdirSync(d).some((n) => n.startsWith(".selection-"))
      );
    });
    proc.p.kill("SIGKILL");
    const killed = await proc.completion;
    if (process.platform === "win32")
      assert.ok(killed.signal || killed.code !== 0);
    else assert.equal(killed.signal, "SIGKILL");
  } finally {
    if (proc.p.exitCode === null && proc.p.signalCode === null)
      proc.p.kill("SIGKILL");
  }
  assert.ok(!existsSync(path.join(target3, "production", sc.indexSha)));
  assert.deepEqual(
    (await verifyCardAssets({ ...f, target: target1, selection: sa })).errors,
    [],
  );
  const retry = await syncCardAssets({ ...f, target: target3, selection: sc });
  assert.equal(retry.archiveBytes, 0);
  assert.equal(retry.bindings, 350);
  assert.deepEqual(
    (await verifyCardAssets({ ...f, target: target3, selection: sc })).errors,
    [],
  );
});

test("CLI uses actual current game manifests and offline verify; no production files required", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f, "runner-programs");
  const faces = Object.fromEntries(
    rows.map((b) => [
      b.language,
      { file: b.logicalPath, sha256: b.sha256, byteSize: b.byteSize },
    ]),
  );
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-runner-programs",
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        sourceSetId: "classic",
        title: { de: "Alpha", en: "Alpha", fr: "Alfa" },
        ...faces,
      },
    ],
  };
  const config = {
    families: [
      {
        id: "runner-programs",
        exportName: "runnerProgramCardImageData",
        schemaVersion: family.schemaVersion,
        cardCount: 1,
        languages: ["de", "en", "fr"],
      },
    ],
    systemIdentities: [],
  };
  const localized = { cards: [] };
  json(path.join(f.root, "package.json"), { type: "module" });
  json(path.join(f.root, "scripts/card-image-manifests.json"), config);
  json(
    path.join(f.root, "data/card-assets/runner-programs/cards.images.json"),
    family,
  );
  json(
    path.join(f.root, "data/card-assets/localized/de/cards.de.json"),
    localized,
  );
  json(path.join(f.root, "scripts/release-product-boundary.json"), {
    classifications: [
      {
        id: "product_optional",
        paths: [
          "data/card-assets/runner-programs/cards.images.json",
          ...rows.map((b) => b.sourcePath),
        ],
      },
    ],
  });
  put(
    path.join(f.root, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: family.assetDirectory, data: family },
      ],
      systemIdentities: [],
    }),
  );
  put(
    path.join(f.root, "packages/catalog/src/index.ts"),
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"alpha",setId:"classic",type:"program"}});\n',
  );
  const a = await f.pack("game", "cli-sync", rows);
  const common = [
    "--kind",
    "game",
    "--root",
    f.root,
    "--basis",
    basis,
    "--index",
    a.indexFile,
    "--index-sha256",
    sha(readFileSync(a.indexFile)),
    "--store",
    f.store,
    "--target",
    f.target,
  ];
  const run = (mode, extra = []) => {
    const command = process.env.npm_execpath
      ? [process.env.npm_execpath, "assets:" + mode]
      : [path.join(rootDir, "scripts/sync-card-assets.mjs"), mode];
    return JSON.parse(
      execFileSync(process.execPath, [...command, ...common, ...extra], {
        cwd: rootDir,
        encoding: "utf8",
      })
        .trim()
        .split("\n")
        .at(-1),
    );
  };
  // No source files needed once packaged; only authoritative text files.
  for (const b of rows) rmSync(path.join(f.root, b.sourcePath));
  const sync = run("sync", ["--packages", f.packages]);
  assert.equal(sync.bindings, 3);
  assert.ok(sync.archiveBytes > 0);
  const again = run("sync", [
    "--packages",
    path.join(f.temp, "does-not-exist"),
  ]);
  assert.equal(again.archiveBytes, 0);
  const verified = run("verify");
  assert.deepEqual(verified.errors, []);

  // Add real production metadata only after the standalone game CLI has
  // completed. Both CLI entry points independently collect source authority.
  writeCardAssetWorkspaceConfig({ root: f.root, mode: "git", profile: "full" });
  const motive = art(f, "alpha", "shared", await image("gold"));
  family.cards[0].artwork = { file: "art/shared.png", sha256: motive.sha256 };
  json(
    path.join(f.root, "data/card-assets/runner-programs/cards.images.json"),
    family,
  );
  json(
    path.join(f.root, "data/card-assets/runner-programs/art/manifest.json"),
    {
      assets: [
        {
          cardId: 1,
          printingId: "alpha",
          sourceSetId: "classic",
          file: "shared.png",
          sha256: motive.sha256,
          width: motive.width,
          height: motive.height,
        },
      ],
    },
  );
  json(
    path.join(
      f.root,
      "docs/ui-designsets/french-card-shells/classic/manifest.json",
    ),
    {
      schemaVersion: "french-titleless-card-shells-v1",
      locale: "fr",
      setId: "classic",
      publishedFrenchPrintingsPreserved: [],
      cards: [
        {
          cardDefinitionId: 1,
          printingId: "alpha",
          art: motive.sourcePath,
          artSHA256: motive.sha256,
        },
      ],
    },
  );
  // Browser projection excludes production metadata. Regenerate through
  // existing projector, as would the normal activation.
  put(
    path.join(f.root, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: family.assetDirectory, data: family },
      ],
      systemIdentities: [],
    }),
  );
  const packCommand = process.env.npm_execpath
    ? [process.env.npm_execpath, "assets:package"]
    : [path.join(rootDir, "scripts/package-card-assets.mjs")];
  const packed = JSON.parse(
    execFileSync(
      process.execPath,
      [
        ...packCommand,
        "--kind",
        "production",
        "--root",
        f.root,
        "--basis",
        basis,
        "--tag",
        "draft-cli-production",
        "--out",
        f.packages,
      ],
      { cwd: rootDir, encoding: "utf8" },
    )
      .trim()
      .split("\n")
      .at(-1),
  );
  assert.equal(packed.bindings, 1);
  const productionIndex = packed.indexFile;
  const productionCommon = [
    "--kind",
    "production",
    "--root",
    f.root,
    "--basis",
    basis,
    "--index",
    productionIndex,
    "--index-sha256",
    sha(readFileSync(productionIndex)),
    "--store",
    f.store,
    "--target",
    f.target,
  ];
  rmSync(path.join(f.root, motive.sourcePath));
  const runProduction = (mode, extra = []) => {
    const command = process.env.npm_execpath
      ? [process.env.npm_execpath, "assets:" + mode]
      : [path.join(rootDir, "scripts/sync-card-assets.mjs"), mode];
    return JSON.parse(
      execFileSync(
        process.execPath,
        [...command, ...productionCommon, ...extra],
        { cwd: rootDir, encoding: "utf8" },
      )
        .trim()
        .split("\n")
        .at(-1),
    );
  };
  const ps = runProduction("sync", ["--packages", f.packages]);
  assert.equal(ps.bindings, 1);
  assert.ok(ps.archiveBytes > 0);
  assert.equal(
    runProduction("sync", ["--packages", path.join(f.temp, "unavailable")])
      .archiveBytes,
    0,
  );
  assert.deepEqual(runProduction("verify").errors, []);
});

test("5b: current delta ignores obsolete-only ZIP and offline verify does not initialize missing store or target", async (t) => {
  const f = fixture(t),
    first = await gameBindings(f);
  const a = await f.pack("game", "obsolete-base", first, undefined, 2600);
  const replaced = game(
    f,
    1,
    "alpha",
    "de",
    await image("purple", "webp", 756, 1056),
  );
  const next = first.map((b) => (b.language === "de" ? replaced : b));
  const b = await f.pack("game", "obsolete-delta", next, a.indexFile, 2600);
  const current = f.choose(b, "game", next);
  const obsolete = a.index.archives.find((ar) =>
    ar.containedHashes.every((h) => !current.hashes.has(h)),
  );
  assert.ok(obsolete);
  rmSync(path.join(f.packages, obsolete.name));
  rmSync(a.indexFile);
  const before = await verifyCardAssets({ ...f, selection: current });
  assert.ok(before.errors.some((e) => /ENOENT/.test(e.reason)));
  assert.ok(!existsSync(f.store));
  assert.ok(!existsSync(f.target));
  const selected = await syncCardAssets({ ...f, selection: current });
  assert.equal(selected.archiveReads.length, 2);
  assert.ok(!selected.archiveReads.some((r) => r.name === obsolete.name));
  await assertFiles(selected, next, f.root);
  const consumer = path.join(selected.consumer, replaced.logicalPath),
    store = path.join(f.store, "sha256", next[1].sha256);
  const c = readFileSync(consumer),
    v = readFileSync(store);
  c[30] ^= 1;
  v[30] ^= 1;
  writeFileSync(consumer, c);
  writeFileSync(store, v);
  const bad = await verifyCardAssets({ ...f, selection: current });
  assert.equal(
    bad.errors.filter((e) => /content_digest/.test(e.reason)).length,
    2,
  );
});

test("5c: interrupted archive intake cannot publish unverified bytes; retry obtains only absent hashes", async (t) => {
  const f = fixture(t);
  const rows = [];
  for (let i = 0; i < 32; i++)
    rows.push(
      art(
        f,
        "unique" + i,
        "incoming-" + i,
        await image({ r: i * 7, g: 50, b: 200 }, "png", 512, 512),
        { width: 512, height: 512 },
      ),
    );
  const pkg = await f.pack(
    "production",
    "interrupted-source",
    rows,
    undefined,
    500000,
  );
  assert.equal(pkg.newArchives.length, 1);
  const sel = f.choose(pkg, "production"),
    proc = launch(f, pkg, "production", f.target);
  try {
    await waitFor(
      () =>
        existsSync(f.store) &&
        readdirSync(f.store).some((n) => n.startsWith(".asset-incoming-")),
    );
    proc.p.kill("SIGKILL");
    const killed = await proc.completion;
    if (process.platform === "win32")
      assert.ok(killed.signal || killed.code !== 0);
    else assert.equal(killed.signal, "SIGKILL");
  } finally {
    if (proc.p.exitCode === null && proc.p.signalCode === null)
      proc.p.kill("SIGKILL");
  }
  assert.ok(!existsSync(path.join(f.target, "production", sel.indexSha)));
  // A killed process may leave private staging; only complete, verified
  // content may be visible in the SHA-addressed store.
  for (const name of readdirSync(path.join(f.store, "sha256"))) {
    assert.ok(sel.hashes.has(name));
    assert.equal(sha(readFileSync(path.join(f.store, "sha256", name))), name);
  }
  const r = await syncCardAssets({ ...f, selection: sel });
  assert.equal(r.archiveReads.length, 1);
  await assertFiles(r, rows, f.root);
  assert.deepEqual(
    (await verifyCardAssets({ ...f, selection: sel })).errors,
    [],
  );
});
