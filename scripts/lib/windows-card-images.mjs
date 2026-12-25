import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  collectCardAssetBindings,
  readVerifiedCardAsset,
} from "./card-asset-bindings.mjs";
import { tsImport } from "tsx/esm/api";
import { classifyPath } from "../check-release-product-boundary.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const generated = "data/local-assets/card-images/";
const localized = "data/card-assets/localized/de/";
export const imagePrefix = "app/netgrid-images/";

// The German display skins and the two system identities predate the
// per-edition SHA-256 fields. Bind these files to the release checkout.
function committedImages(root) {
  const tree = execFileSync(
    "git",
    [
      "ls-tree",
      "-r",
      "HEAD",
      localized + "rendered/full",
      generated + "generated-identities",
    ],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  return new Map(
    tree
      .trimEnd()
      .split("\n")
      .map((line) => {
        const [entry, file] = line.split("\t");
        return [file, entry.split(" ")[2]];
      }),
  );
}

// Use the same card and printing bindings as the web route. Never scan
// personal data or ship the entire local-assets directory.
export async function windowsCardImages(
  policy,
  outputRoot,
  { root: assetRoot = root, bindingMode } = {},
) {
  const root = path.resolve(assetRoot);
  const config = JSON.parse(
    readFileSync(path.join(root, "scripts/card-image-manifests.json"), "utf8"),
  );
  const mode =
    bindingMode === undefined ? config.windowsBindingMode : bindingMode;
  if (mode !== "legacy" && mode !== "verified")
    throw new Error("windows_card_image_binding_mode_invalid:" + mode);
  if (mode === "verified") {
    const { bindings } = await collectCardAssetBindings({
      root,
      verifyFiles: false,
      requireComplete: true,
    });
    const images = new Map();
    for (const binding of bindings) {
      const bytes = readVerifiedCardAsset(root, binding, policy);
      const destination = imagePrefix + binding.logicalPath;
      if (images.has(destination))
        throw new Error(
          "windows_card_image_binding_invalid:" + binding.sourcePath,
        );
      if (outputRoot) {
        const out = path.join(outputRoot, destination);
        mkdirSync(path.dirname(out), { recursive: true });
        writeFileSync(out, bytes, { flag: "wx" });
      }
      images.set(destination, {
        id: binding.catalogCardId,
        language: binding.language === "identity" ? "en" : binding.language,
        sha256: binding.sha256,
      });
    }
    if (!images.size) throw new Error("windows_card_images_empty");
    return images;
  }
  // Explicit legacy path, retained until the local equality gate approves the
  // verified mode. The verified branch never invokes Git or falls back here.

  const { createRuntimeCardsById } = await tsImport(
    pathToFileURL(path.join(root, "packages/catalog/src/index.ts")).href,
    import.meta.url,
  );
  const {
    fullCardImageAsset,
    localizedDeCardImagePath,
    GENERATED_CARD_IMAGES,
  } = await tsImport(
    pathToFileURL(
      path.join(root, "apps/web/features/cards/card-image-manifest.ts"),
    ).href,
    import.meta.url,
  );
  const committed = committedImages(root);
  const images = new Map();
  function add(card, language, file, target, digest) {
    const source = path.join(root, file);
    const destination = imagePrefix + target;
    if (
      classifyPath(file, policy) !== "product_optional" ||
      images.has(destination)
    )
      throw new Error("windows_card_image_binding_invalid:" + file);
    if (!lstatSync(source).isFile() || realpathSync(source) !== source)
      throw new Error("windows_card_image_source_invalid:" + file);
    const bytes = readFileSync(source);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (
      digest
        ? sha256 !== digest
        : createHash("sha1")
            .update("blob " + bytes.length + "\0")
            .update(bytes)
            .digest("hex") !== committed.get(file)
    )
      throw new Error("windows_card_image_hash_mismatch:" + file);
    if (outputRoot) {
      const out = path.join(outputRoot, destination);
      mkdirSync(path.dirname(out), { recursive: true });
      writeFileSync(out, bytes, { flag: "wx" });
    }
    images.set(destination, { id: card.catalogCardId, language, sha256 });
  }
  for (const card of Object.values(createRuntimeCardsById())) {
    if (card.setId === "testset") continue;
    const { catalogCardId: id, printingId } = card;
    if (!/^[a-z0-9_-]+$/.test(printingId))
      throw new Error("windows_card_printing_invalid:" + id);
    if (card.setId === "system" && card.type === "identity") {
      const file = GENERATED_CARD_IMAGES[printingId];
      if (file !== "generated-identities/" + printingId + ".webp")
        throw new Error("windows_card_identity_missing:" + id);
      add(card, "en", generated + file, file);
      continue;
    }
    for (const language of ["de", "en", "fr"]) {
      const asset = fullCardImageAsset(id, language);
      if (
        asset &&
        asset.printingId === printingId &&
        /^generated-[a-z0-9-]+\/[a-z0-9_-]+\.webp$/.test(asset.file)
      ) {
        add(card, language, generated + asset.file, asset.file, asset.sha256);
      } else if (
        language === "de" &&
        !asset &&
        localizedDeCardImagePath(printingId) ===
          "rendered/full/" + printingId + ".webp"
      ) {
        const file = localizedDeCardImagePath(printingId);
        add(card, language, localized + file, "de/" + file);
      } else
        throw new Error(
          "windows_card_image_missing:" + printingId + "/" + language,
        );
    }
  }
  if (!images.size) throw new Error("windows_card_images_empty");
  return images;
}
