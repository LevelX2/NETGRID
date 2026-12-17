import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { chrysalidImageLanguages, normalCardImageImplementations } from "../src/normal-card-implementations.ts";
import { readPrintedCardSpecBinding } from "../src/reference-cards.ts";

// Run with `node --import tsx`: publishing reads the target repository's normal
// TypeScript catalog, including its registered printing identities.
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const option = (name, value) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? value : process.argv[index + 1];
};
const repository = path.resolve(option("--repository", root));
const setId = option("--set-id", "maintenance-window");
if (!["maintenance-window", "chrysalid-matrix"].includes(setId))
  throw Error(`Unsupported image set: ${setId}`);
const { encodeFullCardImage } = await import(
  pathToFileURL(
    path.join(repository, "packages/card-images/src/full-card-encoding.ts"),
  ).href
);
const input = path.resolve(
  option(
    "--input",
    path.join(root, "data/local/maintenance-window-normal-faces"),
  ),
);
const assetRoot = path.resolve(
  option(
    "--asset-root",
    path.join(repository, "data/local-assets/card-images"),
  ),
);
const output = path.resolve(
  option(
    "--output-manifest",
    path.join(repository, `data/card-assets/${setId}/cards.images.json`),
  ),
);
const origin = option("--studio-url", "http://127.0.0.1:4891");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
async function readSnapshot() {
  const file = option("--snapshot", null);
  if (file) return JSON.parse(await fs.readFile(path.resolve(file), "utf8"));
  const session = await fetch(new URL("/api/session", origin));
  if (!session.ok) throw Error(`Studio session unavailable: ${session.status}`);
  const cookie = session.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const response = await fetch(new URL("/api/state", origin), {
    headers: { cookie },
  });
  if (!response.ok)
    throw Error(`Current canonical cards unavailable: ${response.status}`);
  return response.json();
}
const snapshot = await readSnapshot();
const cmLanguages = setId === "chrysalid-matrix" ? chrysalidImageLanguages(repository) : null;
const faces = JSON.parse(
  await fs.readFile(path.join(input, "manifest.json"), "utf8"),
);
if (
  faces.purpose !== "normal-card-images" ||
  faces.setId !== setId ||
  !Array.isArray(faces.records)
)
  throw Error("Render normal card faces before publishing them.");
const selectedCardId = option("--card-id", null);
const registrations = normalCardImageImplementations(
  repository,
  snapshot.setProject.artifacts,
  setId,
).filter(
  (record) => selectedCardId === null || record.cardId === selectedCardId,
);
if (!registrations.length)
  throw Error("No normally registered set cards found.");
const { createRuntimeCardsById } = await import(
  pathToFileURL(path.join(repository, "packages/catalog/src/index.ts")).href
);
const catalog = createRuntimeCardsById();
const cards = [],
  images = [];
for (const registration of registrations) {
  if (registration.source === "studio" && !registration.matchesStudioReference)
    throw Error(
      `Printed normal card lacks its studio origin binding: ${registration.cardId}`,
    );
  const spec = await fs.readFile(
    path.join(repository, registration.specPath),
    "utf8",
  );
  if (sha(spec) !== registration.specSHA256)
    throw Error(
      `Printed CardSpec changed during publishing: ${registration.cardId}`,
    );
  const printed = readPrintedCardSpecBinding(
    spec,
    registration.specPath,
    setId,
  );
  const catalogCard = catalog[registration.cardDefinitionId];
  const printingId =
    catalogCard?.setId === setId ? catalogCard.printingId : undefined;
  if (printingId !== registration.printingId || !/^[a-z0-9_-]+$/.test(printingId))
    throw Error(`Invalid normal printing identity: ${registration.cardId}`);
  const card = {
    cardId: registration.cardDefinitionId,
    printingId,
    title: {
      de: printed.texts.de.title,
      en: printed.texts.en.title,
      ...(!cmLanguages && printed.texts.fr ? { fr: printed.texts.fr.title } : {}),
    },
    ...(registration.source === "card-spec"
      ? { artworkSHA256: registration.artifactHash }
      : { artifactHash: registration.artifactHash }),
    ...(setId === "chrysalid-matrix"
      ? { printedSpecSHA256: registration.specSHA256 }
      : {}),
  };
  for (const locale of cmLanguages ?? ["en", "de", ...(printed.texts.fr ? ["fr"] : [])]) {
    const record = faces.records.find(
      (record) =>
        record.cardId === registration.cardId && record.locale === locale,
    );
    if (
      !record ||
      record.artifactHash !== registration.artifactHash ||
      record.artifactRevisionId !== registration.artifactRevisionId ||
      record.printedSpecSHA256 !== registration.specSHA256 ||
      (registration.source === "card-spec" &&
        record.artwork?.sha256 !== registration.artifactHash)
    )
      throw Error(
        `Current ${locale} printed CardSpec face missing: ${registration.cardId}`,
      );
    if (!/^[a-z0-9-]+\.png$/.test(record.file))
      throw Error("Invalid rendered card filename.");
    const bytes = await fs.readFile(path.join(input, record.file));
    if (
      sha(bytes) !== record.sha256 ||
      bytes.readUInt32BE(16) !== 756 ||
      bytes.readUInt32BE(20) !== 1056
    )
      throw Error(`Rendered card image changed: ${record.id}`);
    const encoded = await encodeFullCardImage(bytes);
    const sha256 = sha(encoded);
    const file = `generated-${setId}/${printingId}-${locale}-${sha256.slice(0, 16)}.webp`;
    card[locale] = { file, sha256 };
    images.push({ file, bytes: encoded, sha256 });
  }
  cards.push(card);
}
cards.sort((a, b) => a.cardId - b.cardId);
let publishedCards = cards;
let previousManifestBytes = null;
if (selectedCardId !== null) {
  previousManifestBytes = await fs.readFile(output);
  const previous = JSON.parse(previousManifestBytes);
  if (
    previous.schemaVersion !== "generated-set-card-images-v1" ||
    previous.setId !== setId ||
    previous.imageFormat !== "full_card" ||
    !Array.isArray(previous.cards)
  )
    throw Error(
      "Selected publication requires the current normal image manifest.",
    );
  const replacements = new Map(cards.map((card) => [card.cardId, card]));
  for (const id of replacements.keys()) {
    if (!previous.cards.some((card) => card.cardId === id))
      throw Error(
        `Selected printing is missing from the image manifest: ${id}`,
      );
  }
  publishedCards = previous.cards.map(
    (card) => replacements.get(card.cardId) ?? card,
  );
}
for (const image of images) {
  const target = path.resolve(assetRoot, image.file);
  if (!target.startsWith(assetRoot + path.sep))
    throw Error("Image target leaves its explicit asset root.");
  await fs.mkdir(path.dirname(target), { recursive: true });
  try {
    const existing = await fs.readFile(target);
    if (sha(existing) !== image.sha256)
      throw Error(`Existing immutable image differs: ${image.file}`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await fs.writeFile(target, image.bytes, { flag: "wx" });
  }
}
await fs.mkdir(path.dirname(output), { recursive: true });
if (
  previousManifestBytes &&
  !previousManifestBytes.equals(await fs.readFile(output))
)
  throw Error(
    "Image manifest changed during selected publication; no binding was overwritten.",
  );
const temporary = `${output}.${randomUUID()}.tmp`;
await fs.writeFile(
  temporary,
  JSON.stringify(
    {
      schemaVersion: "generated-set-card-images-v1",
      setId,
      imageFormat: "full_card",
      frameSHA256: faces.frames.sha256,
      cards: publishedCards,
    },
    null,
    2,
  ) + "\n",
);
await fs.rename(temporary, output);
console.log(
  JSON.stringify({
    cards: cards.length,
    images: images.length,
    manifest: output,
    assetRoot,
  }),
);
