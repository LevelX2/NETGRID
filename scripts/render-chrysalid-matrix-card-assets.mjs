import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { jobParent } from "./netgrid-work.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalCardImageImplementations,
  registeredSetPrintings,
} from "../studio/app/src/normal-card-implementations.ts";

const repository = fileURLToPath(new URL("../", import.meta.url));
const access = cardAssetRenderAccess(repository, {
  write: !process.argv.includes("--check"),
});
const setId = "chrysalid-matrix";
const assets = path.join(repository, "data/card-assets", setId);
const artDirectory = path.join(assets, "art");
const outputManifest = access.textOutput(
  "data/card-assets/" + setId + "/cards.images.json",
);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const publication = await readJson(path.join(artDirectory, "manifest.json"));
assert.equal(publication.setId, setId);
const identified = new Set(publication.publishedPrintings);
assert.equal(identified.size, publication.publishedPrintings.length);
assert.deepEqual(
  identified,
  new Set(
    registeredSetPrintings(repository, setId).map(
      ({ printingId }) => printingId,
    ),
  ),
  "Every registered Chrysalid Matrix printing needs a published illustration.",
);
const selected = publication.assets.filter((asset) =>
  identified.has(asset.printingId),
);
assert.equal(selected.length, identified.size);
assert.equal(
  new Set(selected.map((asset) => asset.printingId)).size,
  selected.length,
);

const revisions = selected.map((asset) => ({
  ...(asset.source === "card-spec"
    ? {
        source: asset.source,
        printingId: asset.printingId,
        id: asset.id,
        hash: asset.sha256,
      }
    : { id: asset.artifactRevisionId, hash: asset.artifactHash }),
  artifactId: asset.cardId,
  content: {
    kind: "card",
    slotId: asset.cardId.slice(5),
    texts: { de: { title: asset.title.de }, en: { title: asset.title.en } },
  },
}));
const registrations = normalCardImageImplementations(
  repository,
  revisions,
  setId,
);
assert.equal(registrations.length, revisions.length);
for (const binding of registrations) {
  assert.ok(
    binding.source === "card-spec" || binding.matchesStudioReference,
    `Studio binding differs: ${binding.cardId}`,
  );
  const asset = selected.find(
    (candidate) => candidate.cardId === binding.cardId,
  );
  assert.equal(asset?.printingId, binding.printingId);
  assert.equal(asset.file, `${binding.printingId}.png`);
  assert.equal(
    hash(
      await access.readArt(
        path.join(artDirectory, asset.file),
        asset.sha256,
        asset.byteSize,
        asset.printingId,
        "art",
      ),
    ),
    asset.sha256,
  );
}

if (process.argv.includes("--check")) {
  const manifest = await readJson(outputManifest);
  assert.equal(manifest.setId, setId);
  assert.deepEqual(
    manifest.cards.map((card) => [
      card.cardId,
      card.printingId,
      card.artworkSHA256 ?? card.artifactHash,
      card.printedSpecSHA256,
    ]),
    registrations
      .map((card) => [
        card.cardDefinitionId,
        card.printingId,
        card.artifactHash,
        card.specSHA256,
      ])
      .sort((a, b) => a[0] - b[0]),
  );
  for (const card of manifest.cards)
    for (const language of ["de", "en"]) {
      const edition = card[language];
      assert.equal(
        edition.file,
        `generated-${setId}/${card.printingId}-${language}-${edition.sha256.slice(0, 16)}.webp`,
      );
      assert.equal(
        hash(
          await access.readGame(
            path.join(
              repository,
              "data/local-assets/card-images",
              edition.file,
            ),
            edition.sha256,
            edition.byteSize,
            card.printingId,
            language,
          ),
        ),
        edition.sha256,
      );
    }
} else {
  const parent =
    access.workspace.mode === "draft"
      ? access.output("studio/app/produced-faces")
      : (jobParent("ImageProcessing") ?? tmpdir());
  await mkdir(parent, { recursive: true });
  const temporary = await mkdtemp(path.join(parent, "netgrid-chrysalid-"));
  try {
    const snapshot = path.join(temporary, "snapshot.json");
    await writeFile(
      snapshot,
      JSON.stringify({
        sourceRepository: repository,
        setProject: {
          project: { setRevision: publication.setRevision },
          artifacts: revisions,
        },
      }),
    );
    const run = (script, args) =>
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          script,
          "--set-id",
          setId,
          "--snapshot",
          snapshot,
          ...args,
        ],
        { cwd: repository, stdio: "inherit", windowsHide: true },
      );
    run("studio/app/scripts/render-type-card-previews.mjs", [
      "--normal-card-images",
      "--art-directory",
      artDirectory,
      "--output",
      temporary,
    ]);
    run("studio/app/scripts/publish-normal-card-images.mjs", [
      "--repository",
      repository,
      "--input",
      temporary,
      "--output-manifest",
      outputManifest,
    ]);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
