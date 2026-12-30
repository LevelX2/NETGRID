import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { backupPublication } from "./lib/card-asset-backup.mjs";
import { prepareCardAssetPublication } from "./prepare-card-asset-publication.mjs";
import {
  bindingsSchema,
  packageCardAssets,
  resolvePackageIndex,
  verifyPackageIndex,
} from "./package-card-assets.mjs";
import { productionBindingsSchema } from "./lib/card-production-bindings.mjs";
import {
  resolveSelection,
  syncCardAssets,
  verifyCardAssets,
} from "./sync-card-assets.mjs";
import {
  writeCardAssetWorkspaceConfig,
  readCardAssetWorkspace,
} from "./lib/card-asset-workspace.mjs";

const sharp = createRequire(
  new URL("../packages/card-images/package.json", import.meta.url),
)("sharp");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const basis = "a".repeat(40);
const clone = (x) => JSON.parse(JSON.stringify(x));
const put = (root, relative, bytes) => {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
};
const read = (root, row) => readFileSync(path.join(root, row.sourcePath));
const webp = (color, lossless = true) =>
  sharp({
    create: { width: 756, height: 1056, channels: 3, background: color },
  })
    .webp({ lossless })
    .toBuffer();
const png = (color) =>
  sharp({ create: { width: 4, height: 3, channels: 3, background: color } })
    .png()
    .toBuffer();
const colors = await Promise.all(
  ["#112233", "#224455", "#336677", "#448899", "#55aabb", "#66ccdd"].map((c) =>
    webp(c),
  ),
);
const nativeArt = await png("#00aaff");
const nativeArt2 = await png("#ffcc44");
const cropRect = { left: 4, top: 5, width: 3, height: 2 };
const cut = await sharp(colors[0]).extract(cropRect).png().toBuffer();
const reserve = "maintenance_window_mw-c69";
const cropManifest =
  "docs/ui-designsets/french-card-shells/maintenance-window/crop-provenance.json";
function gameRow(root, id, printingId, language, bytes) {
  const sha256 = hash(bytes);
  const family = language === "identity" ? "system" : "synthetic";
  const logicalPath =
    language === "identity"
      ? "generated-identities/" + printingId + ".webp"
      : language === "de"
        ? "de/rendered/full/" + printingId + ".webp"
        : "generated-synthetic/" +
          printingId +
          "-" +
          language +
          "-" +
          sha256.slice(0, 16) +
          ".webp";
  const sourcePath = logicalPath.startsWith("de/")
    ? "data/card-assets/localized/" + logicalPath
    : "data/local-assets/card-images/" + logicalPath;
  put(root, sourcePath, bytes);
  return {
    catalogCardId: id,
    printingId,
    language,
    family,
    sourcePath,
    logicalPath,
    byteSize: bytes.length,
    sha256,
  };
}
function gameCard(root, name, bytes) {
  return ["de", "en", "fr"].map((lang, i) =>
    gameRow(root, 1, name, lang, bytes[i]),
  );
}
function productionRow(
  root,
  printingId,
  role,
  sourcePath,
  bytes,
  width,
  height,
  provenance,
) {
  put(root, sourcePath, bytes);
  return {
    printingId,
    role,
    sourcePath,
    logicalPath: sourcePath,
    format: sourcePath.endsWith(".png") ? "png" : "webp",
    byteSize: bytes.length,
    sha256: hash(bytes),
    width,
    height,
    provenance,
  };
}
function art(root, bytes, name = "alpha") {
  return productionRow(
    root,
    name,
    "art",
    "data/card-assets/runner-programs/art/" + name + ".png",
    bytes,
    4,
    3,
    {
      kind: "native",
      manifest: "data/card-assets/runner-programs/art/manifest.json",
    },
  );
}
const mwSource = (lang, bytes) =>
  "data/local-assets/card-images/generated-maintenance-window/" +
  reserve +
  "-" +
  lang +
  "-" +
  hash(bytes).slice(0, 16) +
  ".webp";
function cropBindings(root) {
  const artPath =
      "data/card-assets/french-card-shells/maintenance-window/art/" +
      reserve +
      ".png",
    source = mwSource("en", colors[0]);
  return [
    productionRow(root, reserve, "art", artPath, cut, 3, 2, {
      kind: "crop",
      manifest: cropManifest,
      source,
      sourceSHA256: hash(colors[0]),
      crop: cropRect,
    }),
    productionRow(root, reserve, "crop-source", source, colors[0], 756, 1056, {
      kind: "crop-source",
      manifest: cropManifest,
      art: artPath,
      artSHA256: hash(cut),
      crop: cropRect,
    }),
    ...["de", "en"].map((lang, i) =>
      productionRow(
        root,
        reserve,
        "render-source",
        mwSource(lang, colors[i + 1]),
        colors[i + 1],
        756,
        1056,
        {
          kind: "preserved-upper-card",
          manifest: "data/card-assets/maintenance-window/cards.images.json",
          document: "docs/architecture/card-asset-retention-2026-07-10.md",
          language: lang,
          rule: "preserve-upper-610",
        },
      ),
    ),
  ];
}
function fixture(t) {
  const parent = mkdtempSync(path.join(os.tmpdir(), "netgrid-asset-publish-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = path.join(parent, "source");
  mkdirSync(root);
  const dirs = {
    game: path.join(parent, "game"),
    production: path.join(parent, "production"),
  };
  const pack = (kind, tag, bindings, previous, b = basis, limit = 4000) =>
    packageCardAssets({
      root,
      basis: b,
      tag: "draft-" + tag,
      out: dirs[kind],
      previous: previous?.indexFile,
      kind,
      limit,
      inventory: {
        schemaVersion:
          kind === "game" ? bindingsSchema : productionBindingsSchema,
        issues: [],
        bindings,
      },
      readAsset: read,
    });
  const entry = (kind, result, current = result.index.bindings) => ({
    indexFile: result.indexFile,
    indexSha: hash(readFileSync(result.indexFile)),
    releaseTag: "assets-" + kind + "-v1",
    current,
  });
  const prepare = (name, game, production, overrides = {}) =>
    prepareCardAssetPublication({
      root,
      basis,
      game,
      production,
      out: path.join(parent, name),
      ...overrides,
    });
  const snapshot = () =>
    Object.fromEntries(
      Object.values(dirs).flatMap((dir) =>
        readdirSync(dir).map((name) => [
          path.join(dir, name),
          hash(readFileSync(path.join(dir, name))),
        ]),
      ),
    );
  const stage = (plan, out, kind, name, { indexOnly = false } = {}) => {
    const dir = path.join(parent, name);
    mkdirSync(dir);
    const rel = plan.releases.find((x) => x.kind === kind);
    copyFileSync(
      path.join(parent, out, rel.index.name),
      path.join(dir, rel.index.name),
    );
    if (!indexOnly)
      for (const a of rel.assets)
        copyFileSync(
          path.join(dirs[kind], a.sourceArchiveName),
          path.join(dir, a.name),
        );
    return {
      dir,
      rel,
      index: JSON.parse(readFileSync(path.join(dir, rel.index.name))),
    };
  };
  return { parent, root, dirs, pack, entry, prepare, snapshot, stage };
}

function testQuota() {
  return { totalBytes: 1_000_000_000, usedBytes: 100, providerState: "InSync" };
}

async function backupFixture(t) {
  const f = fixture(t);
  const game = await f.pack("game", "g0", gameCard(f.root, "alpha", colors));
  const production = await f.pack("production", "p0", [art(f.root, nativeArt)]);
  const g = f.entry("game", game),
    p = f.entry("production", production);
  const plan = f.prepare("plan", g, p);
  const planFile = path.join(f.parent, "plan", "publication-plan.json");
  const base = path.join(f.parent, "private");
  const options = {
    root: f.root,
    base,
    dirs: f.dirs,
    planFile,
    planSha: hash(readFileSync(planFile)),
    inventory: { game: g.current, production: p.current },
    readCloudQuota: testQuota,
    waitForSync: async (paths) => {
      assert.ok(paths.length >= 3);
      assert.ok(paths.every(existsSync));
    },
  };
  return { f, plan, options };
}

test("private backup: check incremental cloud space before writing, including a missing manifest on resume", async (t) => {
  const { options, f } = await backupFixture(t);
  const measured = await backupPublication({
    ...options,
    base: path.join(f.parent, "measured"),
  });
  const required = measured.copiedBytes;
  const withFree = (free) => ({
    ...options,
    readCloudQuota: () => ({
      totalBytes: required + 50,
      usedBytes: required + 50 - free,
      providerState: "Syncing",
    }),
  });
  await assert.rejects(backupPublication(withFree(required - 1)), {
    message:
      "card_asset_backup_invalid:quota_insufficient:required=" +
      required +
      ":available=" +
      (required - 1),
  });
  assert.equal(existsSync(options.base), false);
  const exact = await backupPublication(withFree(required));
  assert.deepEqual(exact.cloudSpace, {
    requiredBytes: required,
    availableBytes: required,
  });
  const manifest = path.join(
    options.base,
    exact.folder,
    "sicherungsumfang.json",
  );
  const size = readFileSync(manifest).length;
  rmSync(manifest);
  await assert.rejects(
    backupPublication(withFree(size - 1)),
    /quota_insufficient/,
  );
  assert.equal(existsSync(manifest), false);
  const resumed = await backupPublication(withFree(size));
  assert.equal(resumed.copiedFiles, 1);
  assert.equal(resumed.copiedBytes, size);
  assert.equal(resumed.manifestSha256, exact.manifestSha256);
});

test("private backup: unavailable, invalid or offline quota leaves OneDrive untouched", async (t) => {
  const { options } = await backupFixture(t);
  for (const [readCloudQuota, reason] of [
    [undefined, /quota_required/],
    [
      () => {
        throw Error("quota_unavailable");
      },
      /quota_unavailable/,
    ],
    [() => null, /quota_invalid/],
    [() => ({ ...testQuota(), totalBytes: 0 }), /quota_invalid/],
    [() => ({ ...testQuota(), usedBytes: -1 }), /quota_invalid/],
    [() => ({ ...testQuota(), usedBytes: "0" }), /quota_invalid/],
    [
      () => ({ ...testQuota(), totalBytes: Number.MAX_SAFE_INTEGER + 1 }),
      /quota_invalid/,
    ],
    [
      () => ({ ...testQuota(), providerState: "Offline" }),
      /quota_provider_not_ready/,
    ],
    [
      () => ({ ...testQuota(), usedBytes: 1_000_000_001 }),
      /quota_insufficient/,
    ],
  ]) {
    await assert.rejects(
      backupPublication({ ...options, readCloudQuota }),
      reason,
    );
    assert.equal(existsSync(options.base), false);
  }
});

test("private backup: both kinds, legacy ZIP reuse by digest, resume without a draft and cold verification", async (t) => {
  const { f, plan, options } = await backupFixture(t);
  const [game, production] = plan.releases;
  const a = game.assets[0];
  const legacy =
    "2026-12-25_9e36c702f8-asset-packages/game/draft-game-v1-part-0001.zip";
  put(
    options.base,
    legacy,
    readFileSync(path.join(f.dirs.game, a.sourceArchiveName)),
  );
  put(f.dirs.game, "private.txt", Buffer.from("do not copy"));
  const proof = await backupPublication(options);
  assert.equal(proof.cloudSpace.requiredBytes, proof.copiedBytes);
  options.readCloudQuota = () =>
    assert.fail("read-only runs must not request quota");
  assert.deepEqual(
    proof.results.map((r) => [r.kind, r.bindings]),
    [
      ["game", 3],
      ["production", 1],
    ],
  );
  const manifest = path.join(
    options.base,
    proof.folder,
    "sicherungsumfang.json",
  );
  assert.equal(proof.manifestSha256, hash(readFileSync(manifest)));
  const list = JSON.parse(readFileSync(manifest));
  assert.equal(
    list.files.find((x) => x.path === "game/" + a.name).stored,
    legacy,
  );
  assert.equal(
    list.files.length,
    3 + game.assets.length + production.assets.length,
  );
  assert.equal(
    readdirSync(path.join(options.base, "archives")).length,
    game.assets.length + production.assets.length - 1,
  );
  assert.ok(!JSON.stringify(list).includes("private.txt"));
  assert.equal(
    (await backupPublication({ ...options, dirs: {} })).copiedBytes,
    0,
  );
  const verify = {
    ...options,
    verifyOnly: true,
    dirs: {},
    planFile: undefined,
    manifestSha: proof.manifestSha256,
  };
  assert.equal(proof.restoredFrom, null);
  const restored = await backupPublication(verify);
  assert.equal(restored.restoredFrom, "synchronized-folder");
  assert.deepEqual(restored.results, proof.results);
  await assert.rejects(
    backupPublication({ ...verify, manifestSha: "0".repeat(64) }),
    /digest/,
  );
  writeFileSync(path.join(options.base, legacy), "broken");
  await assert.rejects(backupPublication(verify), /existing_file/);
  rmSync(path.join(options.base, legacy));
  await assert.rejects(backupPublication(verify), /missing:/);
  assert.equal(existsSync(path.join(options.base, legacy)), false);
});

test("private backup: a real publication delta retains prior ZIPs, adding only new bytes", async (t) => {
  const { f, plan, options } = await backupFixture(t);
  const source = plan.releases[0].assets[0];
  const legacy =
    "2026-12-25_9e36c702f8-asset-packages/game/draft-game-v1-part-0001.zip";
  put(
    options.base,
    legacy,
    readFileSync(path.join(f.dirs.game, source.sourceArchiveName)),
  );
  const first = await backupPublication(options);
  const old = f.stage(plan, "plan", "game", "public", { indexOnly: true });
  const next = await packageCardAssets({
    root: f.root,
    basis,
    tag: "draft-g1",
    kind: "game",
    out: old.dir,
    previous: path.join(old.dir, old.rel.index.name),
    previousSha: old.rel.index.sha256,
    inventory: {
      schemaVersion: bindingsSchema,
      issues: [],
      bindings: gameCard(f.root, "alpha", [colors[4], colors[1], colors[2]]),
    },
    readAsset: (root, binding) => {
      assert.equal(binding.language, "de");
      return read(root, binding);
    },
  });
  const g = { ...f.entry("game", next), releaseTag: "assets-game-v2" };
  const update = f.prepare("second", g);
  assert.ok(update.releases[0].reusedArchiveSources.length);
  const planFile = path.join(f.parent, "second", "publication-plan.json");
  let calls = 0;
  const second = await backupPublication({
    ...options,
    planFile,
    planSha: hash(readFileSync(planFile)),
    inventory: { game: g.current },
    dirs: { game: old.dir },
    waitForSync: (paths) => {
      calls++;
      assert.ok(!paths.includes(path.join(options.base, legacy)));
      assert.equal(paths.length, update.releases[0].assets.length + 3);
      assert.ok(paths.every(existsSync));
      for (const a of update.releases[0].reusedArchiveSources) {
        assert.ok(
          !paths.includes(
            path.join(options.base, "archives", a.sha256 + ".zip"),
          ),
        );
      }
    },
  });
  assert.equal(calls, 1);
  const restored = await backupPublication({
    ...options,
    planSha: second.planSha256,
    manifestSha: second.manifestSha256,
    inventory: { game: g.current },
    verifyOnly: true,
  });
  assert.deepEqual(restored.results, second.results);
  assert.equal(restored.restoredFrom, "synchronized-folder");
  assert.equal(second.restoredFrom, null);
  assert.equal(second.results[0].bindings, 3);
  assert.equal(second.cloudSpace.requiredBytes, second.copiedBytes);
  assert.equal(
    second.copiedBytes,
    update.releases[0].uploadByteSize +
      readFileSync(planFile).length +
      readFileSync(
        path.join(options.base, second.folder, "sicherungsumfang.json"),
      ).length,
  );
  assert.equal(
    first.manifestSha256,
    hash(
      readFileSync(
        path.join(options.base, first.folder, "sicherungsumfang.json"),
      ),
    ),
  );
});

test("private backup: no success on failed sync, conflicting content or missing cloud files", async (t) => {
  const { options, plan } = await backupFixture(t);
  await assert.rejects(
    backupPublication({ ...options, planSha: "0".repeat(64) }),
    /digest/,
  );
  assert.equal(existsSync(options.base), false);
  await assert.rejects(
    backupPublication({
      ...options,
      waitForSync: () => {
        throw Error("sync_timeout");
      },
    }),
    /sync_timeout/,
  );
  const proof = await backupPublication(options);
  assert.equal(proof.copiedFiles, 0);
  const archive = path.join(
    options.base,
    "archives",
    plan.releases[0].assets[0].sha256 + ".zip",
  );
  await assert.rejects(
    backupPublication({
      ...options,
      verifyOnly: true,
      manifestSha: proof.manifestSha256,
      waitForSync: () => {
        writeFileSync(archive, "late change");
      },
    }),
    /restore_digest/,
  );
  writeFileSync(archive, "conflict");
  await assert.rejects(backupPublication(options), /existing_file:archives/);
  assert.equal(readFileSync(archive, "utf8"), "conflict");
  await assert.rejects(
    backupPublication({
      ...options,
      verifyOnly: true,
      folder: "../outside",
      manifestSha: proof.manifestSha256,
    }),
    /arguments/,
  );
});

test("private backup: refuse unbound input, unexpected archive names and redirected targets", async (t) => {
  const { options, plan, f } = await backupFixture(t);
  await assert.rejects(
    backupPublication({ ...options, inventory: { game: [] } }),
    /binding_count/,
  );
  const archive = plan.releases[0].assets[0];
  archive.sourceArchiveName = "../private.txt";
  writeFileSync(options.planFile, JSON.stringify(plan));
  await assert.rejects(
    backupPublication({
      ...options,
      planSha: hash(readFileSync(options.planFile)),
    }),
    /draft:/,
  );
  assert.equal(existsSync(options.base), false);
  const other = path.join(f.parent, "other");
  mkdirSync(other);
  const link = path.join(f.parent, "link");
  symlinkSync(other, link, "junction");
  await assert.rejects(
    backupPublication({
      ...options,
      planSha: hash(readFileSync(options.planFile)),
      base: link,
    }),
    /redirect/,
  );
  assert.deepEqual(readdirSync(other), []);
});

test("7a: both candidates independently reconstruct unchanged ZIPs across renames, same-path replacement, removal, content reuse, new frame and multiple deltas", async (t) => {
  const f = fixture(t);
  const old = gameCard(f.root, "alpha", [colors[0], colors[1], colors[2]]);
  const identity = gameRow(f.root, 900, "identity_corp", "identity", colors[3]);
  const g0 = await f.pack("game", "g0", [...old, identity]);
  const replaced = gameCard(f.root, "alpha", [colors[4], colors[1], colors[2]]);
  const g1 = await f.pack("game", "g1", [...replaced, identity], g0);
  assert.equal(g1.newContentHashes.length, 1);
  const renamed = gameCard(f.root, "beta", [colors[4], colors[1], colors[2]]);
  const g2 = await f.pack("game", "g2", renamed, g1);
  assert.equal(g2.newArchives.length, 0);
  const framed = gameCard(f.root, "beta", [colors[4], colors[5], colors[2]]);
  const g3 = await f.pack("game", "g3", framed, g2, "b".repeat(40));
  assert.equal(g3.newContentHashes.length, 1);
  const differentCommit = await f.pack("game", "g4", framed, g3, basis);
  assert.equal(differentCommit.newArchives.length, 0);
  const original = art(f.root, nativeArt),
    derived = cropBindings(f.root);
  const p0 = await f.pack("production", "p0", [original, ...derived]);
  const painted = art(f.root, nativeArt2);
  const p1 = await f.pack("production", "p1", [painted, ...derived], p0);
  assert.equal(p1.newContentHashes.length, 1);
  const p2 = await f.pack("production", "p2", [painted, ...derived], p1);
  assert.equal(p2.newArchives.length, 0);
  const before = f.snapshot();
  const g = f.entry("game", differentCommit),
    p = f.entry("production", p2);
  const plan = f.prepare("first", g, p);
  assert.deepEqual(f.prepare("second", g, p), plan);
  for (const name of readdirSync(path.join(f.parent, "first")))
    assert.deepEqual(
      readFileSync(path.join(f.parent, "first", name)),
      readFileSync(path.join(f.parent, "second", name)),
    );
  assert.equal(readdirSync(path.join(f.parent, "first")).length, 3);
  assert.deepEqual(before, f.snapshot());
  assert.equal(plan.status, "local-only");
  assert.equal(plan.releases[0].bindings, 3);
  assert.ok(plan.releases[0].assets.length >= 2);
  assert.ok(plan.releases[0].retainedUnboundHashes.length > 0);
  assert.equal(plan.releases[1].bindings, 5);
  for (const kind of ["game", "production"]) {
    const { dir, rel, index } = f.stage(
      plan,
      "first",
      kind,
      "downloaded-" + kind,
    );
    const proof = verifyPackageIndex(index, dir);
    assert.deepEqual(proof.bindings, kind === "game" ? g.current : p.current);
    assert.equal(index.previousIndex, null);
    assert.ok(
      index.archives.every(
        (a) =>
          a.repository === "LevelX2/NETGRID-Assets" &&
          a.releaseTag === rel.releaseTag,
      ),
    );
    for (const a of rel.assets)
      assert.equal(
        hash(readFileSync(path.join(dir, a.name))),
        before[path.join(f.dirs[kind], a.sourceArchiveName)],
      );
    const target = path.join(f.root, "output", "consumer"),
      store = path.join(f.parent, "store");
    const selection = resolveSelection({
      indexFile: path.join(dir, rel.index.name),
      indexSha: rel.index.sha256,
      basis,
      kind,
      current: proof.bindings,
    });
    const result = await syncCardAssets({
      root: f.root,
      target,
      store,
      packages: dir,
      selection,
    });
    assert.deepEqual(result.errors, []);
    const check = await verifyCardAssets({
      root: f.root,
      target,
      store,
      packages: dir,
      selection,
    });
    assert.deepEqual(check.errors, []);
    if (kind === "game") {
      writeCardAssetWorkspaceConfig({
        root: f.root,
        mode: "packages",
        profile: "web",
        game: {
          indexFile: path.join(dir, rel.index.name),
          indexSha: rel.index.sha256,
          basis,
          target,
        },
      });
      assert.deepEqual(
        readCardAssetWorkspace({ root: f.root }).resolveGameImage(
          proof.bindings[0],
        ).bytes,
        read(f.root, proof.bindings[0]),
      );
    }
  }
  // Conscious new basis, not an automatic consequence of publication.
  const explicit = await f.pack("game", "g5-explicit", framed);
  assert.equal(explicit.index.previousIndex, null);
  assert.ok(explicit.newArchives.length > 0);
});
test("7a: invalid source/current/digest and target contract fail before candidate creation; original local inputs remain immutable", async (t) => {
  const f = fixture(t);
  const g0 = await f.pack(
    "game",
    "g0",
    gameCard(f.root, "alpha", [colors[0], colors[1], colors[2]]),
  );
  const p0 = await f.pack("production", "p0", [art(f.root, nativeArt)]);
  const g = f.entry("game", g0),
    p = f.entry("production", p0),
    before = f.snapshot();
  for (const [name, gg, pp, options, match] of [
    ["hash", { ...g, indexSha: "0".repeat(64) }, p, {}, /index_hash/],
    ["basis", g, p, { basis: "b".repeat(40) }, /index_kind_basis_or_name/],
    ["tag", { ...g, releaseTag: "assets-game-latest" }, p, {}, /release_tag/],
    ["wrongkind", g, { ...p, releaseTag: "assets-game-v1" }, {}, /release_tag/],
    ["missing", { ...g, current: g.current.slice(1) }, p, {}, /binding_count/],
    [
      "changed",
      {
        ...g,
        current: g.current.map((b, i) =>
          i ? b : { ...b, sha256: "0".repeat(64) },
        ),
      },
      p,
      {},
      /current_binding_mismatch/,
    ],
    [
      "cross",
      g,
      { ...p, indexFile: g.indexFile, indexSha: g.indexSha },
      {},
      /index_kind_basis_or_name/,
    ],
    [
      "inside",
      g,
      p,
      { out: path.join(f.root, "bad") },
      /output_inside_source_tree/,
    ],
  ]) {
    assert.throws(() => f.prepare(name, gg, pp, options), match, name);
    assert.ok(!existsSync(path.join(f.parent, name)), name);
  }
  assert.deepEqual(f.snapshot(), before);
  const plan = f.prepare("prepared", g, p),
    { index, dir } = f.stage(plan, "prepared", "game", "downloaded");
  assert.throws(() => f.prepare("prepared", g, p), /output_must_be_fresh/);
  const corruptors = [
    [(i) => (i.status = "published"), /schema_or_status/],
    [(i) => (i.archives[0].repository = "LevelX2/NETGRID"), /archive_metadata/],
    [
      (i) => (i.archives[0].releaseTag = "assets-production-other"),
      /publication_archive_tag/,
    ],
    [
      (i) =>
        (i.previousIndex = {
          name: "draft-g0.index.json",
          sha256: "0".repeat(64),
        }),
      /schema_or_status/,
    ],
    [(i) => (i.archives[0].name = "../other.zip"), /archive_metadata/],
    [(i) => (i.archives[0].byteSize = 2 ** 31), /archive_metadata/],
    [
      (i) => (i.archives = Array.from({ length: 1000 }, () => i.archives[0])),
      /release_asset_limit/,
    ],
    [
      (i) =>
        i.archives[0].containedHashes.push(i.archives[0].containedHashes[0]),
      /archive_metadata/,
    ],
    [
      (i) => (i.sources[Object.keys(i.sources)[0]].entry = "../private"),
      /source_map/,
    ],
    [
      (i) => (i.bindings[0].sourcePath = "data/private/img07.webp"),
      /source_path/,
    ],
  ];
  for (const [change, match] of corruptors) {
    const corrupted = clone(index);
    change(corrupted);
    assert.throws(() => resolvePackageIndex(corrupted), match);
  }
  const archive = index.archives[0],
    original = readFileSync(path.join(dir, archive.name));
  const broken = Buffer.from(original);
  broken[100] ^= 1;
  writeFileSync(path.join(dir, archive.name), broken);
  assert.throws(() => verifyPackageIndex(index, dir), /card_asset_zip_invalid/);
  const sourceFile = path.join(f.dirs.game, g0.index.archives[0].name),
    source = readFileSync(sourceFile);
  writeFileSync(sourceFile, source.subarray(0, -1));
  assert.throws(
    () => f.prepare("source-bad", g, p),
    /card_asset_zip_invalid|archive_digest/,
  );
  assert.ok(!existsSync(path.join(f.parent, "source-bad")));
  writeFileSync(sourceFile, source);
  assert.deepEqual(before, f.snapshot());
});
test("7a: publication rejects lossy game bytes despite a valid legacy Draft ZIP, CLI fails closed on unauthorized tag", async (t) => {
  const f = fixture(t),
    lossy = await webp("#123456", false);
  const g = await f.pack(
    "game",
    "g0",
    gameCard(f.root, "alpha", [lossy, colors[1], colors[2]]),
  );
  const p = await f.pack("production", "p0", [art(f.root, nativeArt)]);
  assert.throws(
    () => f.prepare("lossy", f.entry("game", g), f.entry("production", p)),
    /webp_lossless/,
  );
  assert.ok(!existsSync(path.join(f.parent, "lossy")));
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [
          path.join(import.meta.dirname, "prepare-card-asset-publication.mjs"),
          "--basis",
          basis,
          "--game-index",
          g.indexFile,
          "--game-index-sha256",
          f.entry("game", g).indexSha,
          "--game-tag",
          "assets-game-latest",
          "--production-index",
          p.indexFile,
          "--production-index-sha256",
          f.entry("production", p).indexSha,
          "--production-tag",
          "assets-production-v1",
          "--out",
          path.join(f.parent, "cli"),
        ],
        { stdio: "pipe" },
      ),
    /basis_hash_or_tag/,
  );
});

test("7a: actual publication CLI uses both real synthetic manifest collectors, not a supplied free-form image list", async (t) => {
  const f = fixture(t);
  const family = "runner-programs";
  const json = (name, value) => put(f.root, name, JSON.stringify(value));
  const card = {
    cardId: 1,
    printingId: "alpha",
    sourceSetId: "classic",
    title: { de: "Alpha", en: "Alpha", fr: "Alfa" },
    artwork: { file: "art/alpha.png", sha256: hash(nativeArt) },
  };
  const sourcePaths = [];
  for (const [i, lang] of ["de", "en", "fr"].entries()) {
    const content = colors[i],
      sha256 = hash(content),
      file =
        "generated-" +
        family +
        "/alpha-" +
        lang +
        "-" +
        sha256.slice(0, 16) +
        ".webp";
    card[lang] = { file, sha256, byteSize: content.length };
    const rel = "data/local-assets/card-images/" + file;
    sourcePaths.push(rel);
    put(f.root, rel, content);
  }
  const manifest = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-" + family,
    cards: [card],
  };
  const config = {
    families: [
      {
        id: family,
        exportName: "runnerProgramCardImageData",
        schemaVersion: manifest.schemaVersion,
        cardCount: 1,
        languages: ["de", "en", "fr"],
      },
    ],
    systemIdentities: [],
  };
  const localized = { cards: [] },
    active = "data/card-assets/" + family + "/cards.images.json",
    artManifest = "data/card-assets/" + family + "/art/manifest.json",
    french = "docs/ui-designsets/french-card-shells/classic/manifest.json";
  json("package.json", { type: "module" });
  json("scripts/card-image-manifests.json", config);
  json("data/card-assets/localized/de/cards.de.json", localized);
  json(active, manifest);
  json(artManifest, {
    assets: [
      {
        printingId: "alpha",
        cardId: 1,
        sourceSetId: "classic",
        file: "alpha.png",
        sha256: hash(nativeArt),
        width: 4,
        height: 3,
        byteSize: nativeArt.length,
      },
    ],
  });
  put(f.root, "data/card-assets/" + family + "/art/alpha.png", nativeArt);
  json(french, {
    schemaVersion: "french-titleless-card-shells-v1",
    locale: "fr",
    setId: "classic",
    cards: [
      {
        cardDefinitionId: 1,
        printingId: "alpha",
        art: "data/card-assets/" + family + "/art/alpha.png",
        artSHA256: hash(nativeArt),
      },
    ],
    publishedFrenchPrintingsPreserved: [],
  });
  json("scripts/release-product-boundary.json", {
    classifications: [
      { id: "product_optional", paths: [active, ...sourcePaths] },
    ],
  });
  const { browserDisplayAssetsSource } =
    await import("./lib/browser-display-assets.mjs");
  put(
    f.root,
    "data/card-assets/browser-display-assets.json",
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: manifest.assetDirectory, data: manifest },
      ],
      systemIdentities: config.systemIdentities,
    }),
  );
  put(
    f.root,
    "packages/catalog/src/index.ts",
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"alpha",setId:"classic",type:"program"}});\n',
  );
  const { collectCardAssetBindings } =
    await import("./lib/card-asset-bindings.mjs");
  const { collectProductionBindings } =
    await import("./lib/card-production-bindings.mjs");
  writeCardAssetWorkspaceConfig({ root: f.root, mode: "git", profile: "full" });
  const game = await collectCardAssetBindings({ root: f.root });
  const production = await collectProductionBindings({ root: f.root });
  assert.equal(game.bindings.length, 3);
  assert.equal(production.bindings.length, 1);
  const g = f.entry("game", await f.pack("game", "g", game.bindings));
  const p = f.entry(
    "production",
    await f.pack("production", "p", production.bindings),
  );
  const out = path.join(f.parent, "actual-cli");
  const cli = execFileSync(
    process.execPath,
    [
      path.join(import.meta.dirname, "prepare-card-asset-publication.mjs"),
      "--root",
      f.root,
      "--basis",
      basis,
      "--game-index",
      g.indexFile,
      "--game-index-sha256",
      g.indexSha,
      "--game-tag",
      g.releaseTag,
      "--production-index",
      p.indexFile,
      "--production-index-sha256",
      p.indexSha,
      "--production-tag",
      p.releaseTag,
      "--out",
      out,
    ],
    { encoding: "utf8" },
  );
  assert.deepEqual(
    JSON.parse(cli),
    JSON.parse(readFileSync(path.join(out, "publication-plan.json"))),
  );
  assert.equal(readdirSync(out).length, 3);
  const { runBackup } = await import("./backup-card-assets.mjs");
  const base = path.join(f.parent, "cloud");
  const args = [
    "stage",
    "--root",
    f.root,
    "--basis",
    basis,
    "--game-index",
    g.indexFile,
    "--game-index-sha256",
    g.indexSha,
    "--game-tag",
    g.releaseTag,
    "--production-index",
    p.indexFile,
    "--production-index-sha256",
    p.indexSha,
    "--production-tag",
    p.releaseTag,
    "--out",
    path.join(f.parent, "staged"),
  ];
  const drive = {
    user: base,
    base,
    readCloudQuota: testQuota,
    waitForSync: (files) => assert.ok(files.every(existsSync)),
  };
  await assert.rejects(
    runBackup(
      [...args.slice(0, -1), path.join(f.parent, "full-drive")],
      () => ({
        ...drive,
        readCloudQuota: () => ({ ...testQuota(), usedBytes: 1_000_000_000 }),
      }),
    ),
    /quota_insufficient/,
  );
  assert.equal(existsSync(base), false);
  const verified = await runBackup(args, () => drive);
  assert.equal(verified.cloudSpace.availableBytes, 999_999_900);
  assert.equal(verified.cloudSpace.requiredBytes, verified.copiedBytes);
  assert.equal(
    verified.planSha256,
    hash(readFileSync(path.join(out, "publication-plan.json"))),
  );
  assert.equal(
    JSON.parse(readFileSync(verified.report)).manifestSha256,
    verified.manifestSha256,
  );
  const verifyArgs = [
    "--root",
    f.root,
    "--verify-only",
    "--plan-sha256",
    verified.planSha256,
    "--manifest-sha256",
    verified.manifestSha256,
  ];
  assert.equal((await runBackup(verifyArgs, () => drive)).copiedBytes, 0);
  await assert.rejects(
    runBackup(verifyArgs, () => ({ ...drive, user: f.root })),
    /proof_directory/,
  );
  const blocked = () => ({
    ...drive,
    waitForSync() {
      throw Error("cloud offline");
    },
  });
  const evidence = path.dirname(verified.report);
  const reports = readdirSync(evidence);
  await assert.rejects(runBackup(verifyArgs, blocked), /cloud offline/);
  assert.deepEqual(readdirSync(evidence), reports);
  assert.throws(
    () =>
      execFileSync(
        process.execPath,
        [
          path.join(import.meta.dirname, "prepare-card-asset-publication.mjs"),
          "--inventory",
          "untrusted.json",
        ],
        { stdio: "pipe" },
      ),
    /argument/,
  );
});

test("7a: omit a whole obsolete draft part without rewriting the retained bytes; old verification cache cannot bypass lossless check", async (t) => {
  const f = fixture(t);
  const rows = gameCard(f.root, "alpha", [colors[0], colors[0], colors[0]]);
  const identity = gameRow(
    f.root,
    901,
    "identity_runner",
    "identity",
    colors[5],
  );
  // One entry fits but two do not; the removed identity has its own part.
  const partLimit = colors[0].length + colors[5].length + 300;
  const g0 = await f.pack(
    "game",
    "g0",
    [...rows, identity],
    undefined,
    basis,
    partLimit,
  );
  assert.equal(g0.index.archives.length, 2);
  const g1 = await f.pack("game", "g1", rows, g0);
  const p = await f.pack("production", "p", [art(f.root, nativeArt)]);
  const before = f.snapshot();
  const plan = f.prepare("plan", f.entry("game", g1), f.entry("production", p));
  const game = plan.releases[0];
  assert.equal(game.assets.length, 1);
  assert.equal(game.omittedArchiveNames.length, 1);
  assert.equal(game.retainedUnboundHashes.length, 0);
  assert.equal(game.assetCount, 2);
  assert.equal(
    game.downloadByteSize,
    game.index.byteSize + game.assets[0].byteSize,
  );
  assert.deepEqual(before, f.snapshot());
  const lossy = await webp("#112244", false);
  const bad = await f.pack(
    "game",
    "lossy",
    gameCard(f.root, "alpha", [lossy, colors[0], colors[0]]),
  );
  const cache = new Map();
  verifyPackageIndex(bad.index, f.dirs.game, cache);
  assert.throws(
    () =>
      verifyPackageIndex(bad.index, f.dirs.game, cache, new Set(), false, true),
    /webp_lossless/,
  );
});
