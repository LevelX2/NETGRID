import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { validateArtworkPng } from "./png-validation.ts";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { readCardAssetWorkspace } from "../../../scripts/lib/card-asset-workspace.mjs";
import { ensure } from "./studio-error.ts";

export const studioPreviewPath = "studio/app/card-previews";
export const studioNormalFacesPath = "studio/app/normal-card-faces";
export type StudioAssetWorkspace = ReturnType<typeof readCardAssetWorkspace>;

/** A Studio instance is bound to the exact source checkout, never global state. */
export function studioAssetWorkspace(repository: string): StudioAssetWorkspace {
  return readCardAssetWorkspace({ root: repository });
}

/** The git workflow keeps its existing directory. Package selection is read-only;
 * an explicitly selected draft supplies its own writable local output. */
export function studioOutputDirectory(
  workspace: StudioAssetWorkspace,
  relative: string,
  gitDefault: string,
  explicit?: string,
): string {
  if (workspace.mode === "git") return path.resolve(explicit ?? gitDefault);
  ensure(
    workspace.mode === "draft",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Für Kartenproduktion und Vorschau ist eine ausdrücklich gewählte lokale Arbeitsfassung nötig.",
    409,
  );
  const selected = workspace.draftOutputPath(relative);
  ensure(
    explicit === undefined || path.resolve(explicit) === selected,
    "STUDIO_ASSET_OUTPUT_UNBOUND",
    "Ausgabepfad gehört nicht zur gewählten Studio-Arbeitsfassung.",
    409,
  );
  return selected;
}

/** A renderer may use a job-specific draft directory, never a path from another
 * workspace or a verified selection. The target is checked by the common API. */
export function studioRenderDirectory(
  workspace: StudioAssetWorkspace,
  relative: string,
  gitDefault: string,
  explicit?: string,
): string {
  if (workspace.mode !== "draft" || explicit === undefined)
    return studioOutputDirectory(workspace, relative, gitDefault, explicit);
  const selected = path.resolve(explicit);
  const own = path
    .relative(workspace.draftRoot!, selected)
    .split(path.sep)
    .join("/");
  ensure(
    /^(?:studio\/app\/(?:normal-card-faces|card-previews)|studio\/app\/produced-faces(?:\/[a-zA-Z0-9_-]+)?)$/.test(
      own,
    ),
    "STUDIO_ASSET_OUTPUT_UNBOUND",
    "Renderausgabe gehört nicht zur gewählten Studio-Arbeitsfassung.",
    409,
  );
  return workspace.draftOutputPath(own);
}

export function studioDraftGameFace(
  workspace: StudioAssetWorkspace,
  repository: string,
  file: string,
): string {
  const relative = `data/local-assets/card-images/${file}`;
  if (workspace.mode === "git") return path.join(repository, relative);
  ensure(
    workspace.mode === "draft",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Spielbilder dürfen nur in einer gewählten lokalen Arbeitsfassung erzeugt werden.",
    409,
  );
  return workspace.draftOutputPath(relative);
}

/** Text manifests remain in the selected code worktree, independently of
 * immutable byte stores. Check all existing ancestors, including final file. */
export function studioLocalTextPath(
  repository: string,
  relative: string,
): string {
  ensure(
    relative
      .split("/")
      .every(
        (p) =>
          p && p !== "." && p !== ".." && !p.includes("\\") && !p.includes(":"),
      ),
    "STUDIO_ASSET_PATH_UNBOUND",
    "Ungültiger lokaler Manifestpfad.",
    409,
  );
  const root = path.resolve(repository),
    file = path.resolve(root, relative);
  ensure(
    realpathSync(root) === root && file.startsWith(root + path.sep),
    "STUDIO_ASSET_PATH_UNBOUND",
    "Manifest gehört nicht zum gewählten Worktree.",
    409,
  );
  for (
    let candidate = file;
    candidate !== root;
    candidate = path.dirname(candidate)
  ) {
    const stat = lstatSync(candidate, { throwIfNoEntry: false });
    ensure(
      !stat ||
        (!stat.isSymbolicLink() &&
          realpathSync(candidate) === candidate &&
          (candidate === file ? stat.isFile() : stat.isDirectory())),
      "STUDIO_ASSET_PATH_UNBOUND",
      "Manifestpfad ist umgeleitet oder unzulässig.",
      409,
    );
  }
  return file;
}

export function studioProductionImage(
  workspace: StudioAssetWorkspace,
  sourcePath: string,
  hash: string,
  gitFile: string,
  printingId?: string,
): Buffer {
  const bytes =
    workspace.mode === "git"
      ? readFileSync(gitFile)
      : workspace.resolveProductionImage({
          sourcePath,
          sha256: hash,
          ...(printingId ? { printingId } : {}),
          role: "art",
        }).bytes;
  ensure(
    createHash("sha256").update(bytes).digest("hex") === hash,
    "STUDIO_ASSET_SOURCE_HASH",
    "Illustrationsquelle entspricht nicht ihrem gebundenen Hash.",
    409,
  );
  if (workspace.mode !== "git") validateArtworkPng(bytes);
  return bytes;
}

/** Use the existing selected production rows for a documented French crop and
 * verify both the carved illustration and the original source card. */
export function studioSelectedCrop(
  workspace: StudioAssetWorkspace,
  printingId: string,
  artifactHash: string,
) {
  const bindings = workspace
    .productionBindingsFor(printingId, "art")
    .filter(
      (b) =>
        b.provenance.kind === "crop" &&
        b.provenance.artifactHash === artifactHash,
    );
  ensure(
    bindings.length <= 1,
    "STUDIO_ASSET_SOURCE_AMBIGUOUS",
    "Mehrdeutige belegte Ausschnittquelle.",
    409,
  );
  const binding = bindings[0];
  if (!binding) return null;
  const source = workspace
    .productionBindingsFor(printingId, "crop-source")
    .filter(
      (b) =>
        b.sourcePath === binding.provenance.source &&
        b.sha256 === binding.provenance.sourceSHA256 &&
        b.provenance.art === binding.sourcePath &&
        b.provenance.artSHA256 === binding.sha256,
    );
  ensure(
    source.length === 1,
    "STUDIO_ASSET_CROP_SOURCE_UNBOUND",
    "Belegte Quellkarte des Ausschnitts fehlt.",
    409,
  );
  workspace.resolveProductionImage(source[0]!);
  const image = workspace.resolveProductionImage(binding);
  return { binding, image };
}

/** Preserve the old upper region only when rendering the bound crop itself.
 * A new Studio original can replace that crop even on a draft based on it. */
export function studioPreservedUpper(
  workspace: StudioAssetWorkspace,
  printingId: string,
  locale: string,
  artworkPath: string,
) {
  if (
    artworkPath !==
    `data/card-assets/french-card-shells/maintenance-window/art/${printingId}.png`
  )
    return null;
  const sources = workspace.productionBindingsFor(printingId, "render-source");
  if (!sources.length) {
    ensure(
      printingId !== "maintenance_window_mw-c69",
      "STUDIO_ASSET_RENDER_SOURCE_UNBOUND",
      "Beide Quellkarten für MW-C69 bleiben verbindlich.",
      409,
    );
    return null;
  }
  ensure(
    ["de", "en"].every(
      (language) =>
        sources.filter(
          (b) =>
            b.provenance.kind === "preserved-upper-card" &&
            b.provenance.rule === "preserve-upper-610" &&
            b.provenance.language === language,
        ).length === 1,
    ),
    "STUDIO_ASSET_RENDER_SOURCE_UNBOUND",
    "Beide Quellkarten für MW-C69 bleiben verbindlich.",
    409,
  );
  const matching = sources.filter(
    (b) =>
      b.provenance.kind === "preserved-upper-card" &&
      b.provenance.rule === "preserve-upper-610" &&
      b.provenance.language === locale,
  );
  ensure(
    matching.length === 1,
    "STUDIO_ASSET_RENDER_SOURCE_UNBOUND",
    "Gebundene Quellkarte für den oberen Kartenbereich fehlt.",
    409,
  );
  return workspace.resolveProductionImage(matching[0]!);
}

export function studioProductionSourcePath(
  workspace: StudioAssetWorkspace,
  repository: string,
  file: string,
): string {
  const target = path.resolve(file);
  const base =
    workspace.draftRoot && target.startsWith(workspace.draftRoot + path.sep)
      ? workspace.draftRoot
      : path.resolve(repository);
  return path.relative(base, target).split(path.sep).join("/");
}

export function studioArtManifest(
  workspace: StudioAssetWorkspace,
  repository: string,
  directory: string,
  name: string,
): string {
  const file = path.join(directory, name);
  if (workspace.mode === "git") return file;
  const relative = studioProductionSourcePath(workspace, repository, file);
  ensure(
    /^(?:docs\/ui-designsets\/maintenance-window-studio\/art(?:\/type-variants)?|data\/card-assets\/chrysalid-matrix\/art)\/manifest\.json$/.test(
      relative,
    ),
    "STUDIO_ASSET_PATH_UNBOUND",
    "Illustrationsmanifest gehört nicht zum gewählten Produktionsstand.",
    409,
  );
  const draft =
    workspace.draftRoot &&
    path.resolve(file).startsWith(workspace.draftRoot + path.sep);
  return studioLocalTextPath(
    draft ? workspace.draftRoot! : repository,
    relative,
  );
}

/** Validate each generated file, not just its parent directory. */
export function studioGeneratedFile(
  workspace: StudioAssetWorkspace,
  directory: string,
  name: string,
): string {
  ensure(
    /^[a-zA-Z0-9_.-]+$/.test(name) && name !== "." && name !== "..",
    "STUDIO_ASSET_PATH_UNBOUND",
    "Ungültiger lokaler Dateiname der Renderausgabe.",
    409,
  );
  const file = path.join(directory, name);
  if (workspace.mode === "git") return file;
  ensure(
    workspace.mode === "draft",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Ein geprüfter Paketstand ist nicht beschreibbar.",
    409,
  );
  return workspace.draftOutputPath(
    path.relative(workspace.draftRoot!, file).split(path.sep).join("/"),
  );
}

/** MW-C69's documented preserved-upper-610 contract, after normal layout. */
export async function studioPreserveUpperPixels(
  previous: Buffer,
  rendered: Buffer,
): Promise<Buffer> {
  const sharp = createRequire(
    new URL("../../../packages/card-images/package.json", import.meta.url),
  )("sharp");
  const width = 756,
    height = 1056,
    channels = 4 as const;
  const decode = async (bytes: Buffer) => {
    const { data, info } = await sharp(bytes, {
      failOn: "warning",
      limitInputPixels: width * height,
    })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    ensure(
      info.width === width &&
        info.height === height &&
        info.channels === channels,
      "STUDIO_ASSET_RENDER_SOURCE_INVALID",
      "Gebundene Quellkarte hat nicht die normale Kartengeometrie.",
      409,
    );
    return data;
  };
  const base = await decode(previous),
    face = await decode(rendered);
  base.copy(face, 0, 0, width * 610 * channels);
  return sharp(face, { raw: { width, height, channels } }).png().toBuffer();
}
