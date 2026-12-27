import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { publishProductionImageManifest } from "../src/production-runtime.ts";
import { encodeFullCardImage } from "../../../packages/card-images/src/full-card-encoding.ts";

const configuration = "scripts/card-image-manifests.json";
const manifestFile = "data/card-assets/maintenance-window/cards.images.json";
const imports = "packages/runtime-data/src/display-assets.ts";
function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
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
const webp = await encodeFullCardImage(png);
const changedPixels = Buffer.alloc((756 * 4 + 1) * 1056);
changedPixels[1] = 255;
changedPixels[4] = 255;
const changedWebp = await encodeFullCardImage(
  Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(changedPixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);

for (const mode of ["grow", "replace", "missing-image", "wrong-count"] as const)
  test(`Kartenbildveröffentlichung verwendet die gemeinsame Aktivierung und erhält andere Familien: ${mode}`, async (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-images-"));
    const { writeCardAssetWorkspaceConfig } =
      await import("../../../scripts/lib/card-asset-workspace.mjs");
    writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const put = (file: string, body: string | Buffer) => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), body);
    };
    const json = (file: string, data: unknown) =>
      put(file, JSON.stringify(data));
    const read = (file: string) =>
      JSON.parse(readFileSync(path.join(root, file), "utf8"));
    for (const script of [
      "activate-card-image-manifests.mjs",
      "lib/browser-display-assets.mjs",
      "lib/card-asset-render-paths.mjs",
      "lib/card-asset-workspace.mjs",
      "lib/card-asset-publication-contract.mjs",
      "check-release-product-boundary.mjs",
    ])
      put(
        "scripts/" + script,
        readFileSync(
          new URL("../../../scripts/" + script, import.meta.url),
          "utf8",
        ).replace(
          "../packages/card-images/src/full-card-encoding.ts",
          new URL(
            "../../../packages/card-images/src/full-card-encoding.ts",
            import.meta.url,
          ).href,
        ),
      );
    put(
      "packages/card-images/src/full-card-encoding.ts",
      readFileSync(
        new URL(
          "../../../packages/card-images/src/full-card-encoding.ts",
          import.meta.url,
        ),
      ),
    );
    const card = (family: string, id: number, bytes = webp) => {
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const printingId = `${family}_${id}`;
      const face = (language: string) => {
        const file = `generated-${family}/${printingId}-${language}-${sha256.slice(0, 16)}.webp`;
        put(`data/local-assets/card-images/${file}`, bytes);
        return { file, sha256 };
      };
      return {
        cardId: id,
        printingId,
        title: { de: "Karte", en: "Card" },
        de: face("de"),
        en: face("en"),
      };
    };
    const previous = {
      schemaVersion: "generated-set-card-images-v1",
      setId: "maintenance-window",
      imageFormat: "full_card",
      cards: [card("maintenance-window", 1)],
    };
    const other = {
      id: "existing",
      exportName: "existingCardImageData",
      schemaVersion: "generated-card-images-v1",
      cardCount: 1,
      languages: ["de", "en"],
    };
    json(manifestFile, previous);
    json("data/card-assets/existing/cards.images.json", {
      schemaVersion: other.schemaVersion,
      status: "complete",
      imageFormat: "full_card",
      assetDirectory: "generated-existing",
      cards: [card("existing", 2)],
    });
    json(configuration, {
      families: [
        {
          id: "maintenance-window",
          exportName: "maintenanceWindowCardImageData",
          schemaVersion: previous.schemaVersion,
          cardCount: mode === "wrong-count" ? 5 : 1,
          languages: ["de", "en"],
        },
        other,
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
    json("data/card-assets/localized/de/cards.de.json", { cards: [] });
    put(imports, "// Existing live imports\n");
    const added = card(
      "maintenance-window",
      mode === "replace" ? 1 : 3,
      changedWebp,
    );
    assert.notEqual(added.de.sha256, previous.cards[0]!.de.sha256);
    const otherManifest = readFileSync(
      path.join(root, "data/card-assets/existing/cards.images.json"),
    );
    const next = {
      ...previous,
      cards: mode === "replace" ? [added] : [...previous.cards, added],
    };
    if (mode === "missing-image")
      unlinkSync(
        path.join(root, "data/local-assets/card-images", added.de.file),
      );
    const before = readFileSync(path.join(root, configuration), "utf8");
    let assertions = 0;
    const publish = () =>
      publishProductionImageManifest(root, next, () => {
        assertions++;
      });
    if (mode === "wrong-count") {
      await assert.rejects(publish, {
        code: "PRODUCTION_IMAGE_FAMILY_CHANGED",
      });
      assert.equal(
        readFileSync(path.join(root, configuration), "utf8"),
        before,
      );
      assert.deepEqual(read(manifestFile), previous);
    } else if (mode === "missing-image") {
      await assert.rejects(publish, { code: "CARD_IMAGE_FILE_UNAVAILABLE" });
      assert.equal(
        readFileSync(path.join(root, imports), "utf8"),
        "// Existing live imports\n",
      );
    } else {
      await publish();
      assert.equal(assertions, 2);
      for (const language of ["de", "en"] as const) {
        const image = readFileSync(
          path.join(
            root,
            "data/local-assets/card-images",
            added[language].file,
          ),
        );
        assert.deepEqual(image, changedWebp);
        assert.equal(
          createHash("sha256").update(image).digest("hex"),
          added[language].sha256,
        );
      }
      assert.deepEqual(read(manifestFile), next);
      assert.equal(
        read(configuration).families[0].cardCount,
        next.cards.length,
      );
      assert.match(
        readFileSync(path.join(root, imports), "utf8"),
        /Generated by scripts\/activate-card-image-manifests/,
      );
    }
    assert.deepEqual(read(configuration).families[1], other);
    assert.deepEqual(
      readFileSync(
        path.join(root, "data/card-assets/existing/cards.images.json"),
      ),
      otherManifest,
    );
  });

test("selected draft activation changes only its own manifest and rendered images, including failed production", async (t) => {
  const { writeCardAssetWorkspaceConfig, readCardAssetWorkspace } =
    await import("../../../scripts/lib/card-asset-workspace.mjs");
  const base = mkdtempSync(path.join(tmpdir(), "netgrid-production-draft-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
  const put = (root: string, file: string, bytes: Buffer | string) => {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    return target;
  };
  const card = (bytes: Buffer) => {
    const sha256 = hash(bytes),
      printingId = "maintenance-window_1";
    const face = (language: string) => ({
      file: `generated-maintenance-window/${printingId}-${language}-${sha256.slice(0, 16)}.webp`,
      sha256,
      byteSize: bytes.length,
    });
    return {
      cardId: 1,
      printingId,
      title: { de: "Karte", en: "Card" },
      de: face("de"),
      en: face("en"),
    };
  };
  const manifest = (bytes: Buffer) => ({
    schemaVersion: "generated-set-card-images-v1",
    setId: "maintenance-window",
    imageFormat: "full_card",
    cards: [card(bytes)],
  });
  const make = (root: string, bytes: Buffer) => {
    const source = manifest(bytes);
    put(root, manifestFile, JSON.stringify(source));
    put(
      root,
      configuration,
      JSON.stringify({
        families: [
          {
            id: "maintenance-window",
            exportName: "maintenanceWindowCardImageData",
            schemaVersion: source.schemaVersion,
            cardCount: 1,
            languages: ["de", "en"],
          },
        ],
      }),
    );
    put(
      root,
      "scripts/release-product-boundary.json",
      JSON.stringify({
        classifications: [
          {
            id: "product_optional",
            patterns: [
              "data/card-assets/**",
              "data/local-assets/card-images/**",
            ],
          },
        ],
      }),
    );
    put(
      root,
      "data/card-assets/localized/de/cards.de.json",
      JSON.stringify({ cards: [] }),
    );
    put(root, imports, "// test baseline\n");
    for (const script of [
      "activate-card-image-manifests.mjs",
      "lib/browser-display-assets.mjs",
      "lib/card-asset-render-paths.mjs",
      "lib/card-asset-workspace.mjs",
      "lib/card-asset-publication-contract.mjs",
      "check-release-product-boundary.mjs",
    ])
      put(
        root,
        "scripts/" + script,
        readFileSync(
          new URL("../../../scripts/" + script, import.meta.url),
          "utf8",
        ).replace(
          "../packages/card-images/src/full-card-encoding.ts",
          new URL(
            "../../../packages/card-images/src/full-card-encoding.ts",
            import.meta.url,
          ).href,
        ),
      );
    put(
      root,
      "packages/card-images/src/full-card-encoding.ts",
      readFileSync(
        new URL(
          "../../../packages/card-images/src/full-card-encoding.ts",
          import.meta.url,
        ),
      ),
    );
    const entry = source.cards[0]!,
      basis = "4".repeat(40);
    const bindings = (["de", "en"] as const).map((language) => ({
      printingId: entry.printingId,
      language,
      logicalPath: entry[language].file,
      sourcePath: "data/local-assets/card-images/" + entry[language].file,
      sha256: entry[language].sha256,
      byteSize: entry[language].byteSize,
    }));
    const index = Buffer.from(
      JSON.stringify({
        schemaVersion: "netgrid-card-asset-package-index-v1",
        status: "draft-local",
        basisCommit: basis,
        releaseTag: "selected",
        bindings,
      }),
    );
    const indexFile = put(root, "selected.index.json", index),
      indexSha = hash(index),
      target = path.join(root, "output/choice");
    const selected = bindings.map((binding) =>
      put(root, `output/choice/game/${indexSha}/${binding.logicalPath}`, bytes),
    );
    // Deliberately keep intact old image files, to catch accidental Git fallback.
    const legacy = bindings.map((binding) =>
      put(root, binding.sourcePath, bytes),
    );
    writeCardAssetWorkspaceConfig({
      root,
      mode: "draft",
      profile: "full",
      game: { indexFile, indexSha, basis, target },
    });
    return {
      root,
      selected,
      legacy,
      workspace: readCardAssetWorkspace({ root }),
    };
  };
  const a = make(path.join(base, "a"), webp),
    b = make(path.join(base, "b"), changedWebp);
  const store = put(base, "common-store/old.asset", webp),
    source = put(base, "production-source/original.png", png);
  const invariant = [
    ...a.selected,
    ...a.legacy,
    ...b.selected,
    ...b.legacy,
    store,
    source,
    path.join(b.root, manifestFile),
    path.join(b.root, configuration),
    path.join(b.root, imports),
  ];
  const before = invariant.map((file) => hash(readFileSync(file)));
  const next = manifest(changedWebp);
  for (const locale of ["de", "en"] as const)
    writeFileSync(
      (() => {
        const file = a.workspace.draftOutputPath(
          "data/local-assets/card-images/" + next.cards[0]![locale].file,
        );
        mkdirSync(path.dirname(file), { recursive: true });
        return file;
      })(),
      changedWebp,
      { flag: "wx" },
    );
  await publishProductionImageManifest(a.root, next, () => {});
  assert.deepEqual(
    JSON.parse(readFileSync(path.join(a.root, manifestFile), "utf8")),
    next,
  );
  assert.match(
    readFileSync(path.join(a.root, imports), "utf8"),
    /Generated by scripts\/activate-card-image-manifests/,
  );
  const localManifest = readFileSync(path.join(a.root, manifestFile)),
    localConfig = readFileSync(path.join(a.root, configuration));
  const browserIndex = readFileSync(
    path.join(a.root, "data/card-assets/browser-display-assets.json"),
  );
  assert.deepEqual(
    invariant.map((file) => hash(readFileSync(file))),
    before,
  );
  const missing = structuredClone(next);
  missing.cards[0]!.de.sha256 = "a".repeat(64);
  missing.cards[0]!.de.file = `generated-maintenance-window/${missing.cards[0]!.printingId}-de-${"a".repeat(16)}.webp`;
  await assert.rejects(
    () => publishProductionImageManifest(a.root, missing, () => {}),
    /FILE_MISSING/,
  );
  assert.deepEqual(
    readFileSync(path.join(a.root, manifestFile)),
    localManifest,
  );
  assert.deepEqual(readFileSync(path.join(a.root, configuration)), localConfig);
  assert.deepEqual(
    readFileSync(
      path.join(a.root, "data/card-assets/browser-display-assets.json"),
    ),
    browserIndex,
  );
  assert.deepEqual(
    invariant.map((file) => hash(readFileSync(file))),
    before,
  );
});
