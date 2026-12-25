import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, createPrivateKey, sign } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readlinkSync,
  readFileSync,
  statSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { identifyUpdateRelease, stageVerifiedUpdate } from "./update-stage.mjs";

import { bindFixture, fixturePut } from "./game-assets-test-fixture.mjs";
import {
  sealLinuxGameSelection,
  verifySealedLinuxGameSelection,
} from "./update-game-assets.mjs";

import { verifyUpdateManifest } from "../release/update-trust.mjs";
import { extractUpdateArchive } from "./update-archive.mjs";

const pin = {
  id: "linux-x64-tar.gz",
  build: "42",
  version: "1.0",
  sha256: "b".repeat(64),
  commit: "a".repeat(40),
};

function build(path, revision, buildNumber) {
  mkdirSync(path, { mode: 0o755 });
  writeFileSync(
    join(path, "build.json"),
    JSON.stringify({
      revision,
      buildNumber,
      commit: revision.slice(0, 9),
      productVersion: "1.0",
      updateProtocol: 2,
      dirty: false,
    }),
  );
}

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), "netgrid-stage-test-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const root = join(home, "opt");
  const state = join(home, "state");
  const source = join(state, "incoming", pin.sha256);
  const previous = join(root, "manual");
  const keyFile = join(home, "test-public-key.pem");
  mkdirSync(root);
  mkdirSync(source, { mode: 0o700, recursive: true });
  build(previous, "d".repeat(40), "41");
  for (const link of ["candidate", "current"])
    symlinkSync(previous, join(root, link));
  writeFileSync(keyFile, "synthetic public key");
  writeFileSync(join(source, "update-manifest.json"), "synthetic manifest");
  writeFileSync(join(source, "update-manifest.sig"), Buffer.alloc(64, 42));
  writeFileSync(join(source, "package.tar.gz"), "synthetic archive");
  const manifest = {
    version: pin.version,
    build: Number(pin.build),
    commit: pin.commit,
    packages: [
      {
        id: pin.id,
        sha256: pin.sha256,
        platform: "linux",
        arch: "x64",
        runtime: "node24-glibc",
        size: 17,
      },
    ],
  };
  const bytes = Buffer.from("synthetic game image bytes");
  const consumer = join(home, "consumer");
  fixturePut(consumer, "generated-identities/identity_test.webp", bytes);
  const opts = {
    prepareGameAssets: async (release) =>
      sealLinuxGameSelection({
        releaseDir: release.dir,
        source: consumer,
        owner: process.getuid(),
      }),
    root,
    state,
    keyFile,
    target: pin,
    owner: process.getuid(),
    uid: process.getuid(),
    verifyUpdateManifest({ manifestBytes, signatureBytes, publicKeyPem }) {
      assert.equal(manifestBytes.toString(), "synthetic manifest");
      assert.deepEqual(signatureBytes, Buffer.alloc(64, 42));
      assert.equal(publicKeyPem, "synthetic public key");
      return manifest;
    },
    async extractUpdateArchive({
      archiveDirectoryFd,
      archiveName,
      expectedSize,
      expectedSha256,
      stagingParent,
    }) {
      assert.ok(archiveDirectoryFd >= 0);
      assert.equal(archiveName, "package.tar.gz");
      assert.equal(expectedSize, 17);
      assert.equal(expectedSha256, pin.sha256);
      assert.equal(stagingParent, root);
      const stagingPath = mkdtempSync(join(root, ".stage-"));
      const rootPath = join(stagingPath, "release");
      bindFixture(rootPath, bytes, {
        revision: pin.commit,
        buildNumber: pin.build,
      });
      return { stagingPath, rootPath };
    },
  };
  return { opts, root, previous, bytes, consumer };
}

test("promotes a checked isolated release to candidate only", async (t) => {
  const { opts, root, previous } = fixture(t);
  const prepared = await stageVerifiedUpdate(opts);
  assert.deepEqual(prepared.pin, pin);
  assert.equal(readlinkSync(join(root, "candidate")), prepared.dir);
  assert.equal(readlinkSync(join(root, "current")), previous);
  assert.deepEqual(
    identifyUpdateRelease(root, prepared.dir, opts.owner),
    prepared,
  );
});

test("the supervisor rejects releases built without versioned access", (t) => {
  const { root, previous, opts } = fixture(t);
  const file = join(previous, "build.json");
  const build = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...build, updateProtocol: 1 }));
  assert.throws(
    () => identifyUpdateRelease(root, previous, opts.owner),
    /invalid_release_identity/,
  );
});

test("a rejected trust check or extracted build leaves both links unchanged", async (t) => {
  const { opts, root, previous } = fixture(t);
  const verify = opts.verifyUpdateManifest;
  const extract = opts.extractUpdateArchive;
  let called = false;
  opts.extractUpdateArchive = async () => {
    called = true;
  };
  opts.verifyUpdateManifest = () => {
    throw Error("test signature rejected");
  };
  await assert.rejects(stageVerifiedUpdate(opts), /test signature rejected/);
  assert.equal(called, false);
  opts.verifyUpdateManifest = verify;
  opts.extractUpdateArchive = async (...args) => {
    const result = await extract(...args);
    writeFileSync(join(result.rootPath, "build.json"), "{}");
    return result;
  };
  await assert.rejects(stageVerifiedUpdate(opts), /invalid_release_identity/);
  for (const link of ["candidate", "current"])
    assert.equal(readlinkSync(join(root, link)), previous);
});

test(
  "re-verifies an exact signed fixture and extracts from the held spool",
  { skip: process.platform !== "linux" },
  async (t) => {
    const { opts, root, previous, bytes } = fixture(t);
    const pkg = join(root, "fixture");
    bindFixture(pkg, bytes, { revision: pin.commit, buildNumber: pin.build });
    writeFileSync(join(pkg, "startup.mjs"), "synthetic release fixture");
    symlinkSync("startup.mjs", join(pkg, "relative-start.mjs"));
    const file = join(opts.state, "fixture.tar.gz");
    execFileSync("tar", ["-czf", file, "-C", root, "fixture"]);
    const archive = readFileSync(file);
    const target = {
      ...pin,
      sha256: createHash("sha256").update(archive).digest("hex"),
    };
    const spool = join(opts.state, "incoming", target.sha256);
    mkdirSync(spool, { mode: 0o700 });
    writeFileSync(join(spool, "package.tar.gz"), archive);

    // RFC 8032 section 7.1, TEST 1: a public fixture, not a configured key.
    const key = createPrivateKey({
      key: Buffer.from(
        "302e020100300506032b657004220420" +
          "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
        "hex",
      ),
      type: "pkcs8",
      format: "der",
    });
    const publicDer = Buffer.from(
      "302a300506032b6570032100" +
        "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a",
      "hex",
    );
    writeFileSync(
      opts.keyFile,
      "-----BEGIN PUBLIC KEY-----\n" +
        publicDer.toString("base64") +
        "\n-----END PUBLIC KEY-----\n",
    );
    const asset = (id, filename, platform, runtime, size, sha256) => ({
      id,
      filename,
      platform,
      runtime,
      size,
      sha256,
      arch: "x64",
    });
    const manifest = Buffer.from(
      JSON.stringify({
        schemaVersion: 1,
        repository: "LevelX2/NETGRID",
        channel: "development",
        version: target.version,
        build: Number(target.build),
        commit: target.commit,
        createdAt: "2026-12-21T11:00:00.000Z",
        changes: "synthetic",
        updateProtocol: 1,
        packages: [
          asset(
            target.id,
            "linux.tar.gz",
            "linux",
            "node24-glibc",
            archive.length,
            target.sha256,
          ),
          asset(
            "windows-x64-exe",
            "fixture.exe",
            "windows",
            "windows",
            1,
            "c".repeat(64),
          ),
          asset(
            "windows-x64-msi",
            "fixture.msi",
            "windows",
            "windows",
            1,
            "d".repeat(64),
          ),
        ],
      }),
    );
    writeFileSync(join(spool, "update-manifest.json"), manifest);
    writeFileSync(
      join(spool, "update-manifest.sig"),
      sign(null, manifest, key),
    );

    const release = await stageVerifiedUpdate({
      ...opts,
      target,
      verifyUpdateManifest,
      extractUpdateArchive,
    });
    assert.deepEqual(release.pin, target);
    assert.equal(readlinkSync(join(root, "candidate")), release.dir);
    assert.equal(readlinkSync(join(root, "current")), previous);
    assert.equal(
      readlinkSync(join(release.dir, "relative-start.mjs")),
      "startup.mjs",
    );
    assert.equal(statSync(release.dir).mode & 0o022, 0);
  },
);

test("failed, missing or interrupted game preparation never changes candidate/current; retry seals the exact image", async (t) => {
  const { opts, root, previous, consumer, bytes } = fixture(t);
  const prepare = opts.prepareGameAssets;
  opts.prepareGameAssets = async () => {
    throw Error("linux_game_preparation_failed");
  };
  await assert.rejects(
    stageVerifiedUpdate(opts),
    /linux_game_preparation_failed/,
  );
  opts.prepareGameAssets = prepare;
  fixturePut(
    consumer,
    "generated-identities/identity_test.webp",
    Buffer.alloc(bytes.length),
  );
  await assert.rejects(stageVerifiedUpdate(opts), /linux_game_asset_digest/);
  for (const name of ["current", "candidate"])
    assert.equal(readlinkSync(join(root, name)), previous);
  fixturePut(consumer, "generated-identities/identity_test.webp", bytes);
  const result = await stageVerifiedUpdate(opts);
  assert.ok(
    verifySealedLinuxGameSelection({
      releaseDir: result.dir,
      owner: process.getuid(),
    }),
  );
  assert.equal(readlinkSync(join(root, "candidate")), result.dir);
  assert.equal(readlinkSync(join(root, "current")), previous);
});
