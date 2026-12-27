import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  readCardAssetWorkspace,
  writeCardAssetWorkspaceConfig,
  workspaceConfigPath,
} from "./card-asset-workspace.mjs";
import { packageCardAssets, bindingsSchema } from "../package-card-assets.mjs";
import { productionBindingsSchema } from "./card-production-bindings.mjs";
import { resolveSelection, syncCardAssets } from "../sync-card-assets.mjs";
import { cardAssetRenderAccess } from "./card-asset-render-paths.mjs";
const sharp = createRequire(
  new URL("../../packages/card-images/package.json", import.meta.url),
)("sharp");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const basis = "a".repeat(40);
const put = (p, bytes) => {
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, bytes);
};
const game = async (color) =>
  sharp({
    create: { width: 756, height: 1056, channels: 3, background: color },
  })
    .webp()
    .toBuffer();
const png = async (color) =>
  sharp({ create: { width: 12, height: 10, channels: 3, background: color } })
    .png()
    .toBuffer();
function fixture(t) {
  const parent = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-workspace-assets-"),
  );
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const store = path.join(parent, "store"),
    packages = path.join(parent, "packages");
  function workspace(name) {
    const root = path.join(parent, name);
    mkdirSync(root);
    return root;
  }
  async function pack(root, kind, tag, bindings) {
    const target = path.join(root, "output", "selection");
    const result = await packageCardAssets({
      root,
      basis,
      tag: "draft-" + tag,
      out: packages,
      kind,
      inventory: {
        schemaVersion:
          kind === "game" ? bindingsSchema : productionBindingsSchema,
        bindings,
        issues: [],
      },
      readAsset: (r, b) => readFileSync(path.join(r, b.sourcePath)),
    });
    const config = {
      indexFile: result.indexFile,
      indexSha: sha(readFileSync(result.indexFile)),
      basis,
      target,
    };
    const selection = resolveSelection({ ...config, kind, current: bindings });
    const proof = await syncCardAssets({
      root,
      store,
      target,
      packages,
      selection,
    });
    return { config, proof, result };
  }
  return { parent, store, packages, workspace, pack };
}
async function gameBindings(root, color) {
  const bytes = await game(color),
    digest = sha(bytes);
  const rows = ["de", "en", "fr"].map((language) => {
    const logicalPath =
      language === "de"
        ? "de/rendered/full/alpha.webp"
        : "generated-synthetic/alpha-" +
          language +
          "-" +
          digest.slice(0, 16) +
          ".webp";
    const sourcePath =
      language === "de"
        ? "data/card-assets/localized/" + logicalPath
        : "data/local-assets/card-images/" + logicalPath;
    put(path.join(root, sourcePath), bytes);
    return {
      catalogCardId: 1,
      printingId: "alpha",
      language,
      family: "synthetic",
      logicalPath,
      sourcePath,
      sha256: digest,
      byteSize: bytes.length,
    };
  });
  return { rows, bytes };
}
async function productionBinding(root, color) {
  const bytes = await png(color),
    sourcePath = "data/card-assets/runner-programs/art/alpha.png";
  put(path.join(root, sourcePath), bytes);
  return {
    bytes,
    row: {
      printingId: "alpha",
      role: "art",
      sourcePath,
      logicalPath: sourcePath,
      format: "png",
      byteSize: bytes.length,
      sha256: sha(bytes),
      width: 12,
      height: 10,
      provenance: {
        kind: "native",
        manifest: "data/card-assets/runner-programs/art/manifest.json",
      },
    },
  };
}

test("6a: separate worktrees bind exact game versions; package path works without Git assets or production index", async (t) => {
  const f = fixture(t),
    a = f.workspace("a"),
    b = f.workspace("b");
  assert.equal(readCardAssetWorkspace({ root: a }).mode, "packages");
  const x = await gameBindings(a, "red"),
    y = await gameBindings(b, "blue");
  // A stale local WebP cannot satisfy an unconfigured checkout.
  assert.throws(
    () => readCardAssetWorkspace({ root: a }).resolveGameImage(x.rows[0]),
    /SELECTION_MISSING/,
  );
  const ax = await f.pack(a, "game", "a", x.rows),
    by = await f.pack(b, "game", "b", y.rows);
  writeCardAssetWorkspaceConfig({
    root: a,
    mode: "packages",
    profile: "web",
    game: ax.config,
  });
  writeCardAssetWorkspaceConfig({
    root: b,
    mode: "packages",
    profile: "web",
    game: by.config,
  });
  for (const [root, rows] of [
    [a, x.rows],
    [b, y.rows],
  ])
    for (const row of rows) rmSync(path.join(root, row.sourcePath));
  const wa = readCardAssetWorkspace({ root: a }),
    wb = readCardAssetWorkspace({ root: b });
  assert.notEqual(wa.gameVersion, wb.gameVersion);
  assert.deepEqual(wa.resolveGameImage(x.rows[0]).bytes, x.bytes);
  assert.deepEqual(wb.resolveGameImage(y.rows[0]).bytes, y.bytes);
  assert.throws(() => wa.resolveGameImage(y.rows[0]), /BINDING_MISMATCH/);
  assert.throws(
    () =>
      wa.resolveProductionImage({
        sourcePath: "data/card-assets/runner-programs/art/alpha.png",
        sha256: "f".repeat(64),
      }),
    /SELECTION_MISSING/,
  );
  put(path.join(a, x.rows[0].sourcePath), x.bytes); // tempting old Git copy
  rmSync(path.join(ax.proof.consumer, x.rows[0].logicalPath));
  assert.throws(() => wa.resolveGameImage(x.rows[0]), /FILE_MISSING/);
  assert.deepEqual(wb.resolveGameImage(y.rows[0]).bytes, y.bytes);
});

test("6a: draft explicitly selects changed matching hash; never falls back to stale package, old Git, another workspace or redirected output", async (t) => {
  const f = fixture(t),
    root = f.workspace("draft"),
    other = f.workspace("other"),
    original = await gameBindings(root, "red"),
    art = await productionBinding(root, "green");
  const g = await f.pack(root, "game", "draft-game", original.rows),
    p = await f.pack(root, "production", "draft-production", [art.row]);
  writeCardAssetWorkspaceConfig({
    root,
    mode: "draft",
    profile: "full",
    game: g.config,
    production: p.config,
  });
  const w = readCardAssetWorkspace({ root });
  assert.ok(w.hasProductionBinding(art.row));
  assert.deepEqual(
    w.productionBindingsFor("alpha", "art").map((b) => b.sha256),
    [art.row.sha256],
  );
  assert.deepEqual(w.resolveProductionImage(art.row).bytes, art.bytes);
  assert.deepEqual(w.resolveGameImage(original.rows[0]).bytes, original.bytes);
  const replacement = await game("purple"),
    request = {
      ...original.rows[0],
      sha256: sha(replacement),
      byteSize: replacement.length,
    };
  put(path.join(root, request.sourcePath), replacement);
  assert.throws(() => w.resolveGameImage(request), /FILE_MISSING/);
  const draft = w.draftOutputPath(request.sourcePath);
  put(draft, replacement);
  assert.deepEqual(w.resolveGameImage(request).bytes, replacement);
  assert.deepEqual(w.resolveGameImage(original.rows[0]).bytes, original.bytes);
  assert.equal(
    sha(readFileSync(path.join(g.proof.consumer, request.logicalPath))),
    original.rows[0].sha256,
  );
  assert.equal(
    sha(readFileSync(path.join(f.store, "sha256", original.rows[0].sha256))),
    original.rows[0].sha256,
  );
  const corrupt = Buffer.from(replacement);
  corrupt[25] ^= 1;
  put(draft, corrupt);
  assert.throws(() => w.resolveGameImage(request), /DRAFT_HASH/);
  assert.throws(() => w.draftOutputPath("../escape.webp"), /DRAFT_PATH/);
  assert.throws(
    () => w.resolveGameImage({ ...request, logicalPath: "../escape.webp" }),
    /GAME_PATH|DRAFT_EDITION_BINDING/,
  );
  if (process.platform !== "win32") {
    rmSync(draft);
    const foreign = path.join(other, "foreign.webp");
    mkdirSync(foreign);
    symlinkSync(foreign, draft, "junction");
    assert.throws(() => w.resolveGameImage(request), /PATH_REDIRECT/);
  }
  // Config copied to another workspace cannot authorize its inherited target.
  put(
    path.join(other, workspaceConfigPath),
    readFileSync(path.join(root, workspaceConfigPath)),
  );
  assert.throws(() => readCardAssetWorkspace({ root: other }), /CONFIG/);
});

test("6a: wrong index integrity, wrong type, absent selection and pure logic profiles fail closed without image request", async (t) => {
  const f = fixture(t),
    root = f.workspace("logic");
  for (const profile of ["standard", "ai"]) {
    writeCardAssetWorkspaceConfig({ root, mode: "packages", profile });
    const w = readCardAssetWorkspace({ root });
    assert.equal(w.profile, profile);
    assert.throws(
      () =>
        w.resolveGameImage({
          logicalPath: "de/rendered/full/alpha.webp",
          sha256: "f".repeat(64),
          byteSize: 1,
        }),
      /SELECTION_MISSING/,
    );
    assert.throws(
      () => cardAssetRenderAccess(root, { write: true }),
      /DRAFT_REQUIRED/,
    );
  }
  const x = await gameBindings(root, "orange"),
    g = await f.pack(root, "game", "wrong-index", x.rows);
  writeCardAssetWorkspaceConfig({
    root,
    mode: "packages",
    profile: "web",
    game: { ...g.config, indexSha: "0".repeat(64) },
  });
  assert.throws(
    () => readCardAssetWorkspace({ root }).resolveGameImage(x.rows[0]),
    /INDEX_HASH/,
  );
  const rules = (mode) =>
    execFileSync(
      process.execPath,
      [
        path.resolve(import.meta.dirname, "../netgrid-worktree.mjs"),
        "rules",
        mode,
        "packages",
      ],
      { encoding: "utf8" },
    );
  assert.match(rules("standard"), /!\/data\/local-assets/);
  assert.match(rules("ai"), /!\/data\/local-assets/);
  assert.match(
    rules("web"),
    /!\/data\/local-assets\/card-images\/generated-\*/,
  );
  assert.match(rules("full"), /!\/data\/card-assets\/localized\/de\/art/);
  assert.match(rules("full"), /\/data\/card-assets\/set-covers\/art/);
});

test("6c: checked original to local synthetic preview and game face, activation/prune/failure never touch other workspace or selected content", async (t) => {
  const { activateCardImageManifests } =
    await import("../activate-card-image-manifests.mjs");
  const { pruneCardImageDerivatives } =
    await import("../prune-card-image-derivatives.mjs");
  const f = fixture(t),
    a = f.workspace("production-a"),
    b = f.workspace("production-b");
  const full = async (color) =>
    sharp({
      create: { width: 756, height: 1056, channels: 3, background: color },
    })
      .webp({ lossless: true })
      .toBuffer();
  const setup = async (root, color, tag) => {
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    put(path.join(root, ".gitignore"), "output/\n");
    const bytes = await full(color),
      digest = sha(bytes),
      art = await productionBinding(root, color);
    const rows = ["de", "en", "fr"].map((language) => {
      const logicalPath =
        language === "de"
          ? "de/rendered/full/alpha.webp"
          : "generated-synthetic/alpha-" +
            language +
            "-" +
            digest.slice(0, 16) +
            ".webp";
      const sourcePath =
        language === "de"
          ? "data/card-assets/localized/" + logicalPath
          : "data/local-assets/card-images/" + logicalPath;
      put(path.join(root, sourcePath), bytes);
      return {
        catalogCardId: 1,
        printingId: "alpha",
        language,
        family: "synthetic",
        logicalPath,
        sourcePath,
        sha256: digest,
        byteSize: bytes.length,
      };
    });
    const data = {
      schemaVersion: "generated-card-images-v1",
      status: "complete",
      imageFormat: "full_card",
      assetDirectory: "generated-synthetic",
      cards: [
        {
          cardId: 1,
          printingId: "alpha",
          title: { en: "Alpha", fr: "Alpha" },
          ...Object.fromEntries(
            rows
              .filter((r) => r.language !== "de")
              .map((r) => [
                r.language,
                { file: r.logicalPath, sha256: r.sha256, byteSize: r.byteSize },
              ]),
          ),
        },
      ],
    };
    const json = (p, v) => put(path.join(root, p), JSON.stringify(v));
    json("scripts/card-image-manifests.json", {
      families: [
        {
          id: "synthetic",
          exportName: "syntheticCardImageData",
          schemaVersion: data.schemaVersion,
          cardCount: 1,
          languages: ["en", "fr"],
        },
      ],
    });
    json("scripts/release-product-boundary.json", {
      classifications: [
        {
          id: "product_optional",
          patterns: ["data/card-assets/**", "data/local-assets/card-images/**"],
        },
      ],
    });
    json("data/card-assets/localized/de/cards.de.json", {
      cards: [
        {
          cardId: 1,
          printingId: "alpha",
          displayOnly: true,
          localizedTitle: "Alpha",
          rendered: {
            full: "rendered/full/alpha.webp",
            fullSha256: digest,
            fullByteSize: bytes.length,
          },
        },
      ],
    });
    const manifest = "data/card-assets/synthetic/cards.images.json";
    json(manifest, data);
    put(
      path.join(root, "packages/runtime-data/src/display-assets.ts"),
      "// old\n",
    );
    writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
    await activateCardImageManifests({ root });
    const g = await f.pack(root, "game", tag + "-game", rows),
      p = await f.pack(root, "production", tag + "-art", [art.row]);
    writeCardAssetWorkspaceConfig({
      root,
      mode: "draft",
      profile: "full",
      game: g.config,
      production: p.config,
    });
    for (const row of rows) rmSync(path.join(root, row.sourcePath));
    rmSync(path.join(root, art.row.sourcePath));
    await activateCardImageManifests({ root, check: true });
    return { root, art, rows, g, p, data, manifest, json };
  };
  const x = await setup(a, "red", "production-a"),
    y = await setup(b, "blue", "production-b");
  const browser = "data/card-assets/browser-display-assets.json";
  const protectedPaths = [
    path.join(b, browser),
    ...y.rows.map((row) => path.join(y.g.proof.consumer, row.logicalPath)),
    path.join(y.p.proof.consumer, y.art.row.sourcePath),
    ...x.rows.map((row) => path.join(x.g.proof.consumer, row.logicalPath)),
    path.join(x.p.proof.consumer, x.art.row.sourcePath),
    ...new Set(
      [...x.rows, ...y.rows, x.art.row, y.art.row].map((row) =>
        path.join(f.store, "sha256", row.sha256),
      ),
    ),
  ];
  const before = protectedPaths.map((p) => sha(readFileSync(p)));
  const access = cardAssetRenderAccess(a, { write: true });
  const source = await access.readArt(
    path.join(a, x.art.row.sourcePath),
    x.art.row.sha256,
    x.art.row.byteSize,
    "alpha",
    "art",
  );
  assert.deepEqual(source, x.art.bytes);
  // Real image encoding on an explicitly selected checked source using a
  // deliberately small synthetic production adapter, not the native card UI.
  const rendered = await sharp(source)
    .resize(756, 1056)
    .webp({ lossless: true })
    .toBuffer();
  // ensure a different edition using an actual different pixel operation
  const draftBytes = await sharp(rendered)
    .modulate({ brightness: 0.6 })
    .webp({ lossless: true })
    .toBuffer();
  const draftHash = sha(draftBytes);
  assert.notEqual(draftHash, x.rows[0].sha256);
  const preview = access.output(
    "docs/ui-designsets/synthetic-preview/alpha.webp",
  );
  put(preview, draftBytes);
  const logical =
    "generated-synthetic/alpha-en-" + draftHash.slice(0, 16) + ".webp";
  const gamePath = "data/local-assets/card-images/" + logical;
  const draft = access.output(gamePath);
  put(draft, draftBytes);
  x.data.cards[0].en = {
    file: logical,
    sha256: draftHash,
    byteSize: draftBytes.length,
  };
  x.json(x.manifest, x.data);
  await activateCardImageManifests({ root: a });
  assert.deepEqual(
    access.workspace.resolveGameImage({
      logicalPath: logical,
      printingId: "alpha",
      language: "en",
      sha256: draftHash,
      byteSize: draftBytes.length,
    }).bytes,
    readFileSync(preview),
  );
  const live = readFileSync(path.join(a, browser));
  const retired = access.output(
    "data/local-assets/card-images/generated-synthetic/alpha-en-0123456789abcdef.webp",
  );
  put(retired, Buffer.from("synthetic retired derivative"));
  const pruning = await pruneCardImageDerivatives({
    root: a,
    write: true,
    familyIds: ["synthetic"],
  });
  assert.equal(pruning.images, 1);
  assert.ok(!existsSync(retired));
  assert.ok(existsSync(draft));
  assert.ok(existsSync(preview));
  const bad = Buffer.from(draftBytes);
  bad[30] ^= 1;
  put(draft, bad);
  await assert.rejects(activateCardImageManifests({ root: a }), /DRAFT_HASH/);
  assert.deepEqual(readFileSync(path.join(a, browser)), live);
  assert.deepEqual(
    protectedPaths.map((p) => sha(readFileSync(p))),
    before,
  );
  await activateCardImageManifests({ root: b, check: true });
});

test("6a: actual configure CLI verifies current text bindings and selection before atomically replacing worktree config", async (t) => {
  const { browserDisplayAssetsSource } =
    await import("./browser-display-assets.mjs");
  const f = fixture(t),
    root = f.workspace("cli"),
    x = await gameBindings(root, "cyan");
  const localized = {
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        displayOnly: true,
        localizedTitle: "Alpha",
        rendered: {
          full: "rendered/full/alpha.webp",
          fullSha256: x.rows[0].sha256,
          fullByteSize: x.rows[0].byteSize,
        },
      },
    ],
  };
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-synthetic",
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        title: { en: "Alpha", fr: "Alfa" },
        ...Object.fromEntries(
          x.rows
            .filter((b) => b.language !== "de")
            .map((b) => [
              b.language,
              { file: b.logicalPath, sha256: b.sha256, byteSize: b.byteSize },
            ]),
        ),
      },
    ],
  };
  const json = (p, v) => put(path.join(root, p), JSON.stringify(v));
  json("package.json", { type: "module" });
  json("scripts/card-image-manifests.json", {
    families: [
      {
        id: "synthetic",
        exportName: "syntheticCardImageData",
        schemaVersion: family.schemaVersion,
        cardCount: 1,
        languages: ["en", "fr"],
      },
    ],
    systemIdentities: [],
  });
  json("data/card-assets/localized/de/cards.de.json", localized);
  json("data/card-assets/synthetic/cards.images.json", family);
  json("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        paths: [
          "data/card-assets/synthetic/cards.images.json",
          ...x.rows.map((r) => r.sourcePath),
        ],
      },
    ],
  });
  put(
    path.join(root, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: family.assetDirectory, data: family },
      ],
      systemIdentities: [],
    }),
  );
  put(
    path.join(root, "packages/catalog/src/index.ts"),
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"alpha",setId:"synthetic",type:"program"}});\n',
  );
  const g = await f.pack(root, "game", "cli-game", x.rows);
  for (const r of x.rows) rmSync(path.join(root, r.sourcePath));
  const command = path.resolve(
    import.meta.dirname,
    "../card-asset-workspace.mjs",
  );
  const args = [
    "configure",
    "--root",
    root,
    "--mode",
    "packages",
    "--profile",
    "web",
    "--basis",
    basis,
    "--store",
    f.store,
    "--target",
    g.config.target,
    "--game-index",
    g.config.indexFile,
    "--game-index-sha256",
  ];
  assert.equal(
    JSON.parse(
      execFileSync(process.execPath, [command, ...args, g.config.indexSha], {
        encoding: "utf8",
      }),
    ).gameVersion,
    g.config.indexSha,
  );
  const old = readFileSync(path.join(root, workspaceConfigPath));
  assert.throws(() =>
    execFileSync(process.execPath, [command, ...args, "0".repeat(64)], {
      stdio: "pipe",
    }),
  );
  assert.deepEqual(readFileSync(path.join(root, workspaceConfigPath)), old);
  assert.deepEqual(
    readCardAssetWorkspace({ root }).resolveGameImage(x.rows[0]).bytes,
    x.bytes,
  );
});
