import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import {
  windowsSourceInventory,
  imagePrefix,
} from "./lib/windows-card-images.mjs";
import { pruneCardImageDerivatives } from "./prune-card-image-derivatives.mjs";
const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const json = (root, file) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const ordered = (values) => [...new Set(values)].sort();
const image = /\.(?:png|webp|svg|jpe?g)$/i;
const sourcePath = (value, prefix) =>
  typeof value === "string" && image.test(value)
    ? value.startsWith("data/") || value.startsWith("docs/")
      ? value
      : value.startsWith("generated-")
        ? "data/local-assets/card-images/" + value
        : value.startsWith("rendered/") || value.startsWith("art/")
          ? prefix + value
          : null
    : null;
function sourcesIn(value, prefix, output) {
  if (Array.isArray(value)) {
    for (const item of value) sourcesIn(item, prefix, output);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      const file = sourcePath(item, prefix);
      if (file) output.add(file);
      else if (typeof item === "object") sourcesIn(item, prefix, output);
    }
  }
}
function errorRecord(error) {
  return {
    code: error.code ?? "CARD_ASSET_LOCAL_CHECK_UNAVAILABLE",
    file: error.file ?? null,
    message: error.message,
  };
}
/** Only preview, never prune/write. Full actual-byte checks require the real local asset tree. */
export async function cardAssetInventory({
  root = repositoryRoot,
  verifyFiles = true,
} = {}) {
  const inventory = await collectCardAssetBindings({
    root,
    verifyFiles,
    requireComplete: false,
  });
  const config = json(root, "scripts/card-image-manifests.json");
  const policy = json(root, "scripts/release-product-boundary.json");
  const active = new Set(inventory.bindings.map((b) => b.sourcePath));
  const sourceSet = new Set();
  for (const family of config.families) {
    const prefix = `data/card-assets/${family.id}/`;
    sourcesIn(json(root, prefix + "cards.images.json"), prefix, sourceSet);
  }
  sourcesIn(
    json(root, "data/card-assets/localized/de/cards.de.json"),
    "data/card-assets/localized/de/",
    sourceSet,
  );
  const provenancePath =
    "docs/ui-designsets/french-card-shells/maintenance-window/crop-provenance.json";
  const provenance = json(root, provenancePath);
  sourcesIn(provenance, "", sourceSet);
  const olderFull = ordered(
    [...sourceSet].filter(
      (file) =>
        file.endsWith(".webp") &&
        !active.has(file) &&
        file.startsWith("data/local-assets/card-images/generated-"),
    ),
  );
  let tracked = [],
    trackedError = null;
  try {
    tracked = execFileSync("git", ["ls-files", "-z"], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 24_000_000,
      windowsHide: true,
    })
      .split("\0")
      .filter(Boolean);
  } catch (error) {
    trackedError = errorRecord(error);
  }
  // Some families record only an artwork digest in cards.images.json.
  // Include tracked artwork even when the path lives in a studio manifest.
  const designReferences = [];
  for (const file of tracked) {
    if (!image.test(file) || active.has(file)) continue;
    const design = file.startsWith("docs/ui-designsets/");
    if (
      (design || file.startsWith("data/card-assets/")) &&
      file.includes("/art/")
    )
      sourceSet.add(file);
    else if (design && !file.includes("/french-card-shells/"))
      designReferences.push(file);
  }
  const protectedMw = ordered(
    tracked
      .filter(
        (file) =>
          file.includes("maintenance_window_mw-c69") && image.test(file),
      )
      .concat(
        [...sourceSet].filter((file) =>
          file.includes("maintenance_window_mw-c69"),
        ),
      ),
  );
  const frenchShells = ordered(
    tracked.filter(
      (file) => file.includes("french-card-shells/") && image.test(file),
    ),
  );
  for (const file of [...protectedMw, ...frenchShells]) sourceSet.add(file);
  let prunePreview, windowsComparison;
  if (verifyFiles) {
    try {
      const preview = await pruneCardImageDerivatives({ root, write: false });
      const protectedSet = new Set([
        ...sourceSet,
        ...protectedMw,
        ...frenchShells,
      ]);
      prunePreview = {
        status: "preview-only",
        candidates: preview.removed.filter(
          (row) => !protectedSet.has(row.file),
        ),
        protectedCandidates: preview.removed.filter((row) =>
          protectedSet.has(row.file),
        ),
        retained: preview.retained,
      };
    } catch (error) {
      prunePreview = { status: "unavailable", error: errorRecord(error) };
    }
    try {
      const legacy = await windowsSourceInventory(policy, {
        root,
        bindingMode: "legacy",
      });
      const differences = [];
      for (const binding of inventory.bindings) {
        const result = legacy.get(imagePrefix + binding.logicalPath);
        const expected = binding.sha256 ?? binding.observed?.sha256;
        if (
          !result ||
          result.id !== binding.catalogCardId ||
          result.language !==
            (binding.language === "identity" ? "en" : binding.language) ||
          expected !== result.sha256
        )
          differences.push(binding.logicalPath);
      }
      windowsComparison = {
        status: "checked",
        count: legacy.size,
        differences,
        exact: legacy.size === active.size && !differences.length,
      };
    } catch (error) {
      windowsComparison = { status: "unavailable", error: errorRecord(error) };
    }
  } else {
    prunePreview = { status: "not-run-metadata-only" };
    windowsComparison = { status: "not-run-metadata-only" };
  }
  // Evidence-only references in the materialized textual source tree. No
  // deletion candidates are inferred here; only the official prune preview
  // can classify a candidate. Missing files and other worktrees are unknown.
  const referenceTokens = new Map();
  let referenceTextFiles = 0,
    unavailableReferenceFiles = 0;
  for (const file of tracked) {
    if (
      file === "scripts/cleanup-netgrid-obsolete.plan.json" ||
      !/^(?:scripts|tests|apps|packages|docs|data\/card-assets)\//.test(file) ||
      !/\.(?:md|json|mjs|js|ts|tsx|html|css|svg|txt|ps1|yml|yaml)$/.test(file)
    )
      continue;
    let content;
    try {
      content = readFileSync(path.join(root, file), "utf8");
      referenceTextFiles++;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      unavailableReferenceFiles++;
      continue;
    }
    for (const match of content.matchAll(
      /(?:generated-[a-z0-9-]+\/|rendered\/full\/)[a-z0-9_-]+\.(?:png|webp)|[a-z0-9_-]+-(?:de|en|fr)-[a-f0-9]{16}\.(?:png|webp)/g,
    )) {
      if (!referenceTokens.has(match[0]))
        referenceTokens.set(match[0], new Set());
      referenceTokens.get(match[0]).add(file);
    }
  }
  const fixedReferences = [];
  for (const file of tracked) {
    if (
      active.has(file) ||
      !image.test(file) ||
      !/^(?:data\/local-assets\/card-images\/generated-|data\/card-assets\/localized\/de\/rendered\/full\/)/.test(
        file,
      )
    )
      continue;
    const token = file.startsWith("data/local-assets/card-images/")
      ? file.slice("data/local-assets/card-images/".length)
      : file.slice("data/card-assets/localized/de/".length);
    const consumers = ordered([
      ...(referenceTokens.get(token) ?? []),
      ...(referenceTokens.get(path.posix.basename(token)) ?? []),
    ]);
    if (consumers.length) fixedReferences.push({ file, consumers });
  }
  const known = new Set([
    ...active,
    ...sourceSet,
    ...fixedReferences.map((r) => r.file),
    ...(prunePreview.retained ?? []).map((r) => r.file),
    ...(prunePreview.candidates ?? []).map((r) => r.file),
  ]);
  const unknown = ordered(
    tracked.filter(
      (file) =>
        image.test(file) &&
        /^data\/local-assets\/card-images\/generated-|^data\/card-assets\/localized\/de\/rendered\/full\//.test(
          file,
        ) &&
        !known.has(file),
    ),
  );
  const declaredBytes = inventory.bindings.reduce(
      (n, b) => n + (b.byteSize ?? 0),
      0,
    ),
    observedBytes = inventory.bindings.reduce(
      (n, b) => n + (b.observed?.byteSize ?? 0),
      0,
    );
  return {
    ...inventory,
    summary: {
      activeBindings: inventory.bindings.length,
      declaredBytes,
      observedUnboundBytes: observedBytes,
      declaredHashes: inventory.bindings.filter((b) => b.sha256 !== null)
        .length,
      missingMetadata: inventory.issues.filter(
        (i) => i.code === "CARD_ASSET_METADATA_MISSING",
      ).length,
      trackedError,
    },
    sources: ordered([...sourceSet].filter((file) => !active.has(file))),
    designReferences: ordered(designReferences),
    requiredEarlierFullCards: olderFull,
    protectedMwC69: protectedMw,
    protectedFrenchShells: frenchShells,
    fixedReferences,
    referenceScan: {
      readTextFiles: referenceTextFiles,
      unavailableTextFiles: unavailableReferenceFiles,
    },
    prunePreview,
    windowsComparison,
    unknownUses: unknown,
    scope:
      "Selected checkout only; other worktrees and external references not inspected; no deletion authorization.",
  };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--metadata-only"))
    throw Error("Expected [--metadata-only]; no write mode.");
  cardAssetInventory({ verifyFiles: !args.includes("--metadata-only") })
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      if (
        result.issues.length ||
        result.summary.trackedError ||
        (!args.includes("--metadata-only") &&
          result.referenceScan.unavailableTextFiles > 0) ||
        result.windowsComparison.exact === false ||
        result.prunePreview.status === "unavailable" ||
        result.windowsComparison.status === "unavailable"
      )
        process.exitCode = 2;
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
