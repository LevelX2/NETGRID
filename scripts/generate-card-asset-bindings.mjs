import { readFileSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import { windowsCardImages, imagePrefix } from "./lib/windows-card-images.mjs";
import { activateCardImageManifests } from "./activate-card-image-manifests.mjs";
const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const json = (root, file) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const configPath = "scripts/card-image-manifests.json",
  localizedPath = "data/card-assets/localized/de/cards.de.json";
const compare = (bindings, selection) => {
  if (selection.size !== bindings.length)
    throw Error("CARD_ASSET_LEGACY_COUNT_MISMATCH");
  for (const binding of bindings) {
    const actual = selection.get(imagePrefix + binding.logicalPath);
    if (
      !actual ||
      actual.id !== binding.catalogCardId ||
      actual.language !==
        (binding.language === "identity" ? "en" : binding.language) ||
      actual.sha256 !== binding.sha256
    )
      throw Error(`CARD_ASSET_LEGACY_BINDING_MISMATCH:${binding.sourcePath}`);
  }
};
async function writeJsonBatch(root, outputs) {
  const { format } = await import("prettier");
  const staged = [];
  try {
    for (const [file, data] of outputs) {
      const destination = path.join(root, file),
        temporary = destination + `.${randomUUID()}.next`;
      const source = await format(JSON.stringify(data, null, 2), {
        parser: "json",
      });
      writeFileSync(temporary, source, {
        flag: "wx",
      });
      staged.push({ destination, temporary });
    }
    for (const { destination, temporary } of staged)
      renameSync(temporary, destination);
  } finally {
    for (const { temporary } of staged)
      try {
        unlinkSync(temporary);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
  }
}
/** Local migration. Without --write it only proves the old selection against
 * actual WebP bytes. Writing is limited to leading JSON plus activation's
 * existing generated outputs. Switching Windows requires a separate --enable.
 */
export async function generateCardAssetBindings({
  root = repositoryRoot,
  write = false,
  enable = false,
} = {}) {
  if (enable && !write) throw Error("CARD_ASSET_ENABLE_REQUIRES_WRITE");
  const policy = json(root, "scripts/release-product-boundary.json"),
    config = json(root, configPath);
  if (!["legacy", "verified"].includes(config.windowsBindingMode))
    throw Error(
      "windows_card_image_binding_mode_invalid:" + config.windowsBindingMode,
    );
  const wasVerified = config.windowsBindingMode === "verified";
  const inventory = await collectCardAssetBindings({
    root,
    verifyFiles: true,
    requireComplete: false,
  });
  const bad = inventory.issues.filter(
    (issue) => issue.code !== "CARD_ASSET_METADATA_MISSING",
  );
  if (bad.length)
    throw Object.assign(
      Error(`CARD_ASSET_MIGRATION_FAILED:${bad[0].code}:${bad[0].sourcePath}`),
      { issues: bad },
    );
  const bindings = inventory.bindings.map((binding) => {
    const { observed, ...base } = binding;
    // Only fill missing metadata. An invalid declaration is not permission
    // to bind the bytes currently found at a fixed path.
    if (
      (base.sha256 !== null && !/^[a-f0-9]{64}$/.test(base.sha256)) ||
      (base.byteSize !== null && base.byteSize !== (observed ?? base).byteSize)
    )
      throw Error(`CARD_ASSET_METADATA_INVALID:${base.sourcePath}`);
    if (wasVerified && !base.sha256)
      throw Error(
        `CARD_ASSET_FIXED_SOURCE_NEEDS_EXPLICIT_BINDING:${base.sourcePath}`,
      );
    const merged = { ...base, ...observed };
    if (
      !merged.sha256 ||
      !Number.isSafeInteger(merged.byteSize) ||
      merged.byteSize <= 0
    )
      throw Error(`CARD_ASSET_MIGRATION_MISSING:${binding.sourcePath}`);
    return merged;
  });
  // This is the explicitly authorized one-time migration gate, not a fallback
  // inside the new Windows package selector. Old fixed paths must still match
  // their committed Git blobs; generated paths still use their full SHA-256.
  let legacyExact = null;
  if (!wasVerified) {
    const legacy = await windowsCardImages(policy, undefined, {
      root,
      bindingMode: "legacy",
    });
    compare(bindings, legacy);
    legacyExact = true;
  }
  const summary = {
    bindings: bindings.length,
    bytes: bindings.reduce((n, b) => n + b.byteSize, 0),
    legacyExact,
    verifiedExact: null,
    write,
    enabled: wasVerified,
  };
  if (!write) {
    if (wasVerified) {
      compare(bindings, await windowsCardImages(policy, undefined, { root }));
      summary.verifiedExact = true;
    }
    return summary;
  }
  const byKey = new Map(
    bindings.map((b) => [`${b.catalogCardId}/${b.language}`, b]),
  );
  const outputs = [];
  for (const family of config.families) {
    const file = `data/card-assets/${family.id}/cards.images.json`,
      data = json(root, file);
    for (const card of data.cards)
      for (const language of ["de", "en", "fr"])
        if (card[language])
          card[language].byteSize = byKey.get(
            `${card.cardId}/${language}`,
          ).byteSize;
    outputs.push([file, data]);
  }
  const localized = json(root, localizedPath);
  for (const card of localized.cards.filter((c) => c.displayOnly === true)) {
    const binding = byKey.get(`${card.cardId}/de`);
    card.rendered.fullByteSize = binding.byteSize;
    card.rendered.fullSha256 = binding.sha256;
  }
  outputs.push([localizedPath, localized]);
  config.systemIdentities = bindings
    .filter((b) => b.language === "identity")
    .map((b) => ({
      cardId: b.catalogCardId,
      printingId: b.printingId,
      file: b.logicalPath,
      byteSize: b.byteSize,
      sha256: b.sha256,
    }));
  // Until verified equality is separately confirmed the legacy selector remains default.
  config.windowsBindingMode = wasVerified ? "verified" : "legacy";
  outputs.push([configPath, config]);
  await writeJsonBatch(root, outputs);
  await activateCardImageManifests({ root });
  const verified = await windowsCardImages(policy, undefined, {
    root,
    bindingMode: "verified",
  });
  compare(bindings, verified);
  summary.verifiedExact = true;
  if (enable) {
    config.windowsBindingMode = "verified";
    await writeJsonBatch(root, [[configPath, config]]);
    summary.enabled = true;
  }
  return summary;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  if (args.some((arg) => !["--write", "--enable"].includes(arg)))
    throw Error("Expected [--write] [--enable].");
  generateCardAssetBindings({
    write: args.includes("--write"),
    enable: args.includes("--enable"),
  })
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
