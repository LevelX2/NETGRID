// Synthetic test-only data. No product images or publication.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
export const fixtureSha = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
export const fixturePut = (root, relative, bytes) => {
  const file = path.join(root, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
  return file;
};
export function bindFixture(
  root,
  bytes,
  {
    revision = "a".repeat(40),
    buildNumber = "42",
    tag = "assets-game-fixture",
    index,
  } = {},
) {
  const logicalPath = "generated-identities/identity_test.webp";
  const row = {
    catalogCardId: 1,
    printingId: "identity_test",
    language: "identity",
    family: "system",
    sourcePath: "data/local-assets/card-images/" + logicalPath,
    logicalPath,
    sha256: fixtureSha(bytes),
    byteSize: bytes.length,
  };
  index ??= {
    schemaVersion: "netgrid-card-asset-package-index-v1",
    status: "release-candidate",
    mode: "publication",
    previousIndex: null,
    releaseTag: tag,
    basisCommit: "a".repeat(40),
    bindings: [row],
  };
  const encoded = Buffer.from(JSON.stringify(index));
  const game = {
    repository: "LevelX2/NETGRID-Assets",
    releaseTag: index.releaseTag,
    indexName: index.releaseTag + ".index.json",
    imageBasis: index.basisCommit,
    indexByteSize: encoded.length,
    indexSha256: fixtureSha(encoded),
  };
  fixturePut(
    root,
    "build.json",
    JSON.stringify({
      revision,
      buildNumber,
      commit: revision.slice(0, 9),
      productVersion: "1.0",
      updateProtocol: 3,
      dirty: false,
      gameAssets: { ...game, bindingCount: index.bindings.length },
    }),
  );
  fixturePut(root, "game-assets/" + game.indexName, encoded);
  fixturePut(
    root,
    "data/card-assets/delivery-selection.json",
    JSON.stringify({
      schemaVersion: "netgrid-card-asset-delivery-selection-v1",
      game,
      production: {
        ...game,
        releaseTag: "assets-production-fixture",
        indexName: "assets-production-fixture.index.json",
      },
    }),
  );
  return { game, row, index };
}
