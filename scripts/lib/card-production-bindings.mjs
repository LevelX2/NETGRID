import { readCardAssetWorkspace } from "./card-asset-workspace.mjs";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateAssetImage } from "./card-asset-image-validation.mjs";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
export const productionBindingsSchema = "netgrid-card-production-bindings-v1";
const configPath = "scripts/card-image-manifests.json";
const localizedPath = "data/card-assets/localized/de/cards.de.json";
const studioRoot = "docs/ui-designsets/maintenance-window-studio/art/";
const studioPath = studioRoot + "manifest.json";
const frenchRoot = "docs/ui-designsets/french-card-shells/";
const cropPath = frenchRoot + "maintenance-window/crop-provenance.json";
const cropRoot = "data/card-assets/french-card-shells/maintenance-window/art/";
const livePrefix = "data/local-assets/card-images/";
const mwId = "maintenance-window";
const reserveHall = "maintenance_window_mw-c69";
const preservationDocument =
  "docs/architecture/card-asset-retention-2026-07-10.md";
const runnerFamilies = new Set([
  "runner-preps",
  "runner-programs",
  "runner-hardware",
  "runner-resources",
]);
const corpFamilies = new Set([
  "corporation-ice",
  "corporation-nodes",
  "corporation-agendas",
  "corporation-upgrades",
  "corporation-operations",
]);
const independentFamilies = new Set([
  ...runnerFamilies,
  "repeat-intrusion-patterns",
  "chrysalid-matrix",
]);
const digest = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const identifier = (value) =>
  typeof value === "string" && /^[a-z0-9_-]+$/.test(value);
const familyIdentifier = (value) =>
  typeof value === "string" && /^[a-z0-9-]+$/.test(value);
const positive = (value) => Number.isSafeInteger(value) && value > 0;
const sha = (value) => createHash("sha256").update(value).digest("hex");
const safePath = (value) =>
  typeof value === "string" &&
  /^[a-z0-9_.\/-]+$/.test(value) &&
  path.posix.normalize(value) === value &&
  !value.startsWith("/") &&
  !value
    .split("/")
    .some((part) => part === "" || part === "." || part === "..");
const pngName = (value) =>
  typeof value === "string" && /^[a-z0-9][a-z0-9_.-]*\.png$/.test(value);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortBindings = (a, b) =>
  cmp(a.printingId, b.printingId) ||
  cmp(a.role, b.role) ||
  cmp(a.logicalPath, b.logicalPath);
function fail(code, item, detail = "") {
  const name =
    typeof item === "string"
      ? item
      : (item?.sourcePath ?? item?.printingId ?? "unknown");
  throw Object.assign(
    new Error(`CARD_PRODUCTION_${code}:${name}${detail ? ":" + detail : ""}`),
    {
      code: "CARD_PRODUCTION_" + code,
      sourcePath: typeof item === "string" ? item : (item?.sourcePath ?? null),
      printingId: typeof item === "string" ? null : (item?.printingId ?? null),
    },
  );
}
function must(condition, code, item, detail) {
  if (!condition) fail(code, item, detail);
}
function regularFile(root, relative) {
  must(safePath(relative), "PATH_INVALID", relative);
  const base = realpathSync(root);
  const file = path.resolve(base, relative);
  must(file.startsWith(base + path.sep), "PATH_INVALID", relative);
  try {
    must(
      lstatSync(file).isFile() && realpathSync(file) === file,
      "SOURCE_INVALID",
      relative,
    );
  } catch (error) {
    if (error.code === "ENOENT") fail("FILE_MISSING", relative);
    throw error;
  }
  return file;
}
function json(root, file) {
  try {
    return JSON.parse(readFileSync(regularFile(root, file), "utf8"));
  } catch (error) {
    if (error.code?.startsWith("CARD_PRODUCTION_")) throw error;
    fail("MANIFEST_INVALID", file, error.message);
  }
}
function rowsByPrinting(rows, manifest) {
  must(Array.isArray(rows), "MANIFEST_INVALID", manifest);
  const by = new Map();
  for (const row of rows) {
    must(
      row && identifier(row.printingId) && !by.has(row.printingId),
      "DUPLICATE_OR_INVALID_PRINTING",
      row ?? manifest,
    );
    by.set(row.printingId, row);
  }
  return by;
}
function fullSourcePath(printingId, language, hash) {
  must(
    identifier(printingId) && digest(hash) && ["de", "en"].includes(language),
    "FULL_SOURCE_INVALID",
    { printingId },
  );
  return (
    livePrefix +
    `generated-maintenance-window/${printingId}-${language}-${hash.slice(0, 16)}.webp`
  );
}
function cropValid(crop) {
  return (
    crop &&
    Object.keys(crop).sort().join(",") === "height,left,top,width" &&
    Number.isSafeInteger(crop.left) &&
    crop.left >= 0 &&
    Number.isSafeInteger(crop.top) &&
    crop.top >= 0 &&
    positive(crop.width) &&
    positive(crop.height) &&
    crop.left + crop.width <= 756 &&
    crop.top + crop.height <= 1056
  );
}
function normalizedCrop(crop) {
  return {
    left: crop.left,
    top: crop.top,
    width: crop.width,
    height: crop.height,
  };
}
/** A role-specific root allowlist. It is not a freestanding authorization:
 * the exact tuple must also be present in collectProductionBindings(). */
export function validateProductionPath(binding) {
  const {
    printingId,
    role,
    sourcePath,
    logicalPath,
    format,
    sha256,
    provenance,
  } = binding;
  must(
    identifier(printingId) &&
      safePath(sourcePath) &&
      sourcePath === logicalPath &&
      digest(sha256) &&
      provenance &&
      typeof provenance === "object" &&
      !Array.isArray(provenance),
    "PATH_INVALID",
    binding,
  );
  if (role === "art") {
    const roots = [...independentFamilies].map(
      (f) => `data/card-assets/${f}/art/`,
    );
    roots.push("data/card-assets/localized/de/art/", studioRoot);
    const regular = roots.some((prefix) => {
      if (
        !sourcePath.startsWith(prefix) ||
        !pngName(sourcePath.slice(prefix.length))
      )
        return false;
      if (prefix === studioRoot)
        return (
          provenance.kind === "studio" &&
          provenance.manifest === studioPath &&
          ["sha256", "artifactHash"].includes(provenance.selection) &&
          digest(provenance.selectionValue)
        );
      const manifest =
        prefix === "data/card-assets/localized/de/art/"
          ? localizedPath
          : prefix + "manifest.json";
      return provenance.kind === "native" && provenance.manifest === manifest;
    });
    const derived =
      sourcePath === cropRoot + printingId + ".png" &&
      printingId.startsWith("maintenance_window_") &&
      provenance.kind === "crop" &&
      provenance.manifest === cropPath &&
      cropValid(provenance.crop) &&
      digest(provenance.sourceSHA256) &&
      provenance.source ===
        fullSourcePath(printingId, "en", provenance.sourceSHA256);
    must(format === "png" && (regular || derived), "FOREIGN_SOURCE", binding);
  } else if (role === "crop-source") {
    must(
      format === "webp" &&
        printingId.startsWith("maintenance_window_") &&
        sourcePath === fullSourcePath(printingId, "en", sha256) &&
        provenance.kind === "crop-source" &&
        provenance.manifest === cropPath &&
        cropValid(provenance.crop) &&
        provenance.art === cropRoot + printingId + ".png" &&
        digest(provenance.artSHA256),
      "FOREIGN_SOURCE",
      binding,
    );
  } else if (role === "render-source") {
    must(
      format === "webp" &&
        printingId === reserveHall &&
        provenance.kind === "preserved-upper-card" &&
        provenance.rule === "preserve-upper-610" &&
        provenance.document === preservationDocument &&
        provenance.manifest ===
          "data/card-assets/maintenance-window/cards.images.json" &&
        ["de", "en"].includes(provenance.language) &&
        sourcePath === fullSourcePath(printingId, provenance.language, sha256),
      "FOREIGN_SOURCE",
      binding,
    );
  } else fail("ROLE_INVALID", binding);
  return true;
}
function readBound(root, binding, complete, workspace) {
  validateProductionPath(binding);
  if (complete) must(positive(binding.byteSize), "METADATA_MISSING", binding);
  const bytes =
    workspace.mode === "git"
      ? readFileSync(regularFile(root, binding.sourcePath))
      : workspace.resolveProductionImage(binding).bytes;
  must(
    bytes.length > 0 &&
      (binding.byteSize == null || bytes.length === binding.byteSize),
    "SIZE_MISMATCH",
    binding,
    `${bytes.length} != ${binding.byteSize}`,
  );
  must(sha(bytes) === binding.sha256, "HASH_MISMATCH", binding);
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    bytes.readUInt32LE(4) + 8 === bytes.length;
  must(binding.format === "png" ? png : webp, "FORMAT_INVALID", binding);
  return bytes;
}
/** Read exact, previously verified original bytes; never follow a link or fallback. */
export function readVerifiedProductionAsset(
  root,
  binding,
  workspace = readCardAssetWorkspace({ root }),
) {
  return readBound(root, binding, true, workspace);
}
function binding(printingId, role, sourcePath, sha256, metadata, provenance) {
  const format = sourcePath.endsWith(".png") ? "png" : "webp";
  const { byteSize = null, width = null, height = null } = metadata;
  const row = {
    printingId,
    role,
    sourcePath,
    logicalPath: sourcePath,
    format,
    byteSize,
    sha256,
    width,
    height,
    provenance,
  };
  must(
    [byteSize, width, height].every((x) => x == null || positive(x)) &&
      (width == null) === (height == null),
    "METADATA_INVALID",
    row,
  );
  validateProductionPath(row);
  return row;
}
function metadataFor(asset) {
  return {
    byteSize: asset.byteSize ?? null,
    width: asset.width ?? null,
    height: asset.height ?? null,
  };
}
function verifyFrench(french, sourcePath, hash, printingId) {
  must(
    french.row.art === sourcePath && french.row.artSHA256 === hash,
    "FRENCH_BINDING_MISMATCH",
    { printingId, sourcePath },
    french.manifest,
  );
}
function getExactRawManifest(root, family, cards) {
  const manifest = `data/card-assets/${family}/art/manifest.json`;
  const content = json(root, manifest),
    by = rowsByPrinting(content.assets, manifest);
  must(
    by.size === cards.length && cards.every((c) => by.has(c.printingId)),
    "ART_MANIFEST_SCOPE",
    manifest,
  );
  if (family === "chrysalid-matrix") {
    must(
      Array.isArray(content.publishedPrintings) &&
        new Set(content.publishedPrintings).size === cards.length &&
        content.publishedPrintings.length === cards.length &&
        cards.every((c) => content.publishedPrintings.includes(c.printingId)),
      "ART_MANIFEST_SCOPE",
      manifest,
    );
  }
  return { manifest, by, content };
}
function frenchManifests(root, sets, cards) {
  const result = new Map();
  function add(manifest, setId) {
    const data = json(root, manifest);
    must(
      data.schemaVersion === "french-titleless-card-shells-v1" &&
        data.setId === setId &&
        data.locale === "fr",
      "FRENCH_MANIFEST_INVALID",
      manifest,
    );
    const rows = rowsByPrinting(data.cards, manifest);
    for (const [id, row] of rows) {
      const current = cards.get(id);
      must(
        current &&
          current.set === setId &&
          current.row.cardId === row.cardDefinitionId &&
          !result.has(id) &&
          safePath(row.art) &&
          digest(row.artSHA256),
        "FRENCH_BINDING_INVALID",
        { printingId: id, sourcePath: row.art },
        manifest,
      );
      result.set(id, { row, manifest });
    }
    return data;
  }
  for (const setId of [...sets].sort()) {
    const main = add(frenchRoot + setId + "/manifest.json", setId);
    if (setId === mwId) {
      const preserved = main.publishedFrenchPrintingsPreserved;
      must(
        Array.isArray(preserved) &&
          new Set(preserved).size === preserved.length &&
          preserved.every(
            (id) => cards.get(id)?.set === mwId && !result.has(id),
          ),
        "FRENCH_PRESERVED_INVALID",
        setId,
      );
      if (preserved.length) {
        const extra = add(
          frenchRoot + "maintenance-window-argus/manifest.json",
          setId,
        );
        must(
          extra.cards.length === preserved.length &&
            extra.cards.every((c) => preserved.includes(c.printingId)),
          "FRENCH_PRESERVED_INVALID",
          setId,
        );
      }
    }
  }
  must(
    result.size === cards.size &&
      [...cards.keys()].every((id) => result.has(id)),
    "FRENCH_MANIFEST_SCOPE",
    configPath,
  );
  return result;
}
function bindIndependent(family, card, familyData, authority, french) {
  const a = authority.by.get(card.printingId);
  must(
    a && pngName(a.file) && digest(a.sha256),
    "ART_BINDING_INVALID",
    card,
    authority.manifest,
  );
  const source = `data/card-assets/${family}/art/${a.file}`;
  if (runnerFamilies.has(family)) {
    must(
      a.cardId === card.cardId &&
        a.sourceSetId === card.sourceSetId &&
        card.artwork?.file === "art/" + a.file &&
        card.artwork.sha256 === a.sha256,
      "ART_BINDING_MISMATCH",
      card,
      authority.manifest,
    );
  } else if (family === "repeat-intrusion-patterns") {
    must(
      familyData.artworkBindingsByPrinting?.[card.printingId] ===
        sha(JSON.stringify(a)),
      "ART_BINDING_MISMATCH",
      card,
      authority.manifest,
    );
  } else {
    must(
      (card.artworkSHA256 == null || card.artifactHash == null) &&
        digest(card.artworkSHA256 ?? card.artifactHash) &&
        (card.artworkSHA256 != null
          ? card.artworkSHA256 === a.sha256
          : card.artifactHash === a.artifactHash),
      "ART_BINDING_MISMATCH",
      card,
      authority.manifest,
    );
  }
  verifyFrench(french, source, a.sha256, card.printingId);
  return binding(card.printingId, "art", source, a.sha256, metadataFor(a), {
    kind: "native",
    manifest: authority.manifest,
    activeManifest: `data/card-assets/${family}/cards.images.json`,
    frenchManifest: french.manifest,
    ...(family === "repeat-intrusion-patterns"
      ? {
          rendererBinding:
            familyData.artworkBindingsByPrinting[card.printingId],
        }
      : {}),
    ...(card.artifactHash != null ? { artifactHash: card.artifactHash } : {}),
  });
}
function bindCorp(card, german, family, french) {
  must(
    german &&
      german.cardId === card.cardId &&
      german.sourceSetId === card.sourceSetId &&
      german.displayOnly === true &&
      typeof german.art === "string" &&
      german.art.startsWith("art/") &&
      pngName(german.art.slice(4)) &&
      digest(german.artGeneration?.sha256),
    "LOCALIZED_BINDING_INVALID",
    card,
    localizedPath,
  );
  const source = "data/card-assets/localized/de/" + german.art,
    hash = german.artGeneration.sha256;
  must(
    card.artwork?.file === source && card.artwork.sha256 === hash,
    "ART_BINDING_MISMATCH",
    card,
    localizedPath,
  );
  verifyFrench(french, source, hash, card.printingId);
  return binding(
    card.printingId,
    "art",
    source,
    hash,
    metadataFor(german.artGeneration),
    {
      kind: "native",
      manifest: localizedPath,
      activeManifest: `data/card-assets/${family}/cards.images.json`,
      frenchManifest: french.manifest,
    },
  );
}
function bindMw(card, studio, crops, french) {
  const id = card.printingId,
    activeManifest = "data/card-assets/maintenance-window/cards.images.json";
  const raw = card.artworkSHA256 != null;
  const key = raw ? "sha256" : "artifactHash",
    expected = raw ? card.artworkSHA256 : card.artifactHash;
  must(
    (card.artworkSHA256 == null || card.artifactHash == null) &&
      digest(expected),
    "ART_BINDING_INVALID",
    card,
    activeManifest,
  );
  const possible = studio.filter((a) => a[key] === expected);
  const c = crops.get(id);
  if (possible.length) {
    const matches = possible.filter(
      (a) =>
        studioRoot + a.file === french.row.art &&
        a.sha256 === french.row.artSHA256 &&
        (a.printingId == null || a.printingId === id),
    );
    must(
      matches.length === 1 && !c,
      "STUDIO_BINDING_AMBIGUOUS",
      card,
      studioPath,
    );
    const a = matches[0];
    must(
      pngName(a.file) && digest(a.sha256),
      "STUDIO_BINDING_INVALID",
      card,
      studioPath,
    );
    return [
      binding(id, "art", studioRoot + a.file, a.sha256, metadataFor(a), {
        kind: "studio",
        manifest: studioPath,
        activeManifest,
        frenchManifest: french.manifest,
        selection: key,
        selectionValue: expected,
        studioAssetId: a.id,
      }),
    ];
  }
  must(
    !raw &&
      c &&
      c.differentPixels === 0 &&
      cropValid(c.crop) &&
      digest(c.sourceSHA256) &&
      digest(c.artSHA256) &&
      c.art === cropRoot + id + ".png" &&
      c.source === fullSourcePath(id, "en", c.sourceSHA256),
    "CROP_PROVENANCE_INVALID_OR_MISSING",
    card,
    cropPath,
  );
  verifyFrench(french, c.art, c.artSHA256, id);
  const crop = normalizedCrop(c.crop);
  const result = [
    binding(
      id,
      "art",
      c.art,
      c.artSHA256,
      { width: crop.width, height: crop.height },
      {
        kind: "crop",
        manifest: cropPath,
        activeManifest,
        frenchManifest: french.manifest,
        artifactHash: expected,
        source: c.source,
        sourceSHA256: c.sourceSHA256,
        crop,
      },
    ),
    binding(
      id,
      "crop-source",
      c.source,
      c.sourceSHA256,
      { width: 756, height: 1056 },
      {
        kind: "crop-source",
        manifest: cropPath,
        art: c.art,
        artSHA256: c.artSHA256,
        crop,
      },
    ),
  ];
  if (id === reserveHall) {
    for (const language of ["de", "en"]) {
      const face = card[language];
      must(
        face &&
          digest(face.sha256) &&
          livePrefix + face.file === fullSourcePath(id, language, face.sha256),
        "RENDER_SOURCE_MISSING",
        card,
        language,
      );
      result.push(
        binding(
          id,
          "render-source",
          livePrefix + face.file,
          face.sha256,
          { byteSize: face.byteSize ?? null, width: 756, height: 1056 },
          {
            kind: "preserved-upper-card",
            manifest: activeManifest,
            document: preservationDocument,
            language,
            rule: "preserve-upper-610",
          },
        ),
      );
    }
  }
  return result;
}

/** Collect the current printing→production authorities, never scan directories.
 * Metadata-only mode does not touch image files. Incomplete actual-byte
 * observations cannot authorize publication or packaging. */
export async function collectProductionBindings({
  root = repositoryRoot,
  verifyFiles = true,
  requireComplete = true,
} = {}) {
  root = path.resolve(root);
  const workspace = verifyFiles ? readCardAssetWorkspace({ root }) : null;
  const config = json(root, configPath);
  must(
    Array.isArray(config.families) && config.families.length > 0,
    "CONFIG_INVALID",
    configPath,
  );
  const families = new Map(),
    cards = new Map(),
    cardIds = new Set(),
    sets = new Set();
  for (const family of config.families) {
    const id = family?.id;
    must(
      familyIdentifier(id) &&
        !families.has(id) &&
        (independentFamilies.has(id) || corpFamilies.has(id) || id === mwId),
      "FAMILY_INVALID",
      configPath,
      id,
    );
    const manifest = `data/card-assets/${id}/cards.images.json`,
      data = json(root, manifest);
    const rows = rowsByPrinting(data.cards, manifest);
    must(
      rows.size === family.cardCount &&
        data.schemaVersion === family.schemaVersion &&
        data.imageFormat === "full_card",
      "ACTIVE_MANIFEST_INVALID",
      manifest,
    );
    families.set(id, { data, rows: [...rows.values()] });
    for (const row of rows.values()) {
      const set = row.sourceSetId ?? data.setId;
      must(
        familyIdentifier(set) &&
          positive(row.cardId) &&
          !cardIds.has(row.cardId) &&
          !cards.has(row.printingId),
        "ACTIVE_PRINTING_INVALID",
        row,
        manifest,
      );
      cardIds.add(row.cardId);
      sets.add(set);
      cards.set(row.printingId, { row, set });
    }
  }
  const french = frenchManifests(root, sets, cards);
  let localized = new Map(),
    studio = [],
    crops = new Map();
  if ([...families.keys()].some((id) => corpFamilies.has(id))) {
    localized = rowsByPrinting(json(root, localizedPath).cards, localizedPath);
    must(
      [...localized.keys()].every((id) => cards.has(id)),
      "LOCALIZED_BINDING_SCOPE",
      localizedPath,
    );
  }
  if (families.has(mwId)) {
    const data = json(root, studioPath),
      cropData = json(root, cropPath);
    must(
      Array.isArray(data.assets) &&
        data.setId === mwId &&
        cropData.schemaVersion === "netgrid-french-art-crops-v1",
      "STUDIO_MANIFEST_INVALID",
      studioPath,
    );
    studio = data.assets;
    crops = rowsByPrinting(cropData.crops, cropPath);
    must(
      [...crops.keys()].every((id) => cards.get(id)?.set === mwId),
      "CROP_PROVENANCE_SCOPE",
      cropPath,
    );
  }
  const bindings = [],
    issues = [],
    usedLocalized = new Set(),
    pathMetadata = new Map(),
    hashMetadata = new Map(),
    keySet = new Set();
  function add(row) {
    const key = `${row.printingId}\0${row.role}\0${row.sourcePath}`;
    must(!keySet.has(key), "DUPLICATE_BINDING", row);
    keySet.add(key);
    function mergeMetadata(index, key, code) {
      const previous = index.get(key);
      must(
        !previous ||
          (previous.sha256 === row.sha256 &&
            previous.format === row.format &&
            ["byteSize", "width", "height"].every(
              (k) =>
                previous[k] == null || row[k] == null || previous[k] === row[k],
            )),
        code,
        row,
      );
      index.set(key, {
        sha256: row.sha256,
        format: row.format,
        ...Object.fromEntries(
          ["byteSize", "width", "height"].map((k) => [
            k,
            row[k] ?? previous?.[k] ?? null,
          ]),
        ),
      });
    }
    mergeMetadata(pathMetadata, row.sourcePath, "CONFLICTING_PATH_BINDING");
    mergeMetadata(hashMetadata, row.sha256, "CONFLICTING_HASH_BINDING");
    bindings.push(row);
  }
  for (const [family, { data, rows }] of families) {
    const authority = independentFamilies.has(family)
      ? getExactRawManifest(root, family, rows)
      : null;
    if (family === "repeat-intrusion-patterns")
      must(
        Object.keys(data.artworkBindingsByPrinting ?? {}).length ===
          rows.length,
        "ART_MANIFEST_SCOPE",
        authority.manifest,
      );
    for (const card of rows) {
      const id = card.printingId,
        fr = french.get(id);
      if (family === mwId) bindMw(card, studio, crops, fr).forEach(add);
      else if (corpFamilies.has(family)) {
        add(bindCorp(card, localized.get(id), family, fr));
        usedLocalized.add(id);
      } else add(bindIndependent(family, card, data, authority, fr));
    }
  }
  must(
    usedLocalized.size === localized.size,
    "LOCALIZED_BINDING_SCOPE",
    localizedPath,
  );
  bindings.sort(sortBindings);
  const measured = new Map(),
    failed = new Set();
  if (verifyFiles) {
    for (const row of bindings) {
      try {
        let observed = measured.get(row.sourcePath);
        if (!observed) {
          const bytes = readBound(root, row, false, workspace);
          observed = {
            byteSize: bytes.length,
            ...(await validateAssetImage(bytes, row)),
          };
          measured.set(row.sourcePath, observed);
        }
        must(
          ["byteSize", "width", "height"].every(
            (k) => row[k] == null || row[k] === observed[k],
          ),
          "METADATA_MISMATCH",
          row,
        );
        Object.assign(row, observed);
      } catch (error) {
        failed.add(row.sourcePath);
        issues.push({
          code: error.code ?? "CARD_PRODUCTION_READ_FAILED",
          printingId: row.printingId,
          sourcePath: row.sourcePath,
          role: row.role,
          detail: error.message,
        });
      }
    }
    // Provenance is more than filenames: the stored PNG is the actual rectangle
    // of the bound full-card source. Decode only these few source/crop pairs.
    const sharp = createRequire(
      new URL("../../packages/card-images/package.json", import.meta.url),
    )("sharp");
    const rgba = (input) =>
      sharp(input, { failOn: "warning", limitInputPixels: 64 * 1024 * 1024 })
        .toColourspace("srgb")
        .ensureAlpha();
    for (const row of bindings.filter(
      (b) => b.role === "art" && b.provenance.kind === "crop",
    )) {
      const source = bindings.find(
        (b) => b.role === "crop-source" && b.printingId === row.printingId,
      );
      if (failed.has(row.sourcePath) || failed.has(source.sourcePath)) continue;
      try {
        const sourceRaw = await rgba(readBound(root, source, true, workspace))
          .extract(row.provenance.crop)
          .raw()
          .toBuffer();
        const cropRaw = await rgba(readBound(root, row, true, workspace))
          .raw()
          .toBuffer();
        // RGB values of fully transparent pixels do not change visible art.
        must(sourceRaw.length === cropRaw.length, "CROP_SIZE_MISMATCH", row);
        for (let i = 0; i < sourceRaw.length; i += 4)
          if (
            sourceRaw[i + 3] !== cropRaw[i + 3] ||
            (sourceRaw[i + 3] !== 0 &&
              sourceRaw.readUInt32LE(i) !== cropRaw.readUInt32LE(i))
          )
            fail("CROP_PIXELS_MISMATCH", row);
      } catch (error) {
        issues.push({
          code: error.code ?? "CARD_PRODUCTION_CROP_CHECK_FAILED",
          printingId: row.printingId,
          sourcePath: row.sourcePath,
          role: row.role,
          detail: error.message,
        });
      }
    }
  }
  if (requireComplete && issues.length)
    throw Object.assign(
      new Error(
        `CARD_PRODUCTION_INCOMPLETE:${issues[0].code}:${issues[0].sourcePath} (${issues.length} issues)`,
      ),
      { issues },
    );
  return { schemaVersion: productionBindingsSchema, bindings, issues };
}
