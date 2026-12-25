import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  realpathSync,
} from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import {
  bindFixture,
  fixtureSha,
  fixturePut,
} from "./game-assets-test-fixture.mjs";
import { linuxInstalledAssetPaths } from "./prepare-game-index.mjs";
import { packageCardAssets, bindingsSchema } from "../package-card-assets.mjs";
import { prepareCardAssetPublication } from "../prepare-card-asset-publication.mjs";
import {
  prepareAndSealLinuxGameAssets,
  verifySealedLinuxGameSelection,
  readLinuxGameBinding,
  sealLinuxGameSelection,
} from "./update-game-assets.mjs";
const root = fileURLToPath(new URL("../../", import.meta.url));
const sharp = createRequire(
  new URL("../../packages/card-images/package.json", import.meta.url),
)("sharp");
const image = (color) =>
  sharp({
    create: { width: 756, height: 1056, channels: 3, background: color },
  })
    .webp({ lossless: true })
    .toBuffer();
test("installed Linux helper reads published ZIPs offline, warm exact selection skips helper, new bound image retains old release", async (t) => {
  const parent = mkdtempSync(path.join(tmpdir(), "netgrid-linux-assets-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const cache = path.join(parent, "cache"),
    packages = path.join(cache, "packages"),
    releases = path.join(parent, "releases"),
    source = path.join(parent, "source");
  mkdirSync(packages, { recursive: true });
  mkdirSync(releases);
  mkdirSync(source);
  const basis = "a".repeat(40),
    drafts = path.join(parent, "drafts");
  async function version(n, color, previous) {
    const bytes = await image(color),
      release = path.join(releases, "software-" + n);
    mkdirSync(release);
    const { row } = bindFixture(release, bytes);
    fixturePut(source, row.sourcePath, bytes);
    const packed = await packageCardAssets({
      root: source,
      kind: "game",
      basis,
      tag: "draft-v" + n,
      out: drafts,
      inventory: { schemaVersion: bindingsSchema, bindings: [row], issues: [] },
      readAsset: () => bytes,
      ...(previous
        ? {
            previous: previous.indexFile,
            previousSha: fixtureSha(readFileSync(previous.indexFile)),
          }
        : {}),
    });
    const publication = path.join(parent, "published-" + n),
      tag = "assets-game-fixture-v" + n;
    const plan = prepareCardAssetPublication({
      root: source,
      basis,
      out: publication,
      game: {
        releaseTag: tag,
        indexFile: packed.indexFile,
        indexSha: fixtureSha(readFileSync(packed.indexFile)),
        current: [row],
      },
    }).releases[0];
    const index = JSON.parse(
      readFileSync(path.join(publication, plan.index.name)),
    );
    bindFixture(release, bytes, {
      revision: String(n).repeat(40),
      buildNumber: String(n),
      index,
    });
    for (const archive of plan.assets)
      copyFileSync(
        path.join(drafts, archive.sourceArchiveName),
        path.join(packages, archive.name),
      );
    for (const rel of linuxInstalledAssetPaths.filter(
      (rel) => rel !== "data/card-assets/delivery-selection.json",
    ))
      fixturePut(release, rel, readFileSync(path.join(root, rel)));
    fixturePut(
      release,
      "runtime.mjs",
      readFileSync(path.join(root, "scripts/linux/runtime.mjs")),
    );
    fixturePut(
      release,
      "update-game-assets.mjs",
      readFileSync(path.join(root, "scripts/linux/update-game-assets.mjs")),
    );
    // Only the pinned decoder dependency is linked from the test checkout.
    // Actual release build copies native deps into its own node_modules.
    mkdirSync(path.join(release, "node_modules"));
    symlinkSync(
      realpathSync(path.join(root, "packages/card-images/node_modules/sharp")),
      path.join(release, "node_modules/sharp"),
    );
    return { release, bytes, row, packed };
  }
  const first = await version(1, "red");
  const args = {
    cache,
    uid: process.getuid(),
    gid: process.getgid(),
    owner: process.getuid(),
  };
  const a = await prepareAndSealLinuxGameAssets({
    ...args,
    releaseDir: first.release,
  });
  assert.deepEqual(
    readFileSync(path.join(a, first.row.logicalPath)),
    first.bytes,
  );
  assert.equal(
    await prepareAndSealLinuxGameAssets({
      ...args,
      releaseDir: first.release,
      execute: () => {
        throw Error("warm should not execute");
      },
    }),
    a,
  );
  const second = await version(2, "blue", first.packed);
  assert.equal(second.packed.newContentHashes.length, 1);
  const b = await prepareAndSealLinuxGameAssets({
    ...args,
    releaseDir: second.release,
  });
  assert.notEqual(a, b);
  assert.deepEqual(
    readFileSync(path.join(a, first.row.logicalPath)),
    first.bytes,
  );
  assert.deepEqual(
    readFileSync(path.join(b, second.row.logicalPath)),
    second.bytes,
  );
  assert.match(
    execFileSync(
      process.execPath,
      [path.join(second.release, "runtime.mjs"), "prepare-images", cache],
      { encoding: "utf8" },
    ),
    /LINUX_GAME_IMAGES_OK/,
  );
  // The root selection rejects corruption rather than replace from cache.
  writeFileSync(
    path.join(b, second.row.logicalPath),
    Buffer.alloc(second.bytes.length),
  );
  await assert.rejects(
    prepareAndSealLinuxGameAssets({ ...args, releaseDir: second.release }),
    /linux_game_asset_digest/,
  );
  assert.equal(
    verifySealedLinuxGameSelection({ releaseDir: first.release }),
    a,
  );
  mkdirSync(path.join(a, "unexpected"));
  assert.throws(
    () => verifySealedLinuxGameSelection({ releaseDir: first.release }),
    /linux_game_unexpected_file/,
  );
  rmSync(path.join(a, "unexpected"), { recursive: true });
  const binding = readLinuxGameBinding(first.release);
  writeFileSync(
    binding.indexFile,
    Buffer.alloc(binding.gameAssets.indexByteSize),
  );
  assert.throws(
    () => readLinuxGameBinding(first.release),
    /linux_game_index_digest/,
  );
});
test("missing/malformed source or interrupted helper does not publish an image selection", async (t) => {
  const parent = mkdtempSync(
    path.join(tmpdir(), "netgrid-linux-assets-negative-"),
  );
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const release = path.join(parent, "release"),
    source = path.join(parent, "source");
  mkdirSync(release);
  mkdirSync(source);
  const bytes = await image("red"),
    { row } = bindFixture(release, bytes);
  assert.throws(
    () => sealLinuxGameSelection({ releaseDir: release, source }),
    /ENOENT/,
  );
  assert.deepEqual(readdirSync(path.join(parent, "game-assets/game")), []);
  fixturePut(source, row.logicalPath, Buffer.alloc(bytes.length));
  assert.throws(
    () => sealLinuxGameSelection({ releaseDir: release, source }),
    /linux_game_asset_digest/,
  );
  await assert.rejects(
    prepareAndSealLinuxGameAssets({
      releaseDir: release,
      cache: path.join(parent, "cache"),
      uid: process.getuid(),
      gid: process.getgid(),
      execute: () => {
        throw Error("interrupted");
      },
    }),
    /linux_game_preparation_failed/,
  );
  assert.deepEqual(readdirSync(path.join(parent, "game-assets/game")), []);
});
