import { writeCardAssetWorkspaceConfig } from "./card-asset-workspace.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  renameSync,
  readFileSync,
  symlinkSync,
  existsSync,
  copyFileSync,
  readdirSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { encodeFullCardImage } from "../../packages/card-images/src/full-card-encoding.ts";
import { crc32, deflateSync } from "node:zlib";
import {
  collectCardAssetBindings,
  readVerifiedCardAsset,
} from "./card-asset-bindings.mjs";
import { browserDisplayAssetsSource } from "./browser-display-assets.mjs";
import {
  windowsCardImages,
  windowsSourceInventory,
  prepareWindowsCardImages,
  windowsManifestBinding,
} from "./windows-card-images.mjs";
import { generateCardAssetBindings } from "../generate-card-asset-bindings.mjs";
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]),
    size = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, crc]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(756);
header.writeUInt32BE(1056, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(Buffer.alloc((756 * 4 + 1) * 1056))),
  chunk("IEND", Buffer.alloc(0)),
]);
const bytes = await encodeFullCardImage(png),
  sha256 = createHash("sha256").update(bytes).digest("hex"),
  byteSize = bytes.length;
function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), "netgrid-card-binding-"));
  writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, data) => {
    const dest = path.join(root, file);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, data);
  };
  const json = (file, data) => put(file, JSON.stringify(data, null, 2) + "\n");
  const policy = {
    classifications: [
      {
        id: "product_optional",
        patterns: ["data/card-assets/**", "data/local-assets/card-images/**"],
      },
    ],
  };
  const identity = {
    cardId: 2,
    printingId: "identity_test",
    file: "generated-identities/identity_test.webp",
    sha256,
    byteSize,
  };
  const config = {
    families: [
      {
        id: "synthetic",
        exportName: "syntheticCardImageData",
        schemaVersion: "generated-card-images-v1",
        cardCount: 1,
        languages: ["en", "fr"],
      },
    ],
    systemIdentities: [identity],
    windowsBindingMode: "verified",
  };
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-synthetic",
    cards: [
      {
        cardId: 1,
        printingId: "test_card",
        title: { en: "Card", fr: "Carte" },
        en: {
          file: `generated-synthetic/test_card-en-${sha256.slice(0, 16)}.webp`,
          sha256,
          byteSize,
        },
        fr: {
          file: `generated-synthetic/test_card-fr-${sha256.slice(0, 16)}.webp`,
          sha256,
          byteSize,
        },
      },
    ],
  };
  const localized = {
    cards: [
      {
        cardId: 1,
        printingId: "test_card",
        displayOnly: true,
        localizedTitle: "Karte",
        rendered: {
          full: "rendered/full/test_card.webp",
          fullSha256: sha256,
          fullByteSize: byteSize,
        },
      },
    ],
  };
  const update = () => {
    json("scripts/card-image-manifests.json", config);
    json("scripts/release-product-boundary.json", policy);
    json("data/card-assets/synthetic/cards.images.json", family);
    json("data/card-assets/localized/de/cards.de.json", localized);
    put(
      "data/card-assets/browser-display-assets.json",
      browserDisplayAssetsSource({
        localizedDeCardSkinData: localized,
        fullCardImageCollections: [
          { assetDirectory: "generated-synthetic", data: family },
        ],
        systemIdentities: config.systemIdentities,
      }),
    );
  };
  update();
  put(
    "packages/catalog/src/index.ts",
    `export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:'test_card',setId:'synthetic',type:'program'},2:{catalogCardId:2,printingId:'identity_test',setId:'system',type:'identity'}});`,
  );
  for (const file of [
    family.cards[0].en.file,
    family.cards[0].fr.file,
    identity.file,
  ])
    put("data/local-assets/card-images/" + file, bytes);
  put("data/card-assets/localized/de/rendered/full/test_card.webp", bytes);
  return { root, put, json, policy, config, family, localized, update };
}
test("same real WebP content across different bound identities and languages remains four bindings, verified authoring source inventory needs no Git", async (t) => {
  const f = fixture(t),
    result = await collectCardAssetBindings({ root: f.root });
  assert.equal(result.bindings.length, 4);
  assert.equal(new Set(result.bindings.map((b) => b.sha256)).size, 1);
  assert.equal(result.issues.length, 0);
  assert.equal(existsSync(path.join(f.root, ".git")), false);
  const selected = await windowsSourceInventory(f.policy, {
    root: f.root,
  });
  assert.equal(selected.size, 4);
  assert.equal(
    selected.get("app/netgrid-images/generated-identities/identity_test.webp")
      .id,
    2,
  );
  assert.equal(
    selected.get("app/netgrid-images/de/rendered/full/test_card.webp").language,
    "de",
  );
});
test("missing, malformed and same-size swapped bytes cannot pass verified authoring source inventory", async (t) => {
  const f = fixture(t);
  const result = await collectCardAssetBindings({ root: f.root });
  const binding = result.bindings.find((b) => b.language === "de");
  const file = path.join(f.root, binding.sourcePath);
  rmSync(file);
  await assert.rejects(
    windowsSourceInventory(f.policy, { root: f.root }),
    /CARD_ASSET_FILE_MISSING/,
  );
  writeFileSync(file, Buffer.alloc(byteSize, 7));
  await assert.rejects(
    windowsSourceInventory(f.policy, { root: f.root }),
    /CARD_ASSET_HASH_MISMATCH/,
  );
  writeFileSync(file, bytes.subarray(0, -1));
  await assert.rejects(
    windowsSourceInventory(f.policy, { root: f.root }),
    /CARD_ASSET_SIZE_MISMATCH/,
  );
  writeFileSync(file, bytes);
  assert.deepEqual(readVerifiedCardAsset(f.root, binding), bytes);
  assert.throws(
    () =>
      readVerifiedCardAsset(f.root, {
        ...binding,
        sourcePath: "../outside.webp",
      }),
    /CARD_ASSET_PATH_INVALID/,
  );
  if (process.platform === "win32") {
    // Junctions need no developer mode. The redirected file has valid bytes.
    const folder = path.dirname(file);
    const redirected = folder + "-redirected";
    renameSync(folder, redirected);
    symlinkSync(redirected, folder, "junction");
  } else {
    rmSync(file);
    symlinkSync(
      path.join(
        f.root,
        "data/local-assets/card-images/" + f.family.cards[0].en.file,
      ),
      file,
    );
  }
  await assert.rejects(
    windowsSourceInventory(f.policy, { root: f.root }),
    /CARD_ASSET_SOURCE_INVALID/,
  );
});
test("duplicate identity, wrong card binding, stale activated projection and missing metadata are rejected", async (t) => {
  const f = fixture(t);
  f.family.cards.push({ ...f.family.cards[0] });
  f.config.families[0].cardCount = 2;
  f.update();
  await assert.rejects(
    collectCardAssetBindings({ root: f.root }),
    /DUPLICATE_OR_INVALID_CARD/,
  );
  f.family.cards.pop();
  f.config.families[0].cardCount = 1;
  f.localized.cards[0].printingId = "wrong";
  f.localized.cards[0].rendered.full = "rendered/full/wrong.webp";
  f.update();
  await assert.rejects(
    collectCardAssetBindings({ root: f.root }),
    /LOCALIZED_BINDING_INVALID/,
  );
  f.localized.cards[0].printingId = "test_card";
  f.localized.cards[0].rendered.full = "rendered/full/test_card.webp";
  f.update();
  f.put("data/card-assets/browser-display-assets.json", "{}\n");
  await assert.rejects(
    collectCardAssetBindings({ root: f.root }),
    /BROWSER_STALE/,
  );
  delete f.localized.cards[0].rendered.fullByteSize;
  f.update();
  await assert.rejects(
    windowsSourceInventory(f.policy, { root: f.root }),
    /METADATA_MISSING/,
  );
});

test("refreshing generated size metadata after verified mode never reverts to Git", async (t) => {
  const f = fixture(t);
  delete f.family.cards[0].en.byteSize;
  f.update();
  f.put(
    "packages/runtime-data/src/display-assets.ts",
    "// prior generated output\n",
  );
  const result = await generateCardAssetBindings({ root: f.root, write: true });
  const checked = await generateCardAssetBindings({ root: f.root });
  assert.equal(checked.legacyExact, null);
  assert.equal(checked.verifiedExact, true);
  assert.equal(checked.write, false);
  assert.equal(result.legacyExact, null);
  assert.equal(result.verifiedExact, true);
  assert.equal(result.enabled, true);
  assert.equal(
    JSON.parse(
      readFileSync(path.join(f.root, "scripts/card-image-manifests.json")),
    ).windowsBindingMode,
    "verified",
  );
  assert.equal(
    (await collectCardAssetBindings({ root: f.root })).bindings.length,
    4,
  );
  assert.equal(existsSync(path.join(f.root, ".git")), false);
});

test("missing and invalid Windows modes never select the Git path", async (t) => {
  const f = fixture(t);
  for (const mode of [undefined, "typo"]) {
    f.config.windowsBindingMode = mode;
    f.update();
    await assert.rejects(
      windowsCardImages(f.policy, undefined, { root: f.root }),
      /windows_card_image_binding_mode_invalid/,
    );
    await assert.rejects(
      generateCardAssetBindings({ root: f.root, write: true }),
      /windows_card_image_binding_mode_invalid/,
    );
  }
});

test("refresh cannot replace corrupt fixed-path declarations with observed bytes", async (t) => {
  const f = fixture(t);
  const rendered = f.localized.cards[0].rendered;
  rendered.fullSha256 = "broken";
  f.update();
  await assert.rejects(
    generateCardAssetBindings({ root: f.root, write: true }),
    /CARD_ASSET_METADATA_INVALID/,
  );
  assert.equal(
    JSON.parse(
      readFileSync(
        path.join(f.root, "data/card-assets/localized/de/cards.de.json"),
      ),
    ).cards[0].rendered.fullSha256,
    "broken",
  );
  rendered.fullSha256 = f.family.cards[0].en.sha256;
  rendered.fullByteSize = -1;
  f.update();
  await assert.rejects(
    generateCardAssetBindings({ root: f.root, write: true }),
    /CARD_ASSET_METADATA_INVALID/,
  );
});

test("Windows package delivery copies only pinned game bindings without source images and fails closed on corruption", async (t) => {
  const f = fixture(t);
  const external = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-windows-delivery-"),
  );
  t.after(() => rmSync(external, { recursive: true, force: true }));
  // A real, small lossless WebP package and its prospective publication plan.
  const { packageCardAssets } = await import("../package-card-assets.mjs");
  const { prepareCardAssetPublication } =
    await import("../prepare-card-asset-publication.mjs");
  const { resolveSelection, syncCardAssets } =
    await import("../sync-card-assets.mjs");
  const { assertWindowsReleaseAssetSize } =
    await import("../check-windows-release-asset-size.mjs");
  const basis = "a".repeat(40),
    tag = "assets-game-fixture";
  const inventory = await collectCardAssetBindings({ root: f.root });
  const packages = path.join(external, "packages"),
    published = path.join(external, "publication");
  const draft = await packageCardAssets({
    root: f.root,
    basis,
    tag: "draft-fixture",
    out: packages,
    inventory,
    readAsset: readVerifiedCardAsset,
  });
  const plan = prepareCardAssetPublication({
    root: f.root,
    basis,
    out: published,
    game: {
      releaseTag: tag,
      indexFile: draft.indexFile,
      indexSha: createHash("sha256")
        .update(readFileSync(draft.indexFile))
        .digest("hex"),
      current: inventory.bindings,
    },
  });
  const release = plan.releases[0],
    indexFile = path.join(packages, release.index.name);
  copyFileSync(path.join(published, release.index.name), indexFile);
  for (const asset of release.assets)
    copyFileSync(
      path.join(packages, asset.sourceArchiveName),
      path.join(packages, asset.name),
    );
  const game = {
    repository: "LevelX2/NETGRID-Assets",
    releaseTag: tag,
    indexName: release.index.name,
    indexByteSize: release.index.byteSize,
    indexSha256: release.index.sha256,
    imageBasis: basis,
  };
  f.json("data/card-assets/delivery-selection.json", {
    schemaVersion: "netgrid-card-asset-delivery-selection-v1",
    game,
    production: {
      ...game,
      releaseTag: "assets-production-fixture",
      indexName: "assets-production-fixture.index.json",
    },
  });
  const target = path.join(f.root, "output", "selected"),
    store = path.join(external, "store");
  const binding = { indexFile, indexSha: game.indexSha256, basis, target };
  const selection = resolveSelection({
    ...binding,
    kind: "game",
    current: inventory.bindings,
  });
  await syncCardAssets({ root: f.root, store, target, packages, selection });
  writeCardAssetWorkspaceConfig({
    root: f.root,
    mode: "packages",
    profile: "web",
    game: binding,
  });
  // No source WebP, production source, or network is needed for either build or audit.
  for (const b of inventory.bindings) rmSync(path.join(f.root, b.sourcePath));
  f.put("data/card-assets/synthetic/art/private.png", "not a game image");
  const out = path.join(f.root, "output", "release");
  const product = await prepareWindowsCardImages(f.policy, out, {
    root: f.root,
  });
  assert.equal(product.images.size, 4);
  assert.equal(product.selection.byteSize, 4 * byteSize);
  assert.equal(product.selection.indexSha256, game.indexSha256);
  assert.deepEqual(
    [...product.images],
    [...(await windowsCardImages(f.policy, undefined, { root: f.root }))],
  );
  for (const [file, entry] of product.images) {
    assert.equal(entry.byteSize, byteSize);
    assert.deepEqual(readFileSync(path.join(out, file)), bytes);
    assert.equal(windowsManifestBinding(entry).printingId, entry.printingId);
  }
  assert.deepEqual(
    readdirSync(path.join(out, "app", "netgrid-images")).sort(),
    ["de", "generated-identities", "generated-synthetic"],
  );
  const one = inventory.bindings.find((b) => b.language === "de");
  const file = path.join(target, "game", game.indexSha256, one.logicalPath);
  // A correct Git source must not rescue a missing/corrupt selected file.
  f.put(one.sourcePath, bytes);
  rmSync(file);
  const failedOut = path.join(f.root, "output", "failed");
  await assert.rejects(
    prepareWindowsCardImages(f.policy, failedOut, { root: f.root }),
  );
  assert.equal(
    existsSync(path.join(failedOut, "app", "netgrid-images")),
    false,
  );
  writeFileSync(file, Buffer.alloc(byteSize, 7));
  await assert.rejects(
    prepareWindowsCardImages(f.policy, failedOut, { root: f.root }),
  );
  assert.equal(
    existsSync(path.join(failedOut, "app", "netgrid-images")),
    false,
  );
  writeFileSync(file, bytes);
  f.json("data/card-assets/delivery-selection.json", {
    schemaVersion: "netgrid-card-asset-delivery-selection-v1",
    game: { ...game, indexSha256: "b".repeat(64) },
    production: {
      ...game,
      releaseTag: "assets-production-fixture",
      indexName: "assets-production-fixture.index.json",
    },
  });
  await assert.rejects(
    windowsCardImages(f.policy, undefined, { root: f.root }),
    /selection_mismatch/,
  );
  writeCardAssetWorkspaceConfig({ root: f.root, mode: "git", profile: "web" });
  await assert.rejects(
    windowsCardImages(f.policy, undefined, { root: f.root }),
    /selection_mismatch/,
  );
  assert.doesNotThrow(() => assertWindowsReleaseAssetSize(2 ** 31 - 1));
  assert.throws(() => assertWindowsReleaseAssetSize(2 ** 31), /size_invalid/);
  assert.throws(() => assertWindowsReleaseAssetSize(0), /size_invalid/);
});

test("Windows HTTP smoke independently rejects an incorrect full-card body", async (t) => {
  const { verifyWindowsCardImages } =
    await import("./verify-windows-card-images.mjs");
  const file = "app/netgrid-images/de/rendered/full/test_card.webp";
  const images = new Map([[file, { id: 1, language: "de", sha256, byteSize }]]);
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return new Response(bytes, { headers: { "content-type": "image/webp" } });
  };
  assert.deepEqual(
    await verifyWindowsCardImages("http://offline.invalid", images),
    { checked: 1, previews: 2 },
  );
  assert.ok(
    urls.every(
      (url) => url.includes("skin=de") && url.includes("source=netgrid"),
    ),
  );
  const wrong = Buffer.from(bytes);
  wrong[wrong.length - 1] ^= 1;
  globalThis.fetch = async () =>
    new Response(wrong, { headers: { "content-type": "image/webp" } });
  await assert.rejects(
    verifyWindowsCardImages("http://offline.invalid", images),
    /content_mismatch/,
  );
});
