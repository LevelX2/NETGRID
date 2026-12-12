import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyPath } from "./check-release-product-boundary.mjs";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const outputPath = "packages/runtime-data/src/display-assets.ts";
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

async function validateImages(root, images, report) {
  for (let offset = 0; offset < images.length; offset += 8) {
    const batch = await Promise.all(
      images.slice(offset, offset + 8).map(async ({ file, digest }) => {
        const bytes = await readRequired(root, file);
        requireBinding(
          createHash("sha256").update(bytes).digest("hex") === digest,
          "CARD_IMAGE_WEBP_INVALID",
          file,
          "Der Bildinhalt stimmt nicht mit seiner Prüfsumme überein.",
        );
        return { file, digest, bytes };
      }),
    );
    for (const { file, digest, bytes } of batch) {
      if (decoded.has(digest)) continue;
      await validateFullCardImage(bytes, file);
      decoded.add(digest);
      report.decoded++;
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
      images.push({ file: imageFile, digest: face.sha256 });
    }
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
  const families = await readFamilies(root);
  const policy = await readJson(root, "scripts/release-product-boundary.json");
  requireBinding(
    Array.isArray(policy.classifications),
    "CARD_IMAGE_CONFIG_INVALID",
    "scripts/release-product-boundary.json",
    "Produktklassifikationen fehlen.",
  );
  await readJson(root, "data/card-assets/localized/de/cards.de.json");
  const cardIds = new Set();
  const printings = new Set();
  const images = [];
  for (const family of families)
    await validateFamily(root, family, policy, cardIds, printings, images);
  const report = { files: images.length, decoded: 0 };
  await validateImages(root, images, report);
  onValidation?.(report);
  const source = runtimeSource(families);
  const current = (await readRequired(root, outputPath))
    .toString("utf8")
    .replaceAll("\r\n", "\n");
  if (check) {
    requireBinding(
      current === source,
      "CARD_IMAGE_IMPORTS_STALE",
      outputPath,
      "Laufzeitimporte weichen von der geprüften Konfiguration ab. Führe assets:activate aus.",
    );
  } else if (current !== source) {
    const destination = path.join(root, outputPath);
    const temporary = `${destination}.${randomUUID()}.next`;
    try {
      await writeFile(temporary, source, { flag: "wx" });
      await rename(temporary, destination);
    } finally {
      await rm(temporary, { force: true });
    }
  }
  return { families: families.length, cards: cardIds.size };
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
