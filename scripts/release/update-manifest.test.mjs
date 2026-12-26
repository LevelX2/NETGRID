import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  collectUpdateManifest,
  gitSourceMetadata,
  manifestFilename,
  packageSpecs,
  signatureFilename,
  verifyBuiltManifest,
  writeSignedManifest,
} from "./update-manifest.mjs";
import { assertBuiltIdentity } from "./update-build-identity.mjs";
import { verifyUpdateManifest } from "./update-trust.mjs";

const fixtureBuild = 73;
const exact = {
  build: fixtureBuild,
  commit: "a1b2c3d4e5".repeat(4),
  version: `1.0.${fixtureBuild}`,
  createdAt: "2026-01-03T11:00:00.000Z",
  changes: "Synthetische Release-Notizen.",
};
const keys = generateKeyPairSync("ed25519", {
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "netgrid-update-package-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const packageDir = join(root, "packages");
  const manifestDir = join(root, "manifest");
  await mkdir(packageDir);
  const specs = packageSpecs(exact.build, exact.commit);
  for (const spec of specs)
    await writeFile(join(packageDir, spec.filename), `fixture ${spec.id}\n`);
  return { root, packageDir, manifestDir, specs };
}

test("composer and production reader agree on exact signed bytes and channels", async (t) => {
  const { packageDir, manifestDir } = await fixture(t);
  const development = await collectUpdateManifest({
    channel: "development",
    meta: exact,
    packageDir,
  });
  await writeSignedManifest({
    outDir: manifestDir,
    manifest: development,
    privateKey: keys.privateKey,
  });
  for (const channel of ["development", "beta", "stable"]) {
    const outDir = join(manifestDir, channel);
    await writeSignedManifest({
      outDir,
      manifest: { ...development, channel },
      privateKey: keys.privateKey,
    });
    const read = verifyUpdateManifest({
      manifestBytes: await readFile(join(outDir, manifestFilename)),
      signatureBytes: await readFile(join(outDir, signatureFilename)),
      publicKeyPem: keys.publicKey,
      allowedChannel: channel,
    });
    assert.equal(read.channel, channel);
    assert.equal(read.build, exact.build);
    assert.equal(read.version, exact.version);
    assert.equal(read.commit, exact.commit);
    assert.deepEqual(read.packages, development.packages);
    for (const entry of read.packages) {
      // Check the release reader's identity against the actual independent
      // fixture bytes, not just the object returned by the composer.
      const bytes = await readFile(join(packageDir, entry.filename));
      assert.equal(entry.size, bytes.length, entry.id);
      assert.equal(
        entry.sha256,
        createHash("sha256").update(bytes).digest("hex"),
        entry.id,
      );
    }
  }
  assert.deepEqual(
    await verifyBuiltManifest({
      manifestDir,
      packageDir,
      publicKey: keys.publicKey,
    }),
    development,
  );
});

test("incomplete package sets, unexpected files and symbolic links are rejected", async (t) => {
  const { packageDir, root, specs } = await fixture(t);
  const input = { channel: "development", meta: exact, packageDir };
  const last = join(packageDir, specs.at(-1).filename);
  const README = join(packageDir, "README-fixture.txt");
  await writeFile(README, "Synthetic release notes.\n");
  await assert.rejects(collectUpdateManifest(input), /package_set_invalid/);
  await rm(last);
  // Matching the file count again is not equivalent to the required set.
  await assert.rejects(collectUpdateManifest(input), /package_set_invalid/);
  await rm(README);
  await assert.rejects(collectUpdateManifest(input), /package_set_invalid/);
  const foreign = join(root, "foreign");
  if (process.platform === "win32") {
    await mkdir(foreign);
    await symlink(foreign, last, "junction");
  } else {
    await writeFile(foreign, "foreign");
    await symlink(foreign, last);
  }
  await assert.rejects(collectUpdateManifest(input), /package_invalid/);
});

test("changed manifest bytes or package hash invalidate release preparation", async (t) => {
  const { packageDir, manifestDir, specs } = await fixture(t);
  const manifest = await collectUpdateManifest({
    channel: "development",
    meta: exact,
    packageDir,
  });
  await writeSignedManifest({
    outDir: manifestDir,
    manifest,
    privateKey: keys.privateKey,
  });
  const input = { manifestDir, packageDir, publicKey: keys.publicKey };
  const file = join(packageDir, specs[0].filename);
  const prior = await readFile(file);
  await writeFile(file, Buffer.alloc(prior.length, 88));
  await assert.rejects(verifyBuiltManifest(input), /package_binding_invalid/);
  await writeFile(file, prior);
  const bytes = await readFile(join(manifestDir, manifestFilename));
  await writeFile(
    join(manifestDir, manifestFilename),
    Buffer.concat([bytes, Buffer.from(" ")]),
  );
  await assert.rejects(verifyBuiltManifest(input), /signature_invalid/);
});

test("package identity is verified from Linux and Windows build output", async (t) => {
  const { root, packageDir, specs } = await fixture(t);
  const sourceRoot = join(root, "source");
  await mkdir(join(sourceRoot, "data/card-assets/localized/de"), {
    recursive: true,
  });
  await mkdir(join(sourceRoot, "packages/catalog/src"), { recursive: true });
  await mkdir(join(sourceRoot, "scripts"), { recursive: true });
  await mkdir(join(packageDir, "data/card-assets"), { recursive: true });
  await mkdir(join(packageDir, "game-assets"), { recursive: true });
  const { browserDisplayAssetsSource } =
    await import("../lib/browser-display-assets.mjs");
  const { normalizeGameBindings, buildSourceMap } =
    await import("../package-card-assets.mjs");
  const repository = "LevelX2/NETGRID-Assets",
    releaseTag = "assets-game-fixture",
    imageBasis = "b".repeat(40);
  const sha256 = "c".repeat(64),
    logicalPath = "generated-identities/identity_test.webp",
    byteSize = 21;
  const identity = {
    cardId: 1,
    printingId: "identity_test",
    file: logicalPath,
    sha256,
    byteSize,
  };
  const bindings = normalizeGameBindings([
    {
      catalogCardId: 1,
      printingId: identity.printingId,
      language: "identity",
      family: "system",
      logicalPath,
      sourcePath: "data/local-assets/card-images/" + logicalPath,
      sha256,
      byteSize,
    },
  ]);
  const archives = [
    {
      repository,
      releaseTag,
      name: releaseTag + "-part-0001.zip",
      byteSize: 240,
      sha256: "d".repeat(64),
      containedHashes: [sha256],
    },
  ];
  const rawIndex = Buffer.from(
    JSON.stringify({
      schemaVersion: "netgrid-card-asset-package-index-v1",
      status: "release-candidate",
      mode: "publication",
      basisCommit: imageBasis,
      releaseTag,
      previousIndex: null,
      bindings,
      archives,
      sources: buildSourceMap(bindings, archives, "game").sources,
    }),
  );
  const game = {
    repository,
    releaseTag,
    indexName: releaseTag + ".index.json",
    indexByteSize: rawIndex.length,
    indexSha256: createHash("sha256").update(rawIndex).digest("hex"),
    imageBasis,
  };
  const record = JSON.stringify({
    schemaVersion: "netgrid-card-asset-delivery-selection-v1",
    game,
    production: {
      ...game,
      releaseTag: "assets-production-fixture",
      indexName: "assets-production-fixture.index.json",
    },
  });
  await writeFile(join(sourceRoot, "package.json"), '{"type":"module"}');
  await writeFile(
    join(sourceRoot, "scripts/card-image-manifests.json"),
    JSON.stringify({ families: [], systemIdentities: [identity] }),
  );
  await writeFile(
    join(sourceRoot, "scripts/release-product-boundary.json"),
    '{"classifications":[]}',
  );
  await writeFile(
    join(sourceRoot, "data/card-assets/localized/de/cards.de.json"),
    '{"cards":[]}',
  );
  await writeFile(
    join(sourceRoot, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: { cards: [] },
      systemIdentities: [identity],
      fullCardImageCollections: [],
    }),
  );
  await writeFile(
    join(sourceRoot, "packages/catalog/src/index.ts"),
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"identity_test",setId:"system",type:"identity"}})',
  );
  for (const dir of [sourceRoot, packageDir])
    await writeFile(
      join(dir, "data/card-assets/delivery-selection.json"),
      record,
    );
  const packagedIndex = join(packageDir, "game-assets", game.indexName);
  await writeFile(packagedIndex, rawIndex);
  const buildMeta = {
    buildNumber: String(exact.build),
    productVersion: exact.version,
    commit: exact.commit.slice(0, 9),
    revision: exact.commit,
    dirty: false,
    updateProtocol: 3,
    gameAssets: { ...game, bindingCount: 1 },
  };
  await writeFile(join(packageDir, "build.json"), JSON.stringify(buildMeta));
  await assertBuiltIdentity("linux", packageDir, exact, packageDir, sourceRoot);
  await assert.rejects(
    assertBuiltIdentity(
      "linux",
      packageDir,
      { ...exact, build: exact.build + 1 },
      packageDir,
      sourceRoot,
    ),
    /linux_identity_invalid/,
  );
  await writeFile(
    join(packageDir, "build.json"),
    JSON.stringify({ ...buildMeta, updateProtocol: 2 }),
  );
  await assert.rejects(
    assertBuiltIdentity("linux", packageDir, exact, packageDir, sourceRoot),
    /linux_identity_invalid/,
  );
  await writeFile(
    join(packageDir, "build.json"),
    JSON.stringify({
      ...buildMeta,
      gameAssets: { ...buildMeta.gameAssets, bindingCount: 2 },
    }),
  );
  await assert.rejects(
    assertBuiltIdentity("linux", packageDir, exact, packageDir, sourceRoot),
    /linux_game_assets_invalid/,
  );
  await writeFile(join(packageDir, "build.json"), JSON.stringify(buildMeta));
  await writeFile(packagedIndex, Buffer.alloc(rawIndex.length, 2));
  await assert.rejects(
    assertBuiltIdentity("linux", packageDir, exact, packageDir, sourceRoot),
  );
  await writeFile(packagedIndex, rawIndex);
  const product = {
    commit: exact.commit,
    buildNumber: exact.build,
    installerVersion: exact.version,
    sourceDirty: false,
  };
  const artifacts = await Promise.all(
    specs
      .filter(({ platform }) => platform === "windows")
      .map(async ({ filename }) => ({
        name: filename,
        byteSize: (await readFile(join(packageDir, filename))).length,
        sha256: createHash("sha256")
          .update(await readFile(join(packageDir, filename)))
          .digest("hex"),
      })),
  );
  const windows = {
    schemaVersion: "netgrid-windows-installer-release-v1",
    platform: "windows-x64",
    product,
    runtime: { nodeVersion: "24.0.0" },
    artifacts,
  };
  await writeFile(
    join(packageDir, "release-metadata.json"),
    "\uFEFF" + JSON.stringify(windows),
  );
  const sums = artifacts.map((a) => a.sha256 + "  " + a.name).join("\r\n");
  const checksums = join(packageDir, "SHA256SUMS.txt");
  await writeFile(checksums, sums.replace(/^./, "x"));
  await assert.rejects(
    assertBuiltIdentity("windows", packageDir, exact),
    /windows_package_binding_invalid/,
  );
  await writeFile(checksums, sums);
  await assertBuiltIdentity("windows", packageDir, exact);
  await writeFile(join(packageDir, artifacts[0].name), "replaced");
  await assert.rejects(
    assertBuiltIdentity("windows", packageDir, exact),
    /windows_package_binding_invalid/,
  );
});

test("source identity is pinned to HEAD and the complete Git history", async (t) => {
  const { root } = await fixture(t);
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "--quiet");
  git(
    "-c",
    "user.name=NETGRID fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "--allow-empty",
    "--quiet",
    "-m",
    "Unveränderter Build",
  );
  const commit = git("rev-parse", "HEAD");
  assert.deepEqual(
    { ...gitSourceMetadata(root, commit), createdAt: "omitted" },
    {
      build: 1,
      commit,
      version: "1.0.1",
      changes: "Unveränderter Build",
      createdAt: "omitted",
    },
  );
  assert.throws(
    () => gitSourceMetadata(root, "0".repeat(40)),
    /exact_full_history_required/,
  );
  const shallow = join(root, "shallow");
  git("clone", "--quiet", "--depth=1", "file://" + root, shallow);
  assert.throws(
    () => gitSourceMetadata(shallow, commit),
    /exact_full_history_required/,
  );
});

test("Linux-only development is explicit, signed and cannot become a release draft", async (t) => {
  const { root, manifestDir, specs, packageDir } = await fixture(t);
  const linuxDir = join(root, "linux");
  await mkdir(linuxDir);
  await writeFile(join(linuxDir, specs[0].filename), "Linux package");
  const input = {
    channel: "development",
    meta: exact,
    packageDir: linuxDir,
    packageMode: "linux",
  };
  const manifest = await collectUpdateManifest(input);
  assert.deepEqual(
    manifest.packages.map((p) => p.id),
    ["linux-x64-tar.gz"],
  );
  await assert.rejects(
    collectUpdateManifest({ ...input, packageMode: "full" }),
    /package_set_invalid/,
  );
  await assert.rejects(
    collectUpdateManifest({ ...input, packageDir }),
    /package_set_invalid/,
  );
  const full = await collectUpdateManifest({
    channel: "development",
    meta: exact,
    packageDir,
  });
  for (const channel of ["stable", "beta"]) {
    await assert.rejects(
      collectUpdateManifest({ ...input, channel }),
      /package_mode_invalid/,
    );
  }
  for (const [name, candidate] of Object.entries({
    linux: manifest,
    stable: { ...manifest, channel: "stable" },
    beta: { ...manifest, channel: "beta" },
    empty: { ...manifest, packages: [] },
    windows: { ...manifest, packages: [full.packages[1]] },
    partial: { ...manifest, packages: full.packages.slice(0, 2) },
  })) {
    const outDir = join(manifestDir, name);
    await writeSignedManifest({
      outDir,
      manifest: candidate,
      privateKey: keys.privateKey,
    });
    const bytes = {
      manifestBytes: await readFile(join(outDir, manifestFilename)),
      signatureBytes: await readFile(join(outDir, signatureFilename)),
      publicKeyPem: keys.publicKey,
    };
    if (name === "linux") {
      assert.deepEqual(verifyUpdateManifest(bytes), manifest);
      // The draft path reconstructs the full package set before signing.
      await assert.rejects(
        verifyBuiltManifest({
          manifestDir: outDir,
          packageDir: linuxDir,
          publicKey: keys.publicKey,
        }),
        /package_set_invalid/,
      );
      await assert.rejects(
        verifyBuiltManifest({
          manifestDir: outDir,
          packageDir,
          publicKey: keys.publicKey,
        }),
        /package_binding_invalid/,
      );
    } else
      assert.throws(
        () => verifyUpdateManifest(bytes),
        /invalid_update_manifest/,
      );
  }
});
