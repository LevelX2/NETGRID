import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import path from "node:path";
import { assertRipPartialRenderSafe, verifyExistingRipFaces } from "./rip-existing-faces.mjs";

const printingId = "repeat_intrusion_patterns_rip-c002";
const directory = "generated-repeat-intrusion-patterns";
const faces = Object.fromEntries(["de", "en"].map(locale => {
  const bytes = Buffer.from(locale);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return [locale, { file: `${directory}/${printingId}-${locale}-${sha256.slice(0, 16)}.webp`, sha256 }];
}));
const manifest = {
  schemaVersion: "generated-set-card-images-v1",
  setId: "repeat-intrusion-patterns",
  imageFormat: "full_card",
  cards: [{ cardId: 1102, printingId, ...faces }],
};
const read = async file => Buffer.from(file.includes("-de-") ? "de" : "en");

test("verifies retained faces without supplying any typography, art or live sources", async () => {
  const paths = [];
  const verified = await verifyExistingRipFaces(
    manifest,
    "/path",
    async (file) => {
      paths.push(file);
      return read(file);
    },
  );
  assert.deepEqual(
    [verified, paths.sort()],
    [
      2,
      [
        path.join("/path", faces.de.file),
        path.join("/path", faces.en.file),
      ].sort(),
    ],
  );
  await assert.rejects(verifyExistingRipFaces(manifest, "/path", async () => Buffer.from("changed")), /RIP_EXISTING_FACE_HASH/u);
  const copy = structuredClone(manifest);
  copy.cards[0].de.file = "../other.webp";
  await assert.rejects(verifyExistingRipFaces(copy, "/path", read), /RIP_EXISTING_FACE_PATH/u);
});
test("partial rendering only retains a known, unchanged source hash and layout", () => {
  const sourceHashes = { renderer: "r", frames: "f", germanStealthLabel: "s", germanOpsLabels: "ops" };
  const artwork = { [printingId]: "a".repeat(64), "repeat_intrusion_patterns_rip-r001": "c".repeat(64) };
  const previous = { ...manifest, sourceHashes, artworkBindingsByPrinting: { [printingId]: artwork[printingId] } };
  assert.doesNotThrow(() => assertRipPartialRenderSafe(previous, sourceHashes, artwork, manifest.cards));
  assert.throws(() => assertRipPartialRenderSafe({ ...manifest, sourceHashes }, sourceHashes, artwork, manifest.cards), /RIP_FULL_RENDER_REQUIRED: retained artwork provenance is missing/u);
  assert.throws(() => assertRipPartialRenderSafe(previous, sourceHashes, { ...artwork, [printingId]: "b".repeat(64) }, manifest.cards), /RIP_FULL_RENDER_REQUIRED: changed retained artwork/u);
  assert.throws(() => assertRipPartialRenderSafe(previous, { ...sourceHashes, germanOpsLabels: "other" }, artwork, manifest.cards), /RIP_FULL_RENDER_REQUIRED: germanOpsLabels changed/u);
  assert.throws(() => assertRipPartialRenderSafe(previous, { ...sourceHashes, renderer: "other" }, artwork, manifest.cards), /RIP_FULL_RENDER_REQUIRED: renderer changed/u);
  assert.throws(() => assertRipPartialRenderSafe(previous, sourceHashes, artwork, []), /RIP_FULL_RENDER_REQUIRED: removed printing/u);
});
