import { artworkCatalog } from "../src/art-assets.ts";
import { publishProductionLayout } from "../src/production-runtime.ts";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { writeCardAssetWorkspaceConfig } from "../../../scripts/lib/card-asset-workspace.mjs";
import {
  studioAssetWorkspace,
  studioDraftGameFace,
  studioLocalTextPath,
  studioOutputDirectory,
  studioPreviewPath,
  studioRenderDirectory,
  studioNormalFacesPath,
  studioProductionImage,
  studioSelectedCrop,
  studioPreservedUpper,
  studioPreserveUpperPixels,
} from "../src/asset-workspace.ts";
import { cardPreviewFixture, previewPng } from "./card-preview-fixture.ts";
import {
  cardPreviewCatalog,
  cardPreviewBytes,
} from "../src/card-preview-assets.ts";
import { encodeFullCardImage } from "../../../packages/card-images/src/full-card-encoding.ts";
import { crc32, deflateSync } from "node:zlib";
function colorPreview(red: number) {
  const png = previewPng(),
    head = png.subarray(0, 33);
  const pixels = Buffer.alloc((756 * 4 + 1) * 1056);
  pixels[1] = red;
  pixels[4] = 255;
  const data = deflateSync(pixels),
    body = Buffer.concat([Buffer.from("IDAT"), data]);
  const n = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  n.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([head, n, body, crc, png.subarray(-12)]);
}
const art = "docs/ui-designsets/maintenance-window-studio/art/one.png";
const id = "maintenance_window_mw-r17";
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const put = (file: string, bytes: Buffer | string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
};
function fixture(root: string, bytes: Buffer, mode: "packages" | "draft") {
  mkdirSync(root, { recursive: true });
  const target = path.join(root, "output/choice");
  const basis = "1".repeat(40);
  const indexFile = path.join(root, "selected.index.json");
  const bind = {
    printingId: id,
    role: "art",
    sourcePath: art,
    logicalPath: art,
    format: "png",
    sha256: hash(bytes),
    byteSize: bytes.length,
    provenance: { kind: "studio" },
  };
  const index = Buffer.from(
    JSON.stringify({
      schemaVersion: "netgrid-card-production-package-index-v1",
      status: "draft-local",
      basisCommit: basis,
      releaseTag: "selected",
      bindings: [bind],
    }),
  );
  put(indexFile, index);
  const indexSha = hash(index),
    selected = path.join(target, "production", indexSha, art);
  put(selected, bytes);
  // Old Git bytes must never be used in a package or draft selection.
  put(path.join(root, art), previewPng(3, 1));
  writeCardAssetWorkspaceConfig({
    root,
    mode,
    profile: "full",
    production: { indexFile, indexSha, basis, target },
  });
  return { workspace: studioAssetWorkspace(root), selected, indexFile, bytes };
}
test("two selected Studio workspaces have independent exact originals, drafts and output paths", (t) => {
  const base = mkdtempSync(path.join(tmpdir(), "netgrid-studio-step6-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const rootA = path.join(base, "a"),
    rootB = path.join(base, "b");
  const a = fixture(rootA, previewPng(1, 1), "draft"),
    b = fixture(rootB, previewPng(2, 1), "draft");
  const store = path.join(base, "store", hash(a.bytes) + ".asset");
  put(store, a.bytes);
  const originalHashes = [
    hash(readFileSync(a.selected)),
    hash(readFileSync(b.selected)),
    hash(readFileSync(store)),
  ];
  assert.deepEqual(
    studioProductionImage(
      a.workspace,
      art,
      hash(a.bytes),
      path.join(rootA, art),
      id,
    ),
    a.bytes,
  );
  assert.deepEqual(
    studioProductionImage(
      b.workspace,
      art,
      hash(b.bytes),
      path.join(rootB, art),
      id,
    ),
    b.bytes,
  );
  const previewA = studioOutputDirectory(
    a.workspace,
    studioPreviewPath,
    path.join(rootA, "old"),
  );
  const previewB = studioOutputDirectory(
    b.workspace,
    studioPreviewPath,
    path.join(rootB, "old"),
  );
  assert.notEqual(previewA, previewB);
  put(path.join(previewB, "face.png"), b.bytes);
  const beforeB = hash(readFileSync(path.join(previewB, "face.png")));
  put(path.join(previewA, "face.png"), a.bytes);
  const changed = previewPng(4, 1),
    local = a.workspace.draftOutputPath(art);
  put(local, changed);
  assert.deepEqual(
    studioProductionImage(
      a.workspace,
      art,
      hash(changed),
      path.join(rootA, art),
      id,
    ),
    changed,
  );
  assert.throws(
    () =>
      studioProductionImage(
        b.workspace,
        art,
        hash(changed),
        path.join(rootB, art),
        id,
      ),
    /FILE_MISSING/,
  );
  const face = studioDraftGameFace(
    a.workspace,
    rootA,
    "generated-maintenance-window/a-en-0000000000000000.webp",
  );
  assert.ok(face.startsWith(a.workspace.draftRoot! + path.sep));
  assert.throws(
    () =>
      studioRenderDirectory(
        a.workspace,
        studioNormalFacesPath,
        rootA,
        previewB,
      ),
    { code: "STUDIO_ASSET_OUTPUT_UNBOUND" },
  );
  assert.throws(
    () =>
      studioOutputDirectory(a.workspace, studioPreviewPath, rootA, previewB),
    { code: "STUDIO_ASSET_OUTPUT_UNBOUND" },
  );
  const foreign = path.join(base, "foreign");
  mkdirSync(foreign);
  const redirected = a.workspace.draftOutputPath(
    "studio/app/produced-faces/redirected",
  );
  mkdirSync(path.dirname(redirected), { recursive: true });
  symlinkSync(
    foreign,
    redirected,
    process.platform === "win32" ? "junction" : "dir",
  );
  assert.throws(
    () =>
      studioRenderDirectory(
        a.workspace,
        studioNormalFacesPath,
        rootA,
        redirected,
      ),
    /PATH_REDIRECT/,
  );
  assert.equal(hash(readFileSync(path.join(previewB, "face.png"))), beforeB);
  assert.deepEqual(
    [
      hash(readFileSync(a.selected)),
      hash(readFileSync(b.selected)),
      hash(readFileSync(store)),
    ],
    originalHashes,
  );
  // Corrupt the chosen byte copy at the same path; intact legacy and draft bytes cannot replace it.
  put(a.selected, b.bytes);
  assert.throws(
    () =>
      studioProductionImage(
        a.workspace,
        art,
        hash(a.bytes),
        path.join(rootA, art),
        id,
      ),
    /CONTENT_HASH/,
  );
  assert.equal(hash(readFileSync(store)), originalHashes[2]);
});
test("package mode is read-only and an existing legacy directory cannot become a draft", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-studio-readonly-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const f = fixture(root, previewPng(1, 1), "packages");
  const legacy = path.join(root, "legacy");
  mkdirSync(legacy);
  assert.throws(
    () => studioOutputDirectory(f.workspace, studioPreviewPath, legacy),
    { code: "STUDIO_ASSET_DRAFT_REQUIRED" },
  );
  assert.throws(() => studioDraftGameFace(f.workspace, root, "x.webp"), {
    code: "STUDIO_ASSET_DRAFT_REQUIRED",
  });
  const before = hash(readFileSync(f.selected));
  assert.equal(
    studioSelectedCrop(f.workspace, "missing", "0".repeat(64)),
    null,
  );
  assert.throws(
    () =>
      studioPreservedUpper(
        f.workspace,
        "maintenance_window_mw-c69",
        "en",
        "data/card-assets/french-card-shells/maintenance-window/art/maintenance_window_mw-c69.png",
      ),
    { code: "STUDIO_ASSET_RENDER_SOURCE_UNBOUND" },
  );
  assert.equal(hash(readFileSync(f.selected)), before);
  const foreign = path.join(root, "foreign-file");
  mkdirSync(foreign);
  symlinkSync(foreign, path.join(root, "redirected"), "junction");
  assert.throws(() => studioLocalTextPath(root, "redirected/manifest.json"), {
    code: "STUDIO_ASSET_PATH_UNBOUND",
  });
});
test("same Studio printing has different actual hash-addressed previews in each selected draft", (t) => {
  const base = mkdtempSync(
    path.join(tmpdir(), "netgrid-studio-preview-isolation-"),
  );
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const source = cardPreviewFixture(t);
  const a = fixture(path.join(base, "a"), previewPng(1, 1), "draft");
  const b = fixture(path.join(base, "b"), previewPng(2, 1), "draft");
  const aDir = studioOutputDirectory(
    a.workspace,
    studioPreviewPath,
    source.directory,
  );
  const bDir = studioOutputDirectory(
    b.workspace,
    studioPreviewPath,
    source.directory,
  );
  const aImage = colorPreview(111),
    bImage = colorPreview(222);
  const writePreview = (directory: string, image: Buffer) => {
    const manifest = {
      ...source.manifest,
      records: source.manifest.records.map((r) => ({
        ...r,
        sha256: hash(image),
      })),
    };
    for (const record of manifest.records)
      put(path.join(directory, record.file), image);
    put(path.join(directory, "manifest.json"), JSON.stringify(manifest));
    return manifest.records[0]!;
  };
  const ra = writePreview(aDir, aImage),
    rb = writePreview(bDir, bImage);
  assert.equal(cardPreviewCatalog(aDir).records[0]!.sha256, hash(aImage));
  assert.equal(cardPreviewCatalog(bDir).records[0]!.sha256, hash(bImage));
  assert.deepEqual(cardPreviewBytes(aDir, ra.id, ra.sha256), aImage);
  assert.deepEqual(cardPreviewBytes(bDir, rb.id, rb.sha256), bImage);
  assert.throws(() => cardPreviewBytes(aDir, rb.id, rb.sha256), {
    code: "CARD_PREVIEW_HASH_MISMATCH",
  });
  // Render failure in A: replace only A's output bytes while manifest still binds original.
  put(path.join(aDir, ra.file), colorPreview(88));
  assert.throws(() => cardPreviewCatalog(aDir), {
    code: "CARD_PREVIEW_HASH_MISMATCH",
  });
  assert.deepEqual(cardPreviewBytes(bDir, rb.id, rb.sha256), bImage);
  assert.deepEqual(
    cardPreviewBytes(
      source.directory,
      source.manifest.records[0]!.id,
      source.manifest.records[0]!.sha256,
    ),
    source.bytes,
  );
  assert.deepEqual(readFileSync(a.selected), a.bytes);
  assert.deepEqual(readFileSync(b.selected), b.bytes);
});
test("selected crop and both MW-C69 source faces retain exact production provenance and bytes", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-studio-crop-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const printingId = "maintenance_window_mw-c69",
    artifactHash = "2".repeat(64);
  const cropPath = `data/card-assets/french-card-shells/maintenance-window/art/${printingId}.png`;
  const cropBytes = previewPng(1, 1),
    enBytes = await encodeFullCardImage(colorPreview(111)),
    deBytes = await encodeFullCardImage(colorPreview(222));
  const full = (locale: string, b: Buffer) =>
    `data/local-assets/card-images/generated-maintenance-window/${printingId}-${locale}-${hash(b).slice(0, 16)}.webp`;
  const enPath = full("en", enBytes),
    dePath = full("de", deBytes);
  const bind = (
    role: string,
    sourcePath: string,
    bytes: Buffer,
    provenance: Record<string, unknown>,
  ) => ({
    printingId,
    role,
    sourcePath,
    logicalPath: sourcePath,
    sha256: hash(bytes),
    byteSize: bytes.length,
    format: sourcePath.endsWith(".png") ? "png" : "webp",
    provenance,
  });
  const rows = [
    bind("art", cropPath, cropBytes, {
      kind: "crop",
      artifactHash,
      source: enPath,
      sourceSHA256: hash(enBytes),
    }),
    bind("crop-source", enPath, enBytes, {
      kind: "crop-source",
      art: cropPath,
      artSHA256: hash(cropBytes),
    }),
    bind("render-source", enPath, enBytes, {
      kind: "preserved-upper-card",
      rule: "preserve-upper-610",
      language: "en",
    }),
    bind("render-source", dePath, deBytes, {
      kind: "preserved-upper-card",
      rule: "preserve-upper-610",
      language: "de",
    }),
  ];
  const basis = "3".repeat(40),
    indexFile = path.join(root, "selected.index.json"),
    target = path.join(root, "output/choice");
  const index = Buffer.from(
    JSON.stringify({
      schemaVersion: "netgrid-card-production-package-index-v1",
      status: "draft-local",
      basisCommit: basis,
      releaseTag: "selected",
      bindings: rows,
    }),
  );
  put(indexFile, index);
  const indexSha = hash(index);
  const selection = path.join(target, "production", indexSha);
  put(path.join(selection, cropPath), cropBytes);
  put(path.join(selection, enPath), enBytes);
  put(path.join(selection, dePath), deBytes);
  writeCardAssetWorkspaceConfig({
    root,
    mode: "draft",
    profile: "full",
    production: { indexFile, indexSha, basis, target },
  });
  const workspace = studioAssetWorkspace(root);
  assert.deepEqual(
    studioSelectedCrop(workspace, printingId, artifactHash)?.image.bytes,
    cropBytes,
  );
  assert.deepEqual(
    studioPreservedUpper(workspace, printingId, "en", cropPath)?.bytes,
    enBytes,
  );
  assert.deepEqual(
    studioPreservedUpper(workspace, printingId, "de", cropPath)?.bytes,
    deBytes,
  );
  const sharp = createRequire(
    new URL("../../../packages/card-images/package.json", import.meta.url),
  )("sharp");
  for (const locale of ["de", "en"])
    assert.equal(
      studioPreservedUpper(
        workspace,
        printingId,
        locale,
        "docs/ui-designsets/maintenance-window-studio/art/new-original.png",
      ),
      null,
    );
  const lower = Buffer.alloc(756 * 1056 * 4, 120),
    upper = Buffer.alloc(756 * 1056 * 4, 180);
  const raw = { width: 756, height: 1056, channels: 4 };
  const before = await encodeFullCardImage(
    await sharp(upper, { raw }).png().toBuffer(),
  );
  const newlyRendered = await sharp(lower, { raw }).png().toBuffer();
  const combined = await studioPreserveUpperPixels(before, newlyRendered);
  const pixels = await sharp(combined).ensureAlpha().raw().toBuffer();
  assert.deepEqual(
    pixels.subarray(0, 756 * 610 * 4),
    upper.subarray(0, 756 * 610 * 4),
  );
  assert.deepEqual(
    pixels.subarray(756 * 610 * 4),
    lower.subarray(756 * 610 * 4),
  );
  put(path.join(selection, enPath), deBytes); // wrong selected source, no fallback to current game art
  assert.throws(
    () => studioSelectedCrop(workspace, printingId, artifactHash),
    /CONTENT_HASH/,
  );
  assert.throws(
    () => studioPreservedUpper(workspace, printingId, "en", cropPath),
    /CONTENT_HASH/,
  );
  assert.deepEqual(
    studioPreservedUpper(workspace, printingId, "de", cropPath)?.bytes,
    deBytes,
  );
});
import {
  prepareProduction,
  verifyProduction,
} from "../src/production-runtime.ts";
import type { AgentInput, WorkerOutput } from "../src/adapter.ts";
import { publishDraftIllustration } from "../src/draft-illustration.ts";
import type { CardProduction } from "../src/production-contract.ts";
test("automatically generated originals are bound only to their own draft and revision", async (t) => {
  const base = mkdtempSync(path.join(tmpdir(), "netgrid-generated-art-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, "own"),
    other = path.join(base, "other");
  const a = fixture(root, previewPng(1, 1), "draft");
  const b = fixture(other, previewPng(2, 1), "draft");
  const revision = "a".repeat(64),
    bytes = previewPng(4, 4);
  const title = { de: "Motiv", en: "Artwork" };
  const asset = {
    id: "new-motif",
    cardId: "card:mw-r17",
    title,
    artifactHash: revision,
    status: "draft",
    file: "new.png",
    sha256: hash(bytes),
    promptFile: "new.prompt.txt",
    brief: "Eigenes Motiv",
  };
  const relative = "docs/ui-designsets/maintenance-window-studio/art";
  const manifest = {
    schemaVersion: "netgrid.set-design-art-assets.v1",
    setId: "maintenance-window",
    assets: [],
  };
  const jobDirectory = path.join(root, "output/job");
  const p = {
    sourceRepository: root,
    jobDirectory,
    workspace: path.join(jobDirectory, "illustration"),
    artifact: {
      artifactId: asset.cardId,
      hash: revision,
      content: {
        kind: "card",
        texts: { de: { title: title.de }, en: { title: title.en } },
      },
    },
  } as unknown as CardProduction;
  const original = {
    ...asset,
    id: "old-motif",
    file: "one.png",
    sha256: hash(a.bytes),
    artifactHash: "0".repeat(64),
    promptFile: "old.prompt.txt",
  };
  put(path.join(root, relative, "old.prompt.txt"), "Original prompt metadata");
  put(
    path.join(root, relative, "manifest.json"),
    JSON.stringify({ ...manifest, assets: [original] }),
  );
  const repository = path.resolve(import.meta.dirname, "../../..");
  p.runtimeRepository = repository;
  const sourceCatalog =
    "docs/architecture/card-rules/card-authoring-sources.json";
  const catalogue = JSON.parse(
    readFileSync(path.join(repository, sourceCatalog), "utf8"),
  );
  for (const file of [
    "AGENTS.md",
    sourceCatalog,
    ...catalogue.documents.map((d: { path: string }) => d.path),
  ])
    put(path.join(root, file), readFileSync(path.join(repository, file)));
  put(
    path.join(root, relative, "type-variants/manifest.json"),
    JSON.stringify(manifest),
  );
  const input = {
    basicDesign: {
      production: { ...p, stage: "illustration" },
      approval: { decisionHash: revision },
      approvedDraft: { hash: revision },
    },
  } as unknown as AgentInput;
  await prepareProduction(input);
  put(
    path.join(p.workspace, relative, "manifest.json"),
    JSON.stringify({ ...manifest, assets: [asset] }),
  );
  put(path.join(p.workspace, relative, asset.file), bytes);
  put(path.join(p.workspace, relative, asset.promptFile), "Originaler Prompt");
  const immutable = [
    hash(readFileSync(a.selected)),
    hash(readFileSync(b.selected)),
    hash(readFileSync(path.join(root, relative, "manifest.json"))),
  ];
  assert.throws(
    () =>
      publishDraftIllustration(
        { ...p, artifact: { ...p.artifact, hash: "b".repeat(64) } },
        asset.id,
      ),
    { code: "PRODUCTION_ART_BINDING" },
  );
  const output = {
    result: {
      proposal: {
        body: JSON.stringify({
          kind: "basic_design_production",
          stage: "illustration",
          approvalHash: revision,
          approvedDraftHash: revision,
          outcome: "complete",
          reason: "Original generated and bound",
          checks: [],
        }),
      },
    },
  } as unknown as WorkerOutput;
  const proof = await verifyProduction(
    input,
    output,
    new AbortController().signal,
    () => {},
  );
  assert.equal(proof.files.length, 4);
  const localArt = a.workspace.draftOutputPath(relative);
  assert.equal(
    artworkCatalog(localArt, { workspace: a.workspace, repository: root })
      .assets.length,
    2,
  );
  const layout = { ...p, workspace: root };
  await prepareProduction({
    basicDesign: { production: { ...layout, stage: "layout" } },
  } as unknown as AgentInput);
  assert.deepEqual(await publishProductionLayout(layout, () => {}), []);
  assert.deepEqual(
    a.workspace.resolveProductionImage({
      sourcePath: relative + "/" + asset.file,
      sha256: asset.sha256,
      role: "art",
    }).bytes,
    bytes,
  );
  assert.deepEqual(
    [
      hash(readFileSync(a.selected)),
      hash(readFileSync(b.selected)),
      hash(readFileSync(path.join(root, relative, "manifest.json"))),
    ],
    immutable,
  );
  const before = readFileSync(
    a.workspace.draftOutputPath(relative + "/manifest.json"),
  );
  put(path.join(p.workspace, relative, asset.file), previewPng(5, 5));
  assert.throws(() => publishDraftIllustration(p, asset.id), {
    code: "ART_HASH_MISMATCH",
  });
  assert.deepEqual(
    readFileSync(a.workspace.draftOutputPath(relative + "/manifest.json")),
    before,
  );
});
