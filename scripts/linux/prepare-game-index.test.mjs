import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  copyFileSync,
  realpathSync,
  symlinkSync,
} from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  prepareLinuxGameIndex,
  collectLinuxGameIndex,
  validateLinuxGameIndex,
  packageLinuxGameAssets,
  linuxInstalledAssetPaths,
} from "./prepare-game-index.mjs";
import { browserDisplayAssetsSource } from "../lib/browser-display-assets.mjs";
import {
  buildSourceMap,
  normalizeGameBindings,
} from "../package-card-assets.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const repo = "LevelX2/NETGRID-Assets";
const basis = "a".repeat(40);
const tag = "assets-game-fixture";
const api = "https://api.github.com/repos/" + repo;
const binary = "https://github.com/" + repo + "/releases/download/" + tag + "/";
function linuxIndexFixture(root) {
  const put = (name, data) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, data);
    return file;
  };
  const json = (name, data) => put(name, JSON.stringify(data));
  const sha256 = "f".repeat(64),
    logicalPath = "generated-identities/identity_test.webp",
    byteSize = 23;
  const bindings = normalizeGameBindings([
    {
      catalogCardId: 1,
      printingId: "identity_test",
      language: "identity",
      family: "system",
      sourcePath: "data/local-assets/card-images/" + logicalPath,
      logicalPath,
      byteSize,
      sha256,
    },
  ]);
  const archives = [
    {
      repository: repo,
      releaseTag: tag,
      name: tag + "-part-0001.zip",
      byteSize: 123,
      sha256: "e".repeat(64),
      containedHashes: [sha256],
    },
  ];
  const index = {
    schemaVersion: "netgrid-card-asset-package-index-v1",
    status: "release-candidate",
    basisCommit: basis,
    releaseTag: tag,
    mode: "publication",
    previousIndex: null,
    bindings,
    archives,
    sources: buildSourceMap(bindings, archives, "game").sources,
  };
  const bytes = Buffer.from(JSON.stringify(index));
  const game = {
    repository: repo,
    releaseTag: tag,
    indexName: tag + ".index.json",
    indexByteSize: bytes.length,
    indexSha256: hash(bytes),
    imageBasis: basis,
  };
  const delivery = {
    schemaVersion: "netgrid-card-asset-delivery-selection-v1",
    game,
    production: {
      ...game,
      releaseTag: "assets-production-fixture",
      indexName: "assets-production-fixture.index.json",
    },
  };
  json("data/card-assets/delivery-selection.json", delivery);
  const identity = {
    cardId: 1,
    printingId: "identity_test",
    file: logicalPath,
    byteSize,
    sha256,
  };
  const localized = { cards: [] };
  json("package.json", { type: "module" });
  json("scripts/card-image-manifests.json", {
    families: [],
    systemIdentities: [identity],
    windowsBindingMode: "verified",
  });
  json("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        paths: [
          "data/card-assets/delivery-selection.json",
          "data/card-assets/browser-display-assets.json",
          "data/card-assets/localized/de/cards.de.json",
        ],
      },
    ],
  });
  json("data/card-assets/localized/de/cards.de.json", localized);
  put(
    "data/card-assets/browser-display-assets.json",
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [],
      systemIdentities: [identity],
    }),
  );
  put(
    "packages/catalog/src/index.ts",
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"identity_test",setId:"system",type:"identity"}})',
  );
  const indexFile = put("public-text/" + game.indexName, bytes);
  return {
    root,
    put,
    json,
    game,
    delivery,
    bindings,
    archives,
    index,
    bytes,
    indexFile,
  };
}
function fixture(t) {
  const parent = mkdtempSync(path.join(tmpdir(), "netgrid-linux-index-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = path.join(parent, "source");
  mkdirSync(root);
  return { ...linuxIndexFixture(root), parent };
}
function fakeTransport(
  f,
  { immutable = true, badBody = false, extra = false } = {},
) {
  const calls = [];
  const assets = [
    { name: f.game.indexName, byteSize: f.bytes.length, sha256: hash(f.bytes) },
    ...f.archives,
  ];
  if (extra)
    assets.push({
      name: "unexpected.zip",
      byteSize: 123,
      sha256: "a".repeat(64),
    });
  return {
    calls,
    fetcher: async (url, options) => {
      const u = String(url);
      calls.push(u);
      assert.equal(options.credentials, "omit");
      assert.ok(
        !Object.keys(options.headers).some(
          (n) => n.toLowerCase() === "authorization",
        ),
      );
      if (u === api)
        return Response.json({
          full_name: repo,
          private: false,
          visibility: "public",
        });
      if (u === api + "/releases/tags/" + tag)
        return Response.json({
          id: 42,
          tag_name: tag,
          draft: false,
          immutable,
          published_at: "2026-07-01T00:00:00Z",
        });
      if (u === api + "/git/ref/tags/" + tag)
        return Response.json({
          ref: "refs/tags/" + tag,
          object: { type: "commit", sha: basis },
        });
      if (u === api + "/releases/42/assets?per_page=100&page=1")
        return Response.json(
          assets.map((a, i) => ({
            id: i + 1,
            name: a.name,
            size: a.byteSize,
            state: "uploaded",
            digest: "sha256:" + a.sha256,
            browser_download_url: binary + a.name,
          })),
        );
      if (u === binary + f.game.indexName)
        return new Response(
          badBody ? Buffer.alloc(f.bytes.length, 1) : f.bytes,
        );
      throw Error("unexpected request " + u);
    },
  };
}

test("immutable, anonymous text-index preparation requests no image archives", async (t) => {
  const f = fixture(t),
    transport = fakeTransport(f);
  const out = path.join(f.root, "output", "game-index");
  const result = await prepareLinuxGameIndex({
    root: f.root,
    out,
    fetcher: transport.fetcher,
  });
  assert.deepEqual(result.gameAssets, { ...f.game, bindingCount: 1 });
  assert.deepEqual(readFileSync(result.indexFile), f.bytes);
  assert.equal(
    transport.calls.filter((url) => url.startsWith(binary)).length,
    1,
  );
  assert.ok(
    !transport.calls.some(
      (url) => url.endsWith(".zip") || url.includes("assets-production"),
    ),
  );
  assert.ok(!existsSync(path.join(f.root, f.bindings[0].sourcePath)));
  const checked = await collectLinuxGameIndex({
    root: f.root,
    indexFile: result.indexFile,
  });
  assert.deepEqual(checked.gameAssets, result.gameAssets);
});
test("local text index is offline/fixed and wrong identity, body, release or extra asset fails closed", async (t) => {
  const f = fixture(t),
    offline = async () => {
      throw Error("unexpected network");
    };
  const out = path.join(f.root, "output", "local");
  const good = await prepareLinuxGameIndex({
    root: f.root,
    out,
    indexFile: f.indexFile,
    fetcher: offline,
  });
  assert.equal(good.gameAssets.indexSha256, f.game.indexSha256);
  await assert.rejects(
    prepareLinuxGameIndex({
      root: f.root,
      out,
      indexFile: f.indexFile,
      fetcher: offline,
    }),
    /output_exists/,
  );
  for (const [i, caseOptions] of [
    { immutable: false },
    { badBody: true },
    { extra: true },
  ].entries()) {
    const bad = path.join(f.root, "output", "bad-" + i);
    await assert.rejects(
      prepareLinuxGameIndex({
        root: f.root,
        out: bad,
        fetcher: fakeTransport(f, caseOptions).fetcher,
      }),
    );
    assert.ok(!existsSync(bad));
  }
  assert.throws(() =>
    validateLinuxGameIndex({
      root: f.root,
      indexFile: f.indexFile,
      current: [{ ...f.bindings[0], catalogCardId: 2 }],
    }),
  );
  writeFileSync(f.indexFile, Buffer.alloc(f.bytes.length, 7));
  await assert.rejects(
    prepareLinuxGameIndex({
      root: f.root,
      out: path.join(f.root, "output", "corrupt"),
      indexFile: f.indexFile,
      fetcher: offline,
    }),
  );
  assert.deepEqual(readFileSync(good.indexFile), f.bytes);
});

test("actual Linux source export carries all index tools and the extracted source can prepare its exact text index", async (t) => {
  const f = fixture(t);
  const real = path.resolve(import.meta.dirname, "../..");
  // Keep the real product classification: DE metadata is covered by a
  // pattern, not an explicit path. An explicit-only fixture hid its omission.
  const policy = JSON.parse(
    readFileSync(
      path.join(real, "scripts/release-product-boundary.json"),
      "utf8",
    ),
  );
  const optional = policy.classifications.find(
    ({ id }) => id === "product_optional",
  );
  assert.ok(
    !optional.paths.includes("data/card-assets/localized/de/cards.de.json"),
  );
  optional.paths.push(f.bindings[0].sourcePath); // synthetic system identity only
  f.json("scripts/release-product-boundary.json", policy);
  for (const { id, paths } of policy.classifications) {
    if (!["product_runtime", "product_optional"].includes(id)) continue;
    for (const name of paths) {
      if (name.endsWith(".json") && !existsSync(path.join(f.root, name)))
        f.json(name, {});
    }
  }
  const shared = [
    "scripts/linux/export.mjs",
    "scripts/linux/prepare-game-index.mjs",
    "scripts/linux/prepare-game-assets.mjs",
    "scripts/linux/update-game-assets.mjs",
    "scripts/check-release-product-boundary.mjs",
    "scripts/card-asset-delivery.mjs",
    "scripts/fetch-card-assets.mjs",
    "scripts/package-card-assets.mjs",
    "scripts/sync-card-assets.mjs",
    "scripts/lib/card-asset-bindings.mjs",
    "scripts/lib/browser-display-assets.mjs",
    "scripts/lib/card-asset-delivery-selection.mjs",
    "scripts/lib/card-asset-publication-contract.mjs",
    "scripts/lib/card-asset-zip.mjs",
    "scripts/lib/card-asset-image-validation.mjs",
    "scripts/lib/card-production-bindings.mjs",
    "scripts/lib/card-asset-workspace.mjs",
    "scripts/lib/card-asset-workspace.d.mts",
  ];
  for (const name of shared) f.put(name, readFileSync(path.join(real, name)));
  // Minimal tracked code and brand files exercise all allowlist pathspecs.
  for (const name of [
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.base.json",
    "scripts/generate-card-spec-import-index.mjs",
    "scripts/release/update-trust.mjs",
    "scripts/deck-release.mts",
    "apps/server/package.json",
    "apps/server/src/index.ts",
    "apps/server/tsconfig.json",
    "apps/web/package.json",
    "apps/web/tsconfig.json",
    "apps/web/next.config.ts",
    ...["app", "features", "i18n", "lib", "messages", "public", "server"].map(
      (d) => "apps/web/" + d + "/sample.txt",
    ),
    "packages/card-images/package.json",
    "packages/card-images/src/sample.ts",
    "data/ai/ai-soak-seeds-0.9.json",
    "data/ai/ai-soak-seeds-1.4.3.json",
    "data/decks/deck-snapshots-0.8.json",
    "data/decks/deck-templates-0.8.json",
  ])
    f.put(name, name.endsWith(".json") ? "{}" : "fixture");
  for (const name of [
    f.bindings[0].sourcePath,
    "data/card-assets/synthetic/art/private.png",
    "data/personal.sqlite",
    "data/reports/private.json",
    "apps/web/app/ignored.test.ts",
  ])
    f.put(name, "not exported");
  f.put(
    ".gitattributes",
    "* text=auto\napps/web/public/commit-ignored.txt export-ignore\n",
  );
  f.put("apps/web/public/commit-ignored.txt", "committed exclusion");
  f.put("apps/web/public/line-endings.svg", "<svg>\n</svg>\n");
  f.put("excluded-image.webp", "excluded promisor blob");
  const git = (...args) =>
    execFileSync("git", args, { cwd: f.root, stdio: "ignore" });
  git("init", "-q");
  git("add", ".");
  git(
    "-c",
    "user.name=fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "-qm",
    "fixture",
  );
  // Local attributes must not be able to change a commit-bound source export.
  git("config", "core.autocrlf", "true");
  f.put(".gitattributes", "* export-ignore\n");
  const archive = execFileSync(process.execPath, ["scripts/linux/export.mjs"], {
    cwd: f.root,
    encoding: "buffer",
    maxBuffer: 10 * 1024 * 1024,
  });
  const archiveFile = path.join(f.parent, "source.tar.gz");
  writeFileSync(archiveFile, archive);
  const extracted = path.join(f.parent, "extracted");
  mkdirSync(extracted);
  execFileSync("tar", ["-xzf", archiveFile, "-C", extracted]);
  for (const name of shared)
    assert.ok(existsSync(path.join(extracted, name)), name);
  assert.ok(existsSync(path.join(extracted, "apps/web/public/sample.txt")));
  assert.equal(
    readFileSync(
      path.join(extracted, "apps/web/public/line-endings.svg"),
      "utf8",
    ),
    "<svg>\n</svg>\n",
  );
  assert.ok(
    !existsSync(path.join(extracted, "apps/web/public/commit-ignored.txt")),
  );
  assert.deepEqual(
    readFileSync(
      path.join(extracted, "data/card-assets/localized/de/cards.de.json"),
    ),
    readFileSync(
      path.join(f.root, "data/card-assets/localized/de/cards.de.json"),
    ),
  );
  await t.test(
    "partial clone exports only selected blobs with committed attributes",
    () => {
      git("config", "uploadpack.allowFilter", "true");
      const partial = path.join(f.parent, "partial");
      execFileSync("git", [
        "clone",
        "--quiet",
        "--filter=blob:none",
        "--no-checkout",
        pathToFileURL(f.root).href,
        partial,
      ]);
      const run = (...args) =>
        execFileSync("git", args, { cwd: partial, encoding: "utf8" });
      const excluded = run("rev-parse", "HEAD:excluded-image.webp").trim();
      const missing = () =>
        execFileSync("git", ["cat-file", "--batch-check"], {
          cwd: partial,
          encoding: "utf8",
          input: excluded + "\n",
          env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
        }).trim();
      assert.equal(missing(), excluded + " missing");
      for (const name of ["scripts/linux/export.mjs"]) {
        const file = path.join(partial, name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, run("show", "HEAD:" + name));
      }
      // This would exclude everything if the exporter read worktree attributes.
      writeFileSync(path.join(partial, ".gitattributes"), "* export-ignore\n");
      const partialArchive = execFileSync(
        process.execPath,
        ["scripts/linux/export.mjs"],
        {
          cwd: partial,
          maxBuffer: 10 * 1024 * 1024,
        },
      );
      assert.deepEqual(partialArchive, archive);
      assert.equal(missing(), excluded + " missing");
      assert.equal(
        run("config", "--get", "remote.origin.promisor").trim(),
        "true",
      );
      assert.equal(
        run("config", "--get", "remote.origin.partialclonefilter").trim(),
        "blob:none",
      );
    },
  );
  assert.ok(
    existsSync(
      path.join(extracted, "data/card-assets/delivery-selection.json"),
    ),
  );
  for (const name of [
    f.bindings[0].sourcePath,
    "data/card-assets/synthetic/art/private.png",
    "data/personal.sqlite",
    "data/reports/private.json",
    "apps/web/app/ignored.test.ts",
    ".git",
  ])
    assert.ok(!existsSync(path.join(extracted, name)), name);
  // Only dependencies are linked from the lockfile-matched installed cache;
  // executed launcher, helpers, metadata and catalog come from extracted tar.
  mkdirSync(path.join(extracted, "node_modules"));
  symlinkSync(
    realpathSync(path.join(real, "node_modules/tsx")),
    path.join(extracted, "node_modules/tsx"),
    process.platform === "win32" ? "junction" : "dir",
  );
  mkdirSync(path.join(extracted, "packages/card-images/node_modules"));
  symlinkSync(
    realpathSync(path.join(real, "packages/card-images/node_modules/sharp")),
    path.join(extracted, "packages/card-images/node_modules/sharp"),
    process.platform === "win32" ? "junction" : "dir",
  );
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "scripts/linux/prepare-game-index.mjs",
        "--root",
        extracted,
        "--out",
        path.join(extracted, "output/game-index"),
        "--index",
        f.indexFile,
      ],
      { cwd: extracted, encoding: "utf8" },
    ),
  );
  assert.deepEqual(result.gameAssets, { ...f.game, bindingCount: 1 });
  assert.deepEqual(readFileSync(result.indexFile), f.bytes);
  const releaseDir = path.join(f.parent, "release");
  mkdirSync(releaseDir);
  const selected = await collectLinuxGameIndex({
    root: extracted,
    indexFile: result.indexFile,
  });
  const packaged = packageLinuxGameAssets({
    root: extracted,
    out: releaseDir,
    selectedGame: selected,
  });
  writeFileSync(
    path.join(releaseDir, "build.json"),
    JSON.stringify({ updateProtocol: 3, gameAssets: packaged }),
  );
  for (const file of linuxInstalledAssetPaths)
    assert.ok(existsSync(path.join(releaseDir, file)), file);
  const installedBinding = await import(
    pathToFileURL(path.join(releaseDir, "update-game-assets.mjs")).href
  );
  await t.test(
    "installed Linux ownership and permission checks",
    { skip: process.platform !== "linux" },
    () => {
      assert.deepEqual(
        installedBinding.readLinuxGameBinding(releaseDir).gameAssets,
        result.gameAssets,
      );
    },
  );
  assert.ok(!existsSync(path.join(releaseDir, f.bindings[0].sourcePath)));
  assert.ok(
    !existsSync(path.join(releaseDir, "game-assets", f.archives[0].name)),
  );
  assert.ok(
    !existsSync(
      path.join(releaseDir, "data/card-assets/synthetic/art/private.png"),
    ),
  );
  assert.ok(
    !existsSync(
      path.join(
        releaseDir,
        "game-assets",
        "assets-production-fixture.index.json",
      ),
    ),
  );
  assert.deepEqual(
    readFileSync(path.join(releaseDir, "game-assets", f.game.indexName)),
    f.bytes,
  );
});
