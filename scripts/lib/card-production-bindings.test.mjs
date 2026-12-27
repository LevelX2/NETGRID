import { writeCardAssetWorkspaceConfig } from "./card-asset-workspace.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  renameSync,
  symlinkSync,
} from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import { test } from "node:test";
import {
  collectProductionBindings,
  productionBindingsSchema,
  readVerifiedProductionAsset,
  validateProductionPath,
} from "./card-production-bindings.mjs";

const sharp = createRequire(
  new URL("../../packages/card-images/package.json", import.meta.url),
)("sharp");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const family = "runner-preps",
  mw = "maintenance-window",
  reserve = "maintenance_window_mw-c69";
const rootArt = `data/card-assets/${family}/art/`,
  rawManifest = rootArt + "manifest.json",
  familyManifest = `data/card-assets/${family}/cards.images.json`;
const frenchClassic =
    "docs/ui-designsets/french-card-shells/classic/manifest.json",
  frenchMw =
    "docs/ui-designsets/french-card-shells/maintenance-window/manifest.json",
  cropManifest =
    "docs/ui-designsets/french-card-shells/maintenance-window/crop-provenance.json",
  mwManifest = "data/card-assets/maintenance-window/cards.images.json";
const picture = await sharp({
  create: { width: 4, height: 3, channels: 4, background: "#ff00ff" },
})
  .png()
  .toBuffer();
const altered = await sharp({
  create: { width: 4, height: 3, channels: 4, background: "#00ffee" },
})
  .png()
  .toBuffer();
const webp = async (color) =>
  sharp({
    create: { width: 756, height: 1056, channels: 4, background: color },
  })
    .webp({ lossless: true })
    .toBuffer();
const source = await webp("#0044cc");
const currentEn = await webp("#ffaa11");
const currentDe = await webp("#224466");
const badCrop = await sharp({
  create: { width: 3, height: 2, channels: 4, background: "#ffffff" },
})
  .png()
  .toBuffer();
const crop = { left: 4, top: 5, width: 3, height: 2 };
const cut = await sharp(source).extract(crop).png().toBuffer();
const gameFace = (lang, bytes) => ({
  file: `generated-maintenance-window/${reserve}-${lang}-${hash(bytes).slice(0, 16)}.webp`,
  sha256: hash(bytes),
  byteSize: bytes.length,
});
const sourcePath =
  "data/local-assets/card-images/" + gameFace("en", source).file;
const cropArt = `data/card-assets/french-card-shells/maintenance-window/art/${reserve}.png`;
function fixture(t, { withFiles = true } = {}) {
  const root = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-production-bindings-"),
  );
  writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, data) => {
    const f = path.join(root, file);
    mkdirSync(path.dirname(f), { recursive: true });
    writeFileSync(f, data);
  };
  const json = (file, value) => put(file, JSON.stringify(value));
  const read = (file) =>
    JSON.parse(readFileSync(path.join(root, file), "utf8"));
  const change = (file, fn) => {
    const d = read(file);
    fn(d);
    json(file, d);
  };
  const cards = [1, 2].map((cardId) => ({
    cardId,
    printingId: `sample_${cardId}`,
    sourceSetId: "classic",
    artwork: { file: "art/shared.png", sha256: hash(picture) },
  }));
  const active = {
    schemaVersion: "generated-card-images-v1",
    imageFormat: "full_card",
    cards,
  };
  const assets = cards.map((c) => ({
    cardId: c.cardId,
    printingId: c.printingId,
    sourceSetId: "classic",
    file: "shared.png",
    sha256: hash(picture),
    width: 4,
    height: 3,
  }));
  const fr = (setId, cards) => ({
    schemaVersion: "french-titleless-card-shells-v1",
    locale: "fr",
    setId,
    cards,
    publishedFrenchPrintingsPreserved: [],
  });
  json("scripts/card-image-manifests.json", {
    families: [
      {
        id: family,
        schemaVersion: active.schemaVersion,
        cardCount: cards.length,
      },
      { id: mw, schemaVersion: "generated-set-card-images-v1", cardCount: 1 },
    ],
  });
  json(familyManifest, active);
  json(rawManifest, { assets });
  json(
    frenchClassic,
    fr(
      "classic",
      cards.map((c) => ({
        cardDefinitionId: c.cardId,
        printingId: c.printingId,
        art: rootArt + "shared.png",
        artSHA256: hash(picture),
      })),
    ),
  );
  json(mwManifest, {
    schemaVersion: "generated-set-card-images-v1",
    setId: mw,
    imageFormat: "full_card",
    cards: [
      {
        cardId: 3,
        printingId: reserve,
        artifactHash: "a".repeat(64),
        en: gameFace("en", currentEn),
        de: gameFace("de", currentDe),
      },
    ],
  });
  // A stray draft is deliberately not selected by any published printing.
  json("docs/ui-designsets/maintenance-window-studio/art/manifest.json", {
    setId: mw,
    assets: [
      {
        id: "unused",
        file: "unused.png",
        artifactHash: "b".repeat(64),
        sha256: hash(altered),
      },
    ],
  });
  json(
    frenchMw,
    fr(mw, [
      {
        cardDefinitionId: 3,
        printingId: reserve,
        art: cropArt,
        artSHA256: hash(cut),
      },
    ]),
  );
  json(cropManifest, {
    schemaVersion: "netgrid-french-art-crops-v1",
    crops: [
      {
        printingId: reserve,
        source: sourcePath,
        sourceSHA256: hash(source),
        art: cropArt,
        artSHA256: hash(cut),
        crop,
        differentPixels: 0,
      },
    ],
  });
  if (withFiles) {
    put(rootArt + "shared.png", picture);
    put(sourcePath, source);
    put(cropArt, cut);
    put(
      "data/local-assets/card-images/" + gameFace("en", currentEn).file,
      currentEn,
    );
    put(
      "data/local-assets/card-images/" + gameFace("de", currentDe).file,
      currentDe,
    );
  }
  return { root, put, json, change };
}
const collect = (f, opts = {}) =>
  collectProductionBindings({ root: f.root, ...opts });
function replaceSharedHash(f, bytes) {
  const sha = hash(bytes);
  f.change(rawManifest, (d) => d.assets.forEach((a) => (a.sha256 = sha)));
  f.change(familyManifest, (d) =>
    d.cards.forEach((a) => (a.artwork.sha256 = sha)),
  );
  f.change(frenchClassic, (d) => d.cards.forEach((a) => (a.artSHA256 = sha)));
  f.put(rootArt + "shared.png", bytes);
}
test("metadata-only binds shared artwork and exact historic crop source without any files", async (t) => {
  const f = fixture(t, { withFiles: false }),
    result = await collect(f, { verifyFiles: false });
  assert.equal(result.schemaVersion, productionBindingsSchema);
  assert.deepEqual(result.issues, []);
  assert.equal(result.bindings.filter((b) => b.role === "art").length, 3);
  assert.equal(
    result.bindings.filter((b) => b.role === "crop-source").length,
    1,
  );
  assert.equal(
    result.bindings.filter((b) => b.role === "render-source").length,
    2,
  );
  assert.equal(
    result.bindings.filter((b) => b.sourcePath === rootArt + "shared.png")
      .length,
    2,
  );
  const dependency = result.bindings.find((b) => b.role === "crop-source");
  assert.equal(dependency.sourcePath, sourcePath);
  assert.equal(dependency.sha256, hash(source));
  assert.notEqual(dependency.sha256, hash(currentEn));
  assert.deepEqual(dependency.provenance.crop, crop);
  assert.ok(result.bindings.every((b) => !b.sourcePath.includes("unused")));
  assert.deepEqual(await collect(f, { verifyFiles: false }), result);
  const unavailable = await collect(f, { requireComplete: false });
  assert.equal(unavailable.issues.length, result.bindings.length);
  assert.ok(
    unavailable.issues.every((i) => i.code === "CARD_PRODUCTION_FILE_MISSING"),
  );
  await assert.rejects(collect(f), /CARD_PRODUCTION_INCOMPLETE/);
});
test("verify original PNG and full WebP bytes, dimensions and crop; replace only exact source hash", async (t) => {
  const f = fixture(t);
  const first = await collect(f);
  assert.equal(first.issues.length, 0);
  assert.ok(
    first.bindings.every((b) => b.byteSize > 0 && b.width > 0 && b.height > 0),
  );
  const a = first.bindings.find((b) => b.printingId === "sample_1");
  assert.deepEqual(readVerifiedProductionAsset(f.root, a), picture);
  const c = first.bindings.find(
    (b) => b.printingId === reserve && b.role === "art",
  );
  assert.deepEqual(readVerifiedProductionAsset(f.root, c), cut);
  f.put(rootArt + "shared.png", altered);
  await assert.rejects(collect(f), /HASH_MISMATCH/);
  replaceSharedHash(f, altered);
  const second = await collect(f);
  assert.equal(second.bindings.length, first.bindings.length);
  assert.equal(
    second.bindings.find((b) => b.printingId === "sample_1").sha256,
    hash(altered),
  );
  assert.equal(
    second.bindings.find((b) => b.role === "crop-source").sha256,
    hash(source),
  );
});
test("foreign sources, mismatched French authority, duplicate printings and path traversal fail closed", async (t) => {
  const f = fixture(t, { withFiles: false });
  f.change(
    frenchClassic,
    (d) => (d.cards[0].art = "data/private/imports/shared.png"),
  );
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /FRENCH_BINDING_MISMATCH/,
  );
  f.change(frenchClassic, (d) => (d.cards[0].art = rootArt + "shared.png"));
  f.change(rawManifest, (d) => (d.assets[0].file = "../shared.png"));
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /ART_BINDING_INVALID/,
  );
  f.change(rawManifest, (d) => (d.assets[0].file = "shared.png"));
  f.change(rawManifest, (d) => d.assets.push(d.assets[0]));
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /DUPLICATE_OR_INVALID_PRINTING/,
  );
  f.change(rawManifest, (d) => d.assets.pop());
  const binding = (await collect(f, { verifyFiles: false })).bindings.find(
    (b) => b.role === "art",
  );
  assert.throws(
    () =>
      validateProductionPath({
        ...binding,
        sourcePath: "data/card-assets/runner-preps/art/../private.png",
        logicalPath: "data/card-assets/runner-preps/art/../private.png",
      }),
    /PATH_INVALID/,
  );
  assert.throws(
    () =>
      validateProductionPath({
        ...binding,
        role: "crop-source",
        format: "webp",
      }),
    /FOREIGN_SOURCE/,
  );
});
test("crop provenance requires matching dimensions, actual pixel equality and correct full-card identity", async (t) => {
  const f = fixture(t);
  f.change(cropManifest, (d) => (d.crops[0].crop.left = 756));
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /CROP_PROVENANCE_INVALID_OR_MISSING/,
  );
  f.change(cropManifest, (d) => (d.crops[0].crop = crop));
  f.change(
    cropManifest,
    (d) => (d.crops[0].source = d.crops[0].source.replace("mw-c69", "mw-c72")),
  );
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /CROP_PROVENANCE_INVALID_OR_MISSING/,
  );
  f.change(cropManifest, (d) => {
    d.crops[0].source = sourcePath;
    d.crops[0].artSHA256 = hash(badCrop);
  });
  f.change(frenchMw, (d) => (d.cards[0].artSHA256 = hash(badCrop)));
  f.put(cropArt, badCrop);
  await assert.rejects(collect(f), /CROP_PIXELS_MISMATCH/);
});
test("invalid image with manifest-authorized SHA and advertised dimensions cannot pass full check", async (t) => {
  const f = fixture(t);
  let broken = Buffer.from(picture);
  // Preserve signature and byte count, corrupt the compressed PNG payload.
  const idat = broken.indexOf("IDAT");
  broken[idat + 5] ^= 0xff;
  replaceSharedHash(f, broken);
  assert.equal((await collect(f, { verifyFiles: false })).issues.length, 0);
  await assert.rejects(collect(f), /CARD_PRODUCTION_INCOMPLETE/);
});
test("art source must be a regular in-tree file, not a symlink", async (t) => {
  const f = fixture(t);
  // NTFS junctions exercise parent redirection without developer-mode privileges.
  const windows = process.platform === "win32";
  const file = windows ? cropArt : rootArt + "shared.png";
  const original = path.join(f.root, windows ? path.dirname(file) : file);
  const other = original + ".copy";
  renameSync(original, other);
  symlinkSync(other, original, windows ? "junction" : "file");
  await assert.rejects(collect(f), (error) => {
    assert.match(error.message, /SOURCE_INVALID/);
    assert.ok(error.message.includes(file), error.message);
    return true;
  });
});

test("studio variants choose the active revision; CM artifact and RIP render metadata are bound", async (t) => {
  const f = fixture(t, { withFiles: false });
  const replacement = "mw_c08_mongoose_prototype";
  const studioPath =
    "docs/ui-designsets/maintenance-window-studio/art/manifest.json";
  const studioArt =
    "docs/ui-designsets/maintenance-window-studio/art/active.png";
  const cm = "chrysalid-matrix",
    rip = "repeat-intrusion-patterns";
  const cmId = "synthetic_cm",
    ripId = "synthetic_rip";
  const cmAsset = {
    printingId: cmId,
    file: "cm.png",
    sha256: hash(picture),
    artifactHash: "c".repeat(64),
    width: 4,
    height: 3,
  };
  const ripAsset = {
    printingId: ripId,
    file: "rip.png",
    sha256: hash(picture),
    artPlacement: { x: 1 },
  };
  const bindingHash = hash(JSON.stringify(ripAsset));
  f.change("scripts/card-image-manifests.json", (d) => {
    d.families[1].cardCount = 2;
    d.families.push(
      { id: cm, schemaVersion: "generated-set-card-images-v1", cardCount: 1 },
      { id: rip, schemaVersion: "generated-set-card-images-v1", cardCount: 1 },
    );
  });
  f.change(mwManifest, (d) =>
    d.cards.push({
      printingId: replacement,
      cardId: 4,
      artifactHash: "d".repeat(64),
    }),
  );
  f.change(frenchMw, (d) =>
    d.cards.push({
      printingId: replacement,
      cardDefinitionId: 4,
      art: studioArt,
      artSHA256: hash(picture),
    }),
  );
  f.change(studioPath, (d) =>
    d.assets.push(
      {
        id: "active",
        file: "active.png",
        artifactHash: "d".repeat(64),
        sha256: hash(picture),
      },
      {
        id: "old",
        file: "old.png",
        artifactHash: "e".repeat(64),
        sha256: hash(altered),
      },
    ),
  );
  for (const [family, id, cardId, asset] of [
    [cm, cmId, 5, cmAsset],
    [rip, ripId, 6, ripAsset],
  ]) {
    const prefix = `data/card-assets/${family}`;
    f.json(prefix + "/cards.images.json", {
      schemaVersion: "generated-set-card-images-v1",
      setId: family,
      imageFormat: "full_card",
      cards: [
        {
          printingId: id,
          cardId,
          ...(family === cm ? { artifactHash: asset.artifactHash } : {}),
        },
      ],
      ...(family === rip
        ? { artworkBindingsByPrinting: { [id]: bindingHash } }
        : {}),
    });
    f.json(prefix + "/art/manifest.json", {
      assets: [asset],
      ...(family === cm ? { publishedPrintings: [id] } : {}),
    });
    f.json(`docs/ui-designsets/french-card-shells/${family}/manifest.json`, {
      schemaVersion: "french-titleless-card-shells-v1",
      setId: family,
      locale: "fr",
      cards: [
        {
          printingId: id,
          cardDefinitionId: cardId,
          art: prefix + "/art/" + asset.file,
          artSHA256: asset.sha256,
        },
      ],
    });
  }
  const result = await collect(f, { verifyFiles: false });
  assert.equal(
    result.bindings.find((b) => b.printingId === replacement).sourcePath,
    studioArt,
  );
  assert.ok(result.bindings.every((b) => !b.sourcePath.endsWith("/old.png")));
  assert.equal(
    result.bindings.find((b) => b.printingId === cmId).provenance.artifactHash,
    cmAsset.artifactHash,
  );
  assert.equal(
    result.bindings.find((b) => b.printingId === ripId).provenance
      .rendererBinding,
    bindingHash,
  );
  f.change(studioPath, (d) =>
    d.assets.push({
      ...d.assets.find((a) => a.id === "active"),
      id: "ambiguous",
    }),
  );
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /STUDIO_BINDING_AMBIGUOUS/,
  );
  f.change(studioPath, (d) => d.assets.pop());
  f.change(
    `data/card-assets/${rip}/art/manifest.json`,
    (d) => (d.assets[0].artPlacement.x = 2),
  );
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /ART_BINDING_MISMATCH/,
  );
});
test("shared paths and hashes must agree about identity and declared metadata", async (t) => {
  const f = fixture(t, { withFiles: false });
  f.change(rawManifest, (d) => (d.assets[1].width = 9));
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /CONFLICTING_PATH_BINDING/,
  );
  f.change(rawManifest, (d) => {
    d.assets[1].file = "separate.png";
  });
  f.change(
    familyManifest,
    (d) => (d.cards[1].artwork.file = "art/separate.png"),
  );
  f.change(frenchClassic, (d) => (d.cards[1].art = rootArt + "separate.png"));
  await assert.rejects(
    collect(f, { verifyFiles: false }),
    /CONFLICTING_HASH_BINDING/,
  );
});
