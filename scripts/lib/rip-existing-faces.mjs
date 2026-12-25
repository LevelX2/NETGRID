import { cardAssetRenderAccess } from "./card-asset-render-paths.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile as fsRead } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const setId = "repeat-intrusion-patterns";
const directory = `generated-${setId}`;
const locales = ["de", "en"];
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

export async function verifyExistingRipFaces(
  manifest,
  images,
  readFile = (file) => fsRead(file),
) {
  assert.equal(manifest.schemaVersion, "generated-set-card-images-v1");
  assert.equal(manifest.setId, setId);
  assert.equal(manifest.imageFormat, "full_card");
  assert.ok(Array.isArray(manifest.cards) && manifest.cards.length > 0);
  const ids = new Set(),
    printings = new Set();
  for (const card of manifest.cards) {
    assert.ok(Number.isSafeInteger(card.cardId) && card.cardId > 0);
    assert.match(card.printingId, /^repeat_intrusion_patterns_rip-[cr]\d{3}$/u);
    assert.ok(!ids.has(card.cardId) && !printings.has(card.printingId));
    ids.add(card.cardId);
    printings.add(card.printingId);
    for (const locale of locales) {
      const face = card[locale];
      assert.match(face?.sha256 ?? "", /^[a-f0-9]{64}$/u);
      const file = `${directory}/${card.printingId}-${locale}-${face.sha256.slice(0, 16)}.webp`;
      assert.equal(
        face.file,
        file,
        `RIP_EXISTING_FACE_PATH: ${card.printingId}/${locale}`,
      );
      assert.equal(
        hash(await readFile(path.join(images, file), face, card, locale)),
        face.sha256,
        `RIP_EXISTING_FACE_HASH: ${file}`,
      );
    }
  }
  return ids.size * locales.length;
}

export function assertRipPartialRenderSafe(
  previous,
  sourceHashes,
  artworkBindingsByPrinting,
  records,
) {
  const full = "RIP_FULL_RENDER_REQUIRED";
  for (const key of [
    "renderer",
    "frames",
    "germanStealthLabel",
    "germanOpsLabels",
  ])
    assert.equal(
      previous.sourceHashes?.[key],
      sourceHashes[key],
      `${full}: ${key} changed`,
    );
  assert.ok(
    previous.artworkBindingsByPrinting,
    `${full}: retained artwork provenance is missing`,
  );
  const currentPrintings = new Set(records.map(({ printingId }) => printingId));
  for (const { printingId } of previous.cards) {
    assert.ok(
      currentPrintings.has(printingId),
      `${full}: removed printing ${printingId}`,
    );
    assert.match(
      previous.artworkBindingsByPrinting[printingId] ?? "",
      /^[a-f0-9]{64}$/u,
      `${full}: missing artwork provenance ${printingId}`,
    );
    assert.equal(
      previous.artworkBindingsByPrinting[printingId],
      artworkBindingsByPrinting[printingId],
      `${full}: changed retained artwork ${printingId}`,
    );
  }
}

// Deliberately independent of the renderer, TypeScript, browser and source assets.
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const manifest = JSON.parse(
    await fsRead(
      path.join(root, "data/card-assets", setId, "cards.images.json"),
      "utf8",
    ),
  );
  const access = cardAssetRenderAccess(root);
  const count = await verifyExistingRipFaces(
    manifest,
    path.join(root, "data/local-assets/card-images"),
    (file, face, card, locale) =>
      access.readGame(
        file,
        face.sha256,
        face.byteSize,
        card.printingId,
        locale,
      ),
  );
  console.log(
    `RIP_EXISTING_CARD_BYTES_VERIFIED ${count}; source freshness and font are not verified.`,
  );
}
