import assert from "node:assert/strict";
import test from "node:test";
import { currentGalleryPaths } from "./card-gallery-images.mjs";

const source =
  "data/local-assets/card-images/generated-runner-programs/card_123";
const de = source + "-de-1111111111111111.webp";
const en = source + "-en-2222222222222222.webp";
const previous = source + "-de-3333333333333333.webp";

test("gallery follows the current digest only for the same family, printing and language", () => {
  const resolve = currentGalleryPaths([{ sourcePath: de }, { sourcePath: en }]);
  assert.equal(resolve(previous), de);
  assert.equal(resolve(en), en);
  for (const other of [
    previous.replace("runner-programs", "runner-resources"),
    previous.replace("card_123", "card_124"),
    previous.replace("-de-", "-fr-"),
  ])
    assert.throws(() => resolve(other), /CARD_GALLERY_UNBOUND/);
  const fixed = "data/card-assets/localized/de/rendered/full/card_123.webp";
  assert.equal(resolve(fixed), fixed);
});

test("ambiguous gallery editions are rejected regardless of order", () => {
  for (const versions of [
    [de, previous],
    [previous, de],
  ]) {
    assert.throws(
      () => currentGalleryPaths(versions.map((sourcePath) => ({ sourcePath }))),
      /CARD_GALLERY_AMBIGUOUS/,
    );
  }
});
