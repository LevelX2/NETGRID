import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyPath } from "./check-release-product-boundary.mjs";
import { browserDisplayAssetsSource } from "./lib/browser-display-assets.mjs";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const outputPath = "packages/runtime-data/src/display-assets.ts";
const browserOutputPath = "data/card-assets/browser-display-assets.json";
const languages = ["de", "en", "fr"];

function requireBinding(condition, code, file, message) {
  if (!condition) {
    throw Object.assign(new Error(message), { code, file });
  }
}

async function readRequired(root, file) {
  try {
    return await readFile(path.join(root, file));
  } catch (cause) {
    throw Object.assign(
      new Error(`Erforderliche Datei fehlt oder ist nicht lesbar: ${file}`, {
        cause,
      }),
      {
        code: "CARD_IMAGE_FILE_UNAVAILABLE",
        file,
      },
    );
  }
}

async function readJson(root, file) {
  const bytes = await readRequired(root, file);
  try {
    const data = JSON.parse(bytes.toString("utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Ein JSON-Objekt ist erforderlich.");
    }
    return data;
  } catch (cause) {
    throw Object.assign(new Error(`Ungültiges JSON: ${file}`, { cause }), {
      code: "CARD_IMAGE_JSON_INVALID",
      file,
    });
  }
}

async function readFamilies(root) {
  const file = "scripts/card-image-manifests.json";
  const config = await readJson(root, file);
  requireBinding(
    Array.isArray(config.families) && config.families.length > 0,
    "CARD_IMAGE_CONFIG_INVALID",
    file,
    "Bildfamilien fehlen.",
  );
  const names = new Set([
    "localizedDeCardSkinData",
    "fullCardImageCollections",
  ]);
  const ids = new Set();
  for (const family of config.families) {
    requireBinding(
      family &&
        typeof family.id === "string" &&
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(family.id) &&
        typeof family.exportName === "string" &&
        /^[a-z][a-zA-Z0-9]*CardImageData$/.test(family.exportName) &&
        !names.has(family.exportName) &&
        !ids.has(family.id) &&
        ["generated-card-images-v1", "generated-set-card-images-v1"].includes(
          family.schemaVersion,
        ) &&
        Number.isSafeInteger(family.cardCount) &&
        family.cardCount > 0 &&
        Array.isArray(family.languages) &&
        family.languages.includes("en") &&
        new Set(family.languages).size === family.languages.length &&
        family.languages.every((language) => languages.includes(language)),
      "CARD_IMAGE_CONFIG_INVALID",
      file,
      "Ungültige oder doppelte Bildfamilie.",
    );
    names.add(family.exportName);
    ids.add(family.id);
  }
  return config.families;
}

// Cache only successful decodes in this process. Always read and hash each file,
// even when another edition has identical content or its timestamp is unchanged.
const decoded = new Set();

async function validateImages(root, images, report, access) {
  for (let offset = 0; offset < images.length; offset += 8) {
    const batch = await Promise.all(
      images
        .slice(offset, offset + 8)
        .map(
          async ({
            file,
            digest,
            byteSize,
            identity,
            printingId,
            language,
          }) => {
            const bytes =
              access.workspace.mode === "git"
                ? await readRequired(root, file)
                : await access.readGame(
                    path.join(root, file),
                    digest,
                    byteSize,
                    printingId,
                    language,
                  );
            requireBinding(
              createHash("sha256").update(bytes).digest("hex") === digest,
              "CARD_IMAGE_WEBP_INVALID",
              file,
              "Der Bildinhalt stimmt nicht mit seiner Prüfsumme überein.",
            );
            requireBinding(
              byteSize === undefined || bytes.length === byteSize,
              "CARD_IMAGE_SIZE_MISMATCH",
              file,
              "Die gebundene Bytezahl stimmt nicht.",
            );
            return { file, digest, bytes, identity };
          },
        ),
    );
    // Every edition above was read and hashed. Decode identical content
    // only once per validation mode, preserving the first file for diagnostics.
    const pending = new Map();
    for (const image of batch) {
      const key = `${image.identity ? "identity" : "full"}:${image.digest}`;
      if (!decoded.has(key) && !pending.has(key)) pending.set(key, image);
    }
    const unique = [...pending];
    for (let i = 0; i < unique.length; i += 4) {
      const group = unique.slice(i, i + 4);
      const results = await Promise.allSettled(
        group.map(async ([, { bytes, file, identity }]) => {
          if (!identity) return validateFullCardImage(bytes, file);
          requireBinding(
            bytes.length >= 20 &&
              bytes.toString("ascii", 0, 4) === "RIFF" &&
              bytes.toString("ascii", 8, 12) === "WEBP" &&
              bytes.readUInt32LE(4) + 8 === bytes.length,
            "CARD_IMAGE_IDENTITY_INVALID",
            file,
            "Ungültiges WebP-Identitätsbild.",
          );
        }),
      );
      // Resolve errors in manifest order, regardless of decoder scheduling.
      for (const [j, result] of results.entries()) {
        if (result.status === "rejected") throw result.reason;
        decoded.add(group[j][0]);
        report.decoded++;
      }
    }
  }
}

async function validateFamily(
  root,
  family,
  policy,
  cardIds,
  printings,
  images,
) {
  const file = `data/card-assets/${family.id}/cards.images.json`;
  const manifest = await readJson(root, file);
  const assetDirectory = `generated-${family.id}`;
  requireBinding(
    classifyPath(file, policy) === "product_optional",
    "CARD_IMAGE_CLASSIFICATION_MISSING",
    file,
    "Das Bildmanifest ist nicht als Produktasset klassifiziert.",
  );
  requireBinding(
    manifest.schemaVersion === family.schemaVersion &&
      manifest.imageFormat === "full_card" &&
      (family.schemaVersion === "generated-set-card-images-v1"
        ? manifest.setId === family.id
        : manifest.status === "complete" &&
          manifest.assetDirectory === assetDirectory) &&
      Array.isArray(manifest.cards) &&
      manifest.cards.length === family.cardCount,
    "CARD_IMAGE_MANIFEST_INCOMPLETE",
    file,
    `Vollständiges Manifest mit ${family.cardCount} Karten erforderlich.`,
  );
  for (const card of manifest.cards) {
    requireBinding(
      card &&
        Number.isSafeInteger(card.cardId) &&
        card.cardId > 0 &&
        typeof card.printingId === "string" &&
        /^[a-z0-9_-]+$/.test(card.printingId) &&
        !cardIds.has(card.cardId) &&
        !printings.has(card.printingId),
      "CARD_IMAGE_ID_INVALID",
      file,
      "Ungültige oder doppelte Kartenbindung.",
    );
    cardIds.add(card.cardId);
    printings.add(card.printingId);
    for (const language of new Set([
      ...family.languages,
      ...languages.filter((language) => Object.hasOwn(card, language)),
    ])) {
      const face = card[language];
      requireBinding(
        face &&
          /^[a-f0-9]{64}$/.test(face.sha256) &&
          face.file ===
            `${assetDirectory}/${card.printingId}-${language}-${face.sha256.slice(0, 16)}.webp` &&
          typeof card.title?.[language] === "string" &&
          card.title[language].trim().length > 0,
        "CARD_IMAGE_EDITION_INCOMPLETE",
        file,
        `Vollständige Fassung fehlt: ${card.printingId}/${language}.`,
      );
      const imageFile = `data/local-assets/card-images/${face.file}`;
      requireBinding(
        classifyPath(imageFile, policy) === "product_optional",
        "CARD_IMAGE_CLASSIFICATION_MISSING",
        imageFile,
        "Das Kartenbild ist nicht als Produktasset klassifiziert.",
      );
      if (face.byteSize !== undefined)
        requireBinding(
          Number.isSafeInteger(face.byteSize) && face.byteSize > 0,
          "CARD_IMAGE_SIZE_INVALID",
          imageFile,
          "Ungültige gebundene Bytezahl.",
        );
      images.push({
        file: imageFile,
        digest: face.sha256,
        byteSize: face.byteSize,
        printingId: card.printingId,
        language,
      });
    }
  }
  return { assetDirectory, data: manifest };
}

function validateLocalizedCards(data, file) {
  requireBinding(
    Array.isArray(data.cards),
    "CARD_IMAGE_LOCALIZED_INDEX_INVALID",
    file,
    "Deutsche Kartenanzeige fehlt.",
  );
  const ids = new Set();
  const printings = new Set();
  for (const card of data.cards) {
    if (card?.displayOnly !== true) continue;
    requireBinding(
      Number.isSafeInteger(card.cardId) &&
        card.cardId > 0 &&
        typeof card.printingId === "string" &&
        /^[a-z0-9_-]+$/.test(card.printingId) &&
        !ids.has(card.cardId) &&
        !printings.has(card.printingId) &&
        typeof card.localizedTitle === "string" &&
        card.localizedTitle.trim().length > 0 &&
        card.rendered?.full === `rendered/full/${card.printingId}.webp`,
      "CARD_IMAGE_LOCALIZED_INDEX_INVALID",
      file,
      "Ungültige deutsche Karten-, Titel- oder Bildbindung.",
    );
    ids.add(card.cardId);
    printings.add(card.printingId);
  }
}

async function writeGeneratedOutputs(root, outputs, check, access) {
  const changed = [];
  for (const output of outputs) {
    let current;
    try {
      current = (
        await readFile(access.textOutput(output.file), "utf8")
      ).replaceAll("\r\n", "\n");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (current === output.source) continue;
    requireBinding(!check, output.code, output.file, output.message);
    changed.push(output);
  }
  const staged = [];
  try {
    // Prepare all outputs before publishing any of them. Validation or staging
    // failures leave both existing bindings untouched; each rename is atomic.
    for (const output of changed) {
      const destination = access.textOutput(output.file);
      const temporary = `${destination}.${randomUUID()}.next`;
      staged.push({ temporary, destination });
      await writeFile(temporary, output.source, { flag: "wx" });
    }
    for (const { temporary, destination } of staged)
      await rename(temporary, destination);
  } finally {
    for (const { temporary } of staged) await rm(temporary, { force: true });
  }
}

function runtimeSource(families) {
  return [
    "// Generated by scripts/activate-card-image-manifests.mjs. Do not edit.",
    'export { default as localizedDeCardSkinData } from "../../../data/card-assets/localized/de/cards.de.json";',
    ...families.map(
      (family) =>
        `import ${family.exportName} from "../../../data/card-assets/${family.id}/cards.images.json";`,
    ),
    "",
    "export {",
    ...families.map((family) => `  ${family.exportName},`),
    "};",
    "",
    "export const fullCardImageCollections = [",
    ...families.flatMap((family) => [
      "  {",
      `    assetDirectory: "generated-${family.id}",`,
      `    data: ${family.exportName},`,
      "  },",
    ]),
    "] as const;",
    "",
  ].join("\n");
}

export async function activateCardImageManifests({
  root = repositoryRoot,
  check = false,
  onValidation,
} = {}) {
  const access = cardAssetRenderAccess(root);
  const families = await readFamilies(root);
  const { systemIdentities } = await readJson(
    root,
    "scripts/card-image-manifests.json",
  );
  const policy = await readJson(root, "scripts/release-product-boundary.json");
  requireBinding(
    Array.isArray(policy.classifications),
    "CARD_IMAGE_CONFIG_INVALID",
    "scripts/release-product-boundary.json",
    "Produktklassifikationen fehlen.",
  );
  requireBinding(
    classifyPath(browserOutputPath, policy) === "product_optional",
    "CARD_IMAGE_CLASSIFICATION_MISSING",
    browserOutputPath,
    "Der Browser-Bildindex ist nicht als Produktasset klassifiziert.",
  );
  const localizedFile = "data/card-assets/localized/de/cards.de.json";
  const localizedDeCardSkinData = await readJson(root, localizedFile);
  validateLocalizedCards(localizedDeCardSkinData, localizedFile);
  const cardIds = new Set();
  const printings = new Set();
  const images = [];
  const fullCardImageCollections = [];
  for (const family of families)
    fullCardImageCollections.push(
      await validateFamily(root, family, policy, cardIds, printings, images),
    );
  for (const card of localizedDeCardSkinData.cards.filter(
    (card) => card.displayOnly === true,
  ))
    if (
      card.rendered.fullByteSize !== undefined ||
      card.rendered.fullSha256 !== undefined ||
      access.workspace.mode !== "git"
    ) {
      const file = `data/card-assets/localized/de/${card.rendered.full}`;
      requireBinding(
        Number.isSafeInteger(card.rendered.fullByteSize) &&
          card.rendered.fullByteSize > 0 &&
          /^[a-f0-9]{64}$/.test(card.rendered.fullSha256),
        "CARD_IMAGE_FIXED_BINDING_INVALID",
        file,
        "Unvollständige gebundene DE-Datei.",
      );
      images.push({
        file,
        digest: card.rendered.fullSha256,
        byteSize: card.rendered.fullByteSize,
        printingId: card.printingId,
        language: "de",
      });
    }
  if (systemIdentities !== undefined) {
    requireBinding(
      Array.isArray(systemIdentities),
      "CARD_IMAGE_FIXED_BINDING_INVALID",
      "scripts/card-image-manifests.json",
      "Ungültige Identitätsbindungen.",
    );
    const ids = new Set();
    for (const identity of systemIdentities) {
      const file = `data/local-assets/card-images/${identity.file}`;
      requireBinding(
        Number.isSafeInteger(identity.cardId) &&
          !ids.has(identity.cardId) &&
          /^[a-z0-9_-]+$/.test(identity.printingId) &&
          identity.file ===
            `generated-identities/${identity.printingId}.webp` &&
          classifyPath(file, policy) === "product_optional" &&
          Number.isSafeInteger(identity.byteSize) &&
          identity.byteSize > 0 &&
          /^[a-f0-9]{64}$/.test(identity.sha256),
        "CARD_IMAGE_FIXED_BINDING_INVALID",
        file,
        "Ungültige Identitätsbindung.",
      );
      ids.add(identity.cardId);
      images.push({
        file,
        digest: identity.sha256,
        byteSize: identity.byteSize,
        identity: true,
        printingId: identity.printingId,
        language: "identity",
      });
    }
  }
  const report = { files: images.length, decoded: 0 };
  await validateImages(root, images, report, access);
  onValidation?.(report);
  await writeGeneratedOutputs(
    root,
    [
      {
        file: outputPath,
        source: runtimeSource(families),
        code: "CARD_IMAGE_IMPORTS_STALE",
        message:
          "Laufzeitimporte weichen von der geprüften Konfiguration ab. Führe assets:activate aus.",
      },
      {
        file: browserOutputPath,
        source: browserDisplayAssetsSource({
          localizedDeCardSkinData,
          fullCardImageCollections,
          systemIdentities,
        }),
        code: "CARD_IMAGE_BROWSER_INDEX_STALE",
        message:
          "Browser-Bildindex weicht von den geprüften Manifesten ab. Führe assets:activate aus.",
      },
    ],
    check,
    access,
  );
  return { families: families.length, cards: cardIds.size };
}

// Family renderers produce DE/EN. French titles are finished separately with local Impact.
export function retainFrenchEditions(previous, rendered, file) {
  const prior = new Map(previous.cards.map((card) => [card.printingId, card]));
  for (const card of rendered.cards) {
    const source = prior.get(card.printingId);
    requireBinding(
      source?.cardId === card.cardId &&
        source.fr &&
        source.title.fr &&
        (!source.printedSpecSHA256 ||
          source.printedSpecSHA256 === card.printedSpecSHA256),
      "CARD_IMAGE_FRENCH_SOURCE_CHANGED",
      file,
      `Französische Fassung für ${card.printingId} prüfen und neu setzen.`,
    );
    card.fr = source.fr;
    card.title.fr = source.title.fr;
  }
  if (rendered.languages && !rendered.languages.includes("fr"))
    rendered.languages.push("fr");
  return rendered;
}

async function main(args) {
  requireBinding(
    args.length === 0 ||
      (args.length === 1 && args[0] === "--check") ||
      (args.length === 2 && args[0] === "--render"),
    "CARD_IMAGE_ARGUMENTS_INVALID",
    null,
    "Erwartet: [--check | --render <Bildfamilie>].",
  );
  if (args[0] === "--render")
    cardAssetRenderAccess(repositoryRoot, { write: true });
  // The covers are language-independent UI assets, without a card printing.
  if (args[0] !== "--render" || args[1] === "set-covers") {
    const { setCovers } = await readJson(
      repositoryRoot,
      "scripts/card-image-manifests.json",
    );
    const { processSetCovers } = await import("./lib/set-covers.mjs");
    const count = await processSetCovers(
      repositoryRoot,
      setCovers,
      args[0] === "--render",
    );
    process.stdout.write(`SET_COVERS_OK ${count}\n`);
    if (args[0] === "--render") return;
  }
  if (args[0] === "--render") {
    const family = (await readFamilies(repositoryRoot)).find(
      (entry) => entry.id === args[1],
    );
    requireBinding(
      family?.renderer && /^scripts\/[a-z0-9-]+\.mjs$/.test(family.renderer),
      "CARD_IMAGE_RENDERER_UNAVAILABLE",
      args[1],
      "Kein vollständiger Renderer für diese Bildfamilie hinterlegt.",
    );
    const file = `data/card-assets/${family.id}/cards.images.json`;
    const previous = family.languages.includes("fr")
      ? await readJson(repositoryRoot, file)
      : undefined;
    for (const rendererArgs of [[], ["--check"]]) {
      const result = spawnSync(
        process.execPath,
        ["--import", "tsx", family.renderer, ...rendererArgs],
        { cwd: repositoryRoot, stdio: "inherit" },
      );
      requireBinding(
        !result.error && result.status === 0,
        "CARD_IMAGE_RENDER_FAILED",
        family.renderer,
        "Bildproduktion oder Quellenprüfung fehlgeschlagen; die Laufzeitimporte wurden nicht geändert.",
      );
    }
    if (previous) {
      const rendered = await readJson(repositoryRoot, file);
      const data = retainFrenchEditions(previous, rendered, file);
      const { writeCardImageAtomically } =
        await import("../packages/card-images/src/full-card-encoding.ts");
      await writeCardImageAtomically(
        cardAssetRenderAccess(repositoryRoot).textOutput(file),
        Buffer.from(JSON.stringify(data, null, 2) + "\n"),
      );
    }
  }
  const result = await activateCardImageManifests({
    check: args[0] === "--check",
  });
  if (args[0] === "--render") {
    const { pruneCardImageDerivatives } =
      await import("./prune-card-image-derivatives.mjs");
    const pruned = await pruneCardImageDerivatives({
      root: repositoryRoot,
      familyIds: [args[1]],
      write: true,
    });
    process.stdout.write(
      `CARD_IMAGE_DERIVATIVES_PRUNED ${JSON.stringify({ images: pruned.images, bytes: pruned.bytes })}\n`,
    );
  }
  process.stdout.write(
    `CARD_IMAGE_MANIFESTS_${args[0] === "--check" ? "OK" : "ACTIVATED"} ${JSON.stringify(result)}\n`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(
      `${JSON.stringify({ code: error.code, file: error.file, message: error.message })}\n`,
    );
    process.exitCode = 1;
  });
}
