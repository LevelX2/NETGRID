import { readCardAssetWorkspace } from "./card-asset-workspace.mjs";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tsImport } from "tsx/esm/api";
import { classifyPath } from "../check-release-product-boundary.mjs";
import { browserDisplayAssetsSource } from "./browser-display-assets.mjs";
const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
export const bindingSchemaVersion = "netgrid-card-asset-bindings-v1";
export const generatedPrefix = "data/local-assets/card-images/";
export const localizedPrefix = "data/card-assets/localized/de/";
const languages = ["de", "en", "fr"];
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = (root, file) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const positiveBytes = (n) => Number.isSafeInteger(n) && n > 0;
const digest = (s) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const canonical = (file) =>
  typeof file === "string" &&
  /^[a-z0-9_/-]+\.webp$/.test(file) &&
  path.posix.normalize(file) === file &&
  !file.startsWith("/") &&
  !file.split("/").some((part) => part === ".." || part === "." || part === "");
function bindingError(code, binding, detail) {
  return Object.assign(
    new Error(
      `${code}:${binding.sourcePath ?? binding.printingId ?? "unknown"}${detail ? ":" + detail : ""}`,
    ),
    { code, file: binding.sourcePath, binding },
  );
}
function checkedBytes(root, binding, policy, workspace) {
  const { sourcePath, logicalPath, printingId, language, family } = binding;
  if (
    !canonical(sourcePath) ||
    !canonical(logicalPath) ||
    !/^[a-z0-9_-]+$/.test(printingId ?? "") ||
    !/^[a-z0-9-]+$/.test(family ?? "") ||
    ![...languages, "identity"].includes(language)
  )
    throw bindingError("CARD_ASSET_PATH_INVALID", binding);
  const valid =
    (sourcePath === generatedPrefix + logicalPath &&
      (language === "identity"
        ? family === "system" &&
          logicalPath === `generated-identities/${printingId}.webp`
        : digest(binding.sha256) &&
          logicalPath ===
            `generated-${family}/${printingId}-${language}-${binding.sha256.slice(0, 16)}.webp`)) ||
    (language === "de" &&
      sourcePath === localizedPrefix + `rendered/full/${printingId}.webp` &&
      logicalPath === `de/rendered/full/${printingId}.webp`);
  if (!valid || classifyPath(sourcePath, policy) !== "product_optional")
    throw bindingError("CARD_ASSET_BINDING_INVALID", binding);
  if (workspace.mode !== "git")
    return workspace.resolveGameImage(binding).bytes;
  const base = realpathSync(root);
  const file = path.resolve(base, sourcePath);
  if (!file.startsWith(base + path.sep))
    throw bindingError("CARD_ASSET_PATH_INVALID", binding);
  try {
    if (!lstatSync(file).isFile() || realpathSync(file) !== file)
      throw bindingError("CARD_ASSET_SOURCE_INVALID", binding);
  } catch (error) {
    if (error.code === "ENOENT")
      throw bindingError("CARD_ASSET_FILE_MISSING", binding);
    throw error;
  }
  return readFileSync(file);
}
/** Read the bound product file itself, never a Git object or alternative path. */
export function readVerifiedCardAsset(
  root,
  binding,
  policy = json(root, "scripts/release-product-boundary.json"),
  workspace = readCardAssetWorkspace({ root }),
) {
  if (!positiveBytes(binding.byteSize) || !digest(binding.sha256))
    throw bindingError("CARD_ASSET_METADATA_MISSING", binding);
  const bytes = checkedBytes(root, binding, policy, workspace);
  if (bytes.length !== binding.byteSize)
    throw bindingError(
      "CARD_ASSET_SIZE_MISMATCH",
      binding,
      `${bytes.length} != ${binding.byteSize}`,
    );
  if (sha(bytes) !== binding.sha256)
    throw bindingError("CARD_ASSET_HASH_MISMATCH", binding);
  return bytes;
}
/** Read-only inventory: incomplete observations never authorize packaging. */
export async function collectCardAssetBindings({
  root = repositoryRoot,
  verifyFiles = true,
  requireComplete = true,
} = {}) {
  root = path.resolve(root);
  const workspace = verifyFiles ? readCardAssetWorkspace({ root }) : null;
  const config = json(root, "scripts/card-image-manifests.json");
  const policy = json(root, "scripts/release-product-boundary.json");
  const localized = json(root, "data/card-assets/localized/de/cards.de.json");
  const issues = [],
    bindings = [],
    collections = [],
    byCard = new Map(),
    byPrinting = new Map(),
    byLocalized = new Map(),
    byIdentity = new Map();
  const addIssue = (code, binding, detail) =>
    issues.push({
      code,
      sourcePath: binding?.sourcePath ?? null,
      printingId: binding?.printingId ?? null,
      language: binding?.language ?? null,
      detail,
    });
  const familyIds = new Set();
  for (const family of config.families ?? []) {
    if (!/^[a-z0-9-]+$/.test(family.id ?? "") || familyIds.has(family.id))
      throw Error(`CARD_ASSET_FAMILY_INVALID:${family.id}`);
    familyIds.add(family.id);
    const sourcePath = `data/card-assets/${family.id}/cards.images.json`,
      assetDirectory = `generated-${family.id}`;
    const data = json(root, sourcePath);
    if (
      classifyPath(sourcePath, policy) !== "product_optional" ||
      data.schemaVersion !== family.schemaVersion ||
      data.imageFormat !== "full_card" ||
      !Array.isArray(data.cards) ||
      data.cards.length !== family.cardCount ||
      !Array.isArray(family.languages) ||
      !family.languages.includes("en") ||
      new Set(family.languages).size !== family.languages.length ||
      family.languages.some((l) => !languages.includes(l)) ||
      (data.schemaVersion === "generated-set-card-images-v1"
        ? data.setId !== family.id
        : data.schemaVersion !== "generated-card-images-v1" ||
          data.status !== "complete" ||
          data.assetDirectory !== assetDirectory)
    )
      throw Error(`CARD_ASSET_MANIFEST_INVALID:${sourcePath}`);
    collections.push({ assetDirectory, data });
    for (const card of data.cards) {
      if (
        !Number.isSafeInteger(card.cardId) ||
        card.cardId <= 0 ||
        !/^[a-z0-9_-]+$/.test(card.printingId ?? "") ||
        byCard.has(card.cardId) ||
        byPrinting.has(card.printingId)
      )
        throw Error(`CARD_ASSET_DUPLICATE_OR_INVALID_CARD:${card.printingId}`);
      byCard.set(card.cardId, { card, family: family.id });
      byPrinting.set(card.printingId, card.cardId);
      for (const lang of new Set([
        ...family.languages,
        ...languages.filter((l) => Object.hasOwn(card, l)),
      ])) {
        const face = card[lang];
        if (
          !face ||
          !digest(face.sha256) ||
          face.file !==
            `${assetDirectory}/${card.printingId}-${lang}-${face.sha256.slice(0, 16)}.webp` ||
          typeof card.title?.[lang] !== "string" ||
          !card.title[lang].trim()
        )
          throw Error(`CARD_ASSET_EDITION_INVALID:${card.printingId}/${lang}`);
      }
    }
  }
  for (const card of localized.cards ?? []) {
    if (card.displayOnly !== true) continue;
    if (
      byLocalized.has(card.cardId) ||
      !Number.isSafeInteger(card.cardId) ||
      !/^[a-z0-9_-]+$/.test(card.printingId ?? "") ||
      card.rendered?.full !== `rendered/full/${card.printingId}.webp`
    )
      throw Error(`CARD_ASSET_LOCALIZED_INVALID:${card.printingId}`);
    const parent = byCard.get(card.cardId);
    if (!parent || parent.card.printingId !== card.printingId || parent.card.de)
      throw Error(`CARD_ASSET_LOCALIZED_BINDING_INVALID:${card.printingId}`);
    byLocalized.set(card.cardId, card);
  }
  for (const identity of config.systemIdentities ?? []) {
    if (
      byIdentity.has(identity.cardId) ||
      !Number.isSafeInteger(identity.cardId) ||
      identity.file !== `generated-identities/${identity.printingId}.webp`
    )
      throw Error(`CARD_ASSET_IDENTITY_INVALID:${identity.printingId}`);
    byIdentity.set(identity.cardId, identity);
  }
  const { createRuntimeCardsById } = await tsImport(
    pathToFileURL(path.join(root, "packages/catalog/src/index.ts")).href,
    import.meta.url,
  );
  const cards = Object.values(createRuntimeCardsById()).filter(
    (card) => card.setId !== "testset",
  );
  const seen = new Set(),
    usedCards = new Set(),
    usedLocalized = new Set(),
    usedIdentities = new Set();
  function collect(binding) {
    if (seen.has(binding.logicalPath))
      throw bindingError("CARD_ASSET_DUPLICATE_PATH", binding);
    seen.add(binding.logicalPath);
    const complete = positiveBytes(binding.byteSize) && digest(binding.sha256);
    if (!complete)
      addIssue(
        "CARD_ASSET_METADATA_MISSING",
        binding,
        "Leading manifest requires byteSize and SHA-256",
      );
    if (verifyFiles) {
      try {
        if (complete) readVerifiedCardAsset(root, binding, policy, workspace);
        else {
          const bytes = checkedBytes(root, binding, policy, workspace);
          const measured = { byteSize: bytes.length, sha256: sha(bytes) };
          if (digest(binding.sha256) && binding.sha256 !== measured.sha256)
            throw bindingError("CARD_ASSET_HASH_MISMATCH", binding);
          binding.observed = measured;
        }
      } catch (error) {
        addIssue(
          error.code ?? "CARD_ASSET_READ_FAILED",
          binding,
          error.message,
        );
      }
    }
    bindings.push(binding);
  }
  for (const current of cards) {
    const { catalogCardId: id, printingId } = current;
    if (current.setId === "system" && current.type === "identity") {
      const identity = byIdentity.get(id);
      if (identity && identity.printingId !== printingId)
        throw Error(`CARD_ASSET_IDENTITY_BINDING_INVALID:${printingId}`);
      usedIdentities.add(id);
      const logicalPath = `generated-identities/${printingId}.webp`;
      collect({
        catalogCardId: id,
        printingId,
        language: "identity",
        family: "system",
        logicalPath,
        sourcePath: generatedPrefix + logicalPath,
        byteSize: identity?.byteSize ?? null,
        sha256: identity?.sha256 ?? null,
      });
      continue;
    }
    const row = byCard.get(id);
    if (!row || row.card.printingId !== printingId)
      throw Error(`CARD_ASSET_REGISTRY_BINDING_INVALID:${printingId}`);
    usedCards.add(id);
    for (const language of languages) {
      const face = row.card[language];
      if (face) {
        collect({
          catalogCardId: id,
          printingId,
          language,
          family: row.family,
          sourcePath: generatedPrefix + face.file,
          logicalPath: face.file,
          byteSize: face.byteSize ?? null,
          sha256: face.sha256,
        });
        continue;
      }
      if (language !== "de")
        throw Error(`CARD_ASSET_EDITION_MISSING:${printingId}/${language}`);
      const german = byLocalized.get(id);
      if (!german) throw Error(`CARD_ASSET_LOCALIZED_MISSING:${printingId}`);
      usedLocalized.add(id);
      collect({
        catalogCardId: id,
        printingId,
        language,
        family: row.family,
        sourcePath: localizedPrefix + german.rendered.full,
        logicalPath: "de/" + german.rendered.full,
        byteSize: german.rendered.fullByteSize ?? null,
        sha256: german.rendered.fullSha256 ?? null,
      });
    }
  }
  if (
    usedCards.size !== byCard.size ||
    usedLocalized.size !== byLocalized.size ||
    [...byIdentity.keys()].some((id) => !usedIdentities.has(id))
  )
    throw Error("CARD_ASSET_UNBOUND_MANIFEST_ENTRY");
  const browserPath = "data/card-assets/browser-display-assets.json";
  const expectedBrowser = browserDisplayAssetsSource({
    localizedDeCardSkinData: localized,
    fullCardImageCollections: collections,
    systemIdentities: config.systemIdentities,
  });
  try {
    if (
      readFileSync(path.join(root, browserPath), "utf8").replaceAll(
        "\r\n",
        "\n",
      ) !== expectedBrowser
    )
      addIssue(
        "CARD_ASSET_BROWSER_STALE",
        { sourcePath: browserPath },
        "Run assets:activate after verified leading updates",
      );
  } catch (error) {
    addIssue(
      "CARD_ASSET_BROWSER_UNAVAILABLE",
      { sourcePath: browserPath },
      error.message,
    );
  }
  bindings.sort((a, b) =>
    a.logicalPath < b.logicalPath ? -1 : a.logicalPath > b.logicalPath ? 1 : 0,
  );
  if (requireComplete && issues.length)
    throw Object.assign(
      new Error(
        `CARD_ASSET_INCOMPLETE:${issues[0].code}:${issues[0].sourcePath} (${issues.length} issues)`,
      ),
      { issues },
    );
  return { schemaVersion: bindingSchemaVersion, bindings, issues };
}
